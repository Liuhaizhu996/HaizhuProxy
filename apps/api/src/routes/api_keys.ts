// apps/api/src/routes/api_keys.ts — User-managed API keys (CRUD + rotate).
import type { FastifyInstance } from "fastify";
import { CreateApiKeySchema } from "@haizhu/contracts";
import { generateId, generateApiKey, AppError, ErrorCode } from "@haizhu/shared";
import {
  createApiKey,
  listApiKeysByUser,
  findApiKeyByIdAndUser,
  disableApiKey,
  rotateApiKey,
  revokeApiKey,
} from "@haizhu/database";
import { rateLimit } from "../lib/redis.js";
import { ok, fail, noContent } from "../lib/http.js";

export async function apiKeyRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /api-keys ──────────────────────────────────────────────────────
  app.get("/api-keys", { preHandler: app.authenticate }, async (req, reply) => {
    const rows = await listApiKeysByUser(req.principal!.id);
    return ok(reply, {
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        prefix: r.key_prefix,
        scopes: r.scopes,
        lastUsedAt: r.last_used_at,
        active: r.active,
        createdAt: r.created_at,
      })),
    });
  });

  // ─── POST /api-keys ─────────────────────────────────────────────────────
  app.post("/api-keys", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const rl = await rateLimit(`apikeys:${principal.id}`, 20, 60);
    if (!rl.ok) return fail(reply, ErrorCode.RateLimited, "Too many requests", 429, { retryAfter: rl.retryAfter });

    const input = CreateApiKeySchema.parse(req.body);
    const id = generateId("key");
    const plaintext = generateApiKey("hpk");
    const row = await createApiKey({
      id,
      userId: principal.id,
      name: input.name,
      plaintext,
      scopes: input.scopes,
    });
    await app.audit(req, "api_key.create", "api_key", id, { name: input.name, scopes: input.scopes });
    return ok(reply, {
      id: row.id,
      name: row.name,
      prefix: row.key_prefix,
      scopes: row.scopes,
      key: plaintext,
      lastUsedAt: null,
      active: true,
      createdAt: row.created_at,
    }, 201);
  });

  // ─── POST /api-keys/:id/disable ─────────────────────────────────────────
  app.post("/api-keys/:id/disable", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = await findApiKeyByIdAndUser(id, req.principal!.id);
    if (!existing) throw new AppError(ErrorCode.NotFound, "API key not found", 404);
    await disableApiKey(id, req.principal!.id);
    await app.audit(req, "api_key.disable", "api_key", id, null);
    return noContent(reply);
  });

  // ─── POST /api-keys/:id/rotate ──────────────────────────────────────────
  app.post("/api-keys/:id/rotate", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = await findApiKeyByIdAndUser(id, req.principal!.id);
    if (!existing) throw new AppError(ErrorCode.NotFound, "API key not found", 404);
    const newPlaintext = generateApiKey("hpk");
    const row = await rotateApiKey(id, req.principal!.id, newPlaintext);
    await app.audit(req, "api_key.rotate", "api_key", id, null);
    return ok(reply, {
      id: row!.id,
      name: row!.name,
      prefix: row!.key_prefix,
      scopes: row!.scopes,
      key: newPlaintext,
      lastUsedAt: null,
      active: true,
      createdAt: row!.created_at,
    });
  });

  // ─── DELETE /api-keys/:id ───────────────────────────────────────────────
  app.delete("/api-keys/:id", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = await findApiKeyByIdAndUser(id, req.principal!.id);
    if (!existing) throw new AppError(ErrorCode.NotFound, "API key not found", 404);
    await revokeApiKey(id, req.principal!.id);
    await app.audit(req, "api_key.revoke", "api_key", id, null);
    return noContent(reply);
  });
}
