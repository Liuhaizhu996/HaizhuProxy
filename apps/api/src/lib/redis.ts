// apps/api/src/lib/redis.ts — Redis singleton for rate limit + counters + cache.
import IORedis, { type Redis } from "ioredis";
import { loadEnv } from "@haizhu/config";

let client: Redis | null = null;
let subscriber: Redis | null = null;

export function getRedis(): Redis {
  if (client) return client;
  const env = loadEnv();
  client = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
    keyPrefix: env.REDIS_PREFIX,
  });
  client.on("error", (err) => {
    // eslint-disable-next-line no-console
    console.error("[redis] error", err.message);
  });
  return client;
}

export function getSubscriber(): Redis {
  if (subscriber) return subscriber;
  const env = loadEnv();
  subscriber = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    keyPrefix: env.REDIS_PREFIX,
  });
  subscriber.on("error", (err) => {
    // eslint-disable-next-line no-console
    console.error("[redis sub] error", err.message);
  });
  return subscriber;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
  if (subscriber) {
    await subscriber.quit();
    subscriber = null;
  }
}

// ─── Rate limit helpers (token bucket on Redis) ────────────────────────────

/**
 * Atomically consume 1 token from a bucket. Returns ok=true if allowed.
 * Resets the bucket to capacity when the window elapses.
 */
export async function rateLimit(bucket: string, capacity: number, windowSec: number): Promise<{ ok: boolean; remaining: number; retryAfter: number }> {
  const redis = getRedis();
  const key = `ratelimit:${bucket}`;
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - windowSec;
  const results = await redis
    .pipeline()
    .zremrangebyscore(key, 0, windowStart)
    .zcard(key)
    .zadd(key, now, `${now}:${Math.random().toString(36).slice(2, 8)}`)
    .expire(key, windowSec + 1)
    .exec();
  if (!results) return { ok: false, remaining: 0, retryAfter: windowSec };
  const count = (results[1][1] as number) + 1; // count after current add
  if (count > capacity) {
    return { ok: false, remaining: 0, retryAfter: windowSec };
  }
  return { ok: true, remaining: Math.max(0, capacity - count), retryAfter: 0 };
}
