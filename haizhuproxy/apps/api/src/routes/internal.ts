// apps/api/src/routes/internal.ts — Internal control API for the Go gateway.
// Authenticated via GATEWAY_SHARED_SECRET (HMAC bearer). Never exposed publicly.
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { loadEnv, safeEqual } from "@haizhu/config";
import {
  findEndpointByUsername,
  updateEndpointUsage,
} from "@haizhu/database";
import {
  getAggregateWallet,
  recordUsage,
  debitWallet,
  findWalletByUserAndGrant,
  withTransaction,
} from "@haizhu/database";
import { getRedis } from "../lib/redis.js";
import { ok, fail } from "../lib/http.js";

export async function internalRoutes(app: FastifyInstance): Promise<void> {
  // Internal auth middleware: verify gateway shared secret
  app.addHook("preHandler", async (req: FastifyRequest, reply: FastifyReply) => {
    if (!req.url.startsWith("/internal/")) return;
    const env = loadEnv();
    const auth = req.headers.authorization;
    if (typeof auth !== "string" || !auth.startsWith("Bearer ")) {
      return fail(reply, "UNAUTHORIZED", "Missing gateway auth", 401);
    }
    const got = auth.slice(7);
    if (!safeEqual(got, env.GATEWAY_SHARED_SECRET)) {
      return fail(reply, "UNAUTHORIZED", "Invalid gateway secret", 401);
    }
  });

  // ─── POST /internal/credentials/verify ──────────────────────────────────
  // Body: { username } → returns { endpointId, userId, trafficLimitBytes, trafficUsedBytes, status }
  app.post("/internal/credentials/verify", async (req, reply) => {
    const { username } = req.body as { username: string };
    if (!username) return fail(reply, "VALIDATION_FAILED", "username required", 422);
    const ep = await findEndpointByUsername(username);
    if (!ep) return fail(reply, "NOT_FOUND", "credential not found", 404);
    if (ep.status !== "active") {
      return fail(reply, "ENDPOINT_INACTIVE", `endpoint is ${ep.status}`, 403);
    }
    // Quota check: user-level remaining bytes
    const wallet = await getAggregateWallet(ep.user_id);
    if (wallet.remainingBytes <= 0) {
      return fail(reply, "TRAFFIC_INSUFFICIENT", "user balance exhausted", 402);
    }
    return ok(reply, {
      endpointId: ep.id,
      userId: ep.user_id,
      nodeId: ep.node_id,
      countryCode: ep.country_code,
      protocol: ep.protocol,
      sessionType: ep.session_type,
      trafficLimitBytes: Number(ep.traffic_limit_bytes),
      trafficUsedBytes: Number(ep.traffic_used_bytes),
      userRemainingBytes: wallet.remainingBytes,
      userTotalBytes: wallet.totalBytes,
      status: ep.status,
    });
  });

  // ─── POST /internal/usage/record ────────────────────────────────────────
  // Body: { endpointId, userId, uploadBytes, downloadBytes, connections, requests }
  app.post("/internal/usage/record", async (req, reply) => {
    const body = req.body as {
      endpointId: string;
      userId: string;
      uploadBytes: number;
      downloadBytes: number;
      connections: number;
      requests: number;
    };
    if (!body.endpointId || !body.userId) {
      return fail(reply, "VALIDATION_FAILED", "endpointId and userId required", 422);
    }
    const total = (body.uploadBytes || 0) + (body.downloadBytes || 0);
    if (total < 0) return fail(reply, "VALIDATION_FAILED", "negative bytes", 422);

    // Update endpoint usage + wallet debit in a single transaction
    await withTransaction(async (client) => {
      await updateEndpointUsage(body.endpointId, total);
      // Debit from the user's primary wallet
      let wallet = await findWalletByUserAndGrant(body.userId, "cdk", client);
      if (!wallet) {
        wallet = await findWalletByUserAndGrant(body.userId, "admin_adjust", client);
      }
      if (!wallet) {
        // No wallet — refuse the connection upstream by throwing
        throw new Error("no wallet");
      }
      try {
        await debitWallet({
          walletId: wallet.id,
          userId: body.userId,
          deltaBytes: total,
          reason: "proxy_usage",
          refId: body.endpointId,
          client,
        });
      } catch {
        // Insufficient — the gateway will reject on next verify
      }
      // Record hourly aggregate
      const bucketHour = new Date();
      bucketHour.setUTCMinutes(0, 0, 0);
      await recordUsage({
        userId: body.userId,
        bucketHour,
        uploadBytes: body.uploadBytes || 0,
        downloadBytes: body.downloadBytes || 0,
        connections: body.connections || 0,
        requests: body.requests || 0,
        client,
      });
    });

    return ok(reply, { recorded: true });
  });

  // ─── POST /internal/credentials/invalidate ──────────────────────────────
  // Body: { username } → drop from Redis cache
  app.post("/internal/credentials/invalidate", async (req, reply) => {
    const { username } = req.body as { username: string };
    const redis = getRedis();
    await redis.del(`cred:${username}`);
    return ok(reply, { invalidated: true });
  });

  // ─── GET /internal/health ───────────────────────────────────────────────
  app.get("/internal/health", async (_req, reply) => {
    return ok(reply, { status: "ok", ts: new Date().toISOString() });
  });
}
