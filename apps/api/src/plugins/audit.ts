// apps/api/src/plugins/audit.ts — Audit log helper attached to Fastify instance.
import type { FastifyInstance, FastifyRequest } from "fastify";
import { appendAuditLog } from "@haizhu/database";
import { getClientIp, getUserAgent } from "../lib/http.js";

declare module "fastify" {
  interface FastifyInstance {
    audit: (
      req: FastifyRequest,
      action: string,
      targetType: string,
      targetId: string | null,
      diff?: Record<string, unknown> | null
    ) => Promise<void>;
  }
}

export async function registerAuditPlugin(app: FastifyInstance): Promise<void> {
  app.decorate("audit", async (req, action, targetType, targetId, diff) => {
    try {
      await appendAuditLog({
        actorId: req.principal?.id ?? null,
        actorEmail: req.principal?.email ?? null,
        action,
        targetType,
        targetId,
        diff: diff ?? null,
        ip: getClientIp(req),
        userAgent: getUserAgent(req),
      });
    } catch {
      // Audit failures must not crash the request — they're best-effort.
    }
  });
}
