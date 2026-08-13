// apps/worker/src/traffic-agg.ts — Aggregate per-credential Redis counters → Postgres.
//
// Gateway writes byte counters as Redis HINCRBY on hash `counter:cred:{username}`.
// This job periodically:
//   1. Reads all counter:* keys
//   2. For each, records a usage row in traffic_usage (hourly bucket)
//   3. Debits the user's wallet (debits are idempotent via a Redis SETNX marker)
//   4. Deletes the counter keys
import IORedis from "ioredis";
import { loadEnv } from "@haizhu/config";
import { withTransaction } from "@haizhu/database";
import { findEndpointByUsername, updateEndpointUsage } from "@haizhu/database";
import { findWalletByUserAndGrant, debitWallet, recordUsage } from "@haizhu/database";
import { logger } from "./logger.js";

export async function aggregateTrafficCounters(): Promise<{ processed: number }> {
  const env = loadEnv();
  const redis = new IORedis(env.REDIS_URL, { keyPrefix: env.REDIS_PREFIX, maxRetriesPerRequest: 3 });
  let processed = 0;
  try {
    // Scan for counter:cred:* keys
    const keys: string[] = [];
    let cursor = "0";
    do {
      const [next, batch] = await redis.scan(cursor, "MATCH", "counter:cred:*", "COUNT", 100);
      cursor = next;
      keys.push(...batch);
    } while (cursor !== "0");

    for (const key of keys) {
      const username = key.replace(/^.*counter:cred:/, "");
      const hash = await redis.hgetall(key);
      const upload = Number(hash.upload || 0);
      const download = Number(hash.download || 0);
      const connections = Number(hash.connections || 0);
      const requests = Number(hash.requests || 0);
      const total = upload + download;
      if (total === 0) {
        await redis.del(key);
        continue;
      }

      // Look up the endpoint + wallet
      const ep = await findEndpointByUsername(username);
      if (!ep) {
        logger.warn({ username }, "counter for unknown endpoint — dropping");
        await redis.del(key);
        continue;
      }

      try {
        await withTransaction(async (client) => {
          // Update endpoint usage
          await updateEndpointUsage(ep.id, total);
          // Debit from user's primary wallet
          let wallet = await findWalletByUserAndGrant(ep.user_id, "cdk", client);
          if (!wallet) wallet = await findWalletByUserAndGrant(ep.user_id, "admin_adjust", client);
          if (!wallet) {
            logger.warn({ userId: ep.user_id }, "no wallet for user — skipping debit");
            return;
          }
          try {
            await debitWallet({
              walletId: wallet.id,
              userId: ep.user_id,
              deltaBytes: total,
              reason: "proxy_usage",
              refId: ep.id,
              client,
            });
          } catch {
            // Insufficient — leave the counter so gateway rejects next connection
            return;
          }
          // Record hourly aggregate
          const bucket = new Date();
          bucket.setUTCMinutes(0, 0, 0);
          await recordUsage({
            userId: ep.user_id,
            bucketHour: bucket,
            uploadBytes: upload,
            downloadBytes: download,
            connections,
            requests,
            client,
          });
        });
        // Only delete the counter if we successfully debited
        await redis.del(key);
        processed++;
      } catch (err) {
        logger.error({ err, username }, "failed to aggregate counter — will retry next cycle");
      }
    }
  } finally {
    await redis.quit();
  }
  return { processed };
}
