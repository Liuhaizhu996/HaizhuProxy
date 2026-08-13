// apps/api/src/routes/admin_dashboard.ts — Admin dashboard + audit log + alerts.
import type { FastifyInstance } from "fastify";
import { AuditQuerySchema } from "@haizhu/contracts";
import {
  countAllUsers,
  countActiveUsers,
} from "@haizhu/database";
import {
  countAllNodes,
  countOnlineNodes,
  countActiveEndpoints,
} from "@haizhu/database";
import {
  countRedeemedCdks,
  countUnusedCdks,
} from "@haizhu/database";
import {
  getAdminTrafficTotals,
  queryAuditLog,
} from "@haizhu/database";
import { query } from "@haizhu/database";
import { requireAdmin } from "@haizhu/auth";
import { clampPagination } from "@haizhu/shared";
import { ok, paginated } from "../lib/http.js";

export async function adminDashboardRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /admin/dashboard ───────────────────────────────────────────────
  app.get("/admin/dashboard", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (_req, reply) => {
    const since24h = new Date(Date.now() - 86400_000);
    const [
      users,
      activeUsers,
      nodes,
      onlineNodes,
      traffic,
      cdkRedeemed,
      cdkRemaining,
      apiRequests,
      alerts,
    ] = await Promise.all([
      countAllUsers(),
      countActiveUsers(since24h),
      countAllNodes(),
      countOnlineNodes(),
      getAdminTrafficTotals(),
      countRedeemedCdks(),
      countUnusedCdks(),
      countApiRequests(),
      countSystemAlerts(),
    ]);
    return ok(reply, {
      users,
      activeUsers,
      nodes,
      onlineNodes,
      totalTrafficBytes: traffic.totalBytes,
      trafficTodayBytes: traffic.todayBytes,
      cdkRedeemed,
      cdkRemaining,
      apiRequests,
      systemAlerts: alerts,
    });
  });

  // ─── GET /admin/audit ───────────────────────────────────────────────────
  app.get("/admin/audit", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const q = req.query as any;
    const { page, pageSize } = clampPagination(q.page, q.pageSize);
    const parsed = AuditQuerySchema.safeParse({
      ...q,
      page,
      pageSize,
    });
    const filters = parsed.success ? parsed.data : { page, pageSize };
    const result = await queryAuditLog({
      actor: filters.actor,
      action: filters.action,
      from: filters.from ? new Date(filters.from) : undefined,
      to: filters.to ? new Date(filters.to) : undefined,
      page: filters.page,
      pageSize: filters.pageSize,
    });
    return paginated(reply, result.items, result.total, filters.page, filters.pageSize);
  });

  // ─── GET /admin/alerts ──────────────────────────────────────────────────
  app.get("/admin/alerts", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (_req, reply) => {
    const alerts = await listSystemAlerts();
    return ok(reply, { items: alerts });
  });
}

async function countApiRequests(): Promise<number> {
  // Best-effort — read from Redis counter (incremented by middleware)
  try {
    const { getRedis } = await import("../lib/redis.js");
    const redis = getRedis();
    const v = await redis.get("metrics:api_requests_total");
    return v ? Number(v) : 0;
  } catch {
    return 0;
  }
}

async function countSystemAlerts(): Promise<number> {
  // Count offline/degraded nodes + banned users + locked accounts
  const res = await query<any>(
    `SELECT
       (SELECT COUNT(*)::int FROM proxy_nodes WHERE status IN ('offline','degraded')) AS node_alerts,
       (SELECT COUNT(*)::int FROM users WHERE status = 'banned') AS banned_users,
       (SELECT COUNT(*)::int FROM users WHERE locked_until IS NOT NULL AND locked_until > NOW()) AS locked_users`
  );
  const r = res.rows[0];
  return r.node_alerts + r.banned_users + r.locked_users;
}

async function listSystemAlerts(): Promise<Array<{ severity: string; message: string; createdAt: string }>> {
  const alerts: Array<{ severity: string; message: string; createdAt: string }> = [];
  // Offline nodes
  const offline = await query<any>(
    `SELECT name, country_code, last_check_at FROM proxy_nodes WHERE status = 'offline' ORDER BY last_check_at DESC NULLS LAST LIMIT 20`
  );
  for (const n of offline.rows) {
    alerts.push({
      severity: "critical",
      message: `Node ${n.name} (${n.country_code}) is offline`,
      createdAt: n.last_check_at || new Date().toISOString(),
    });
  }
  // Banned users
  const banned = await query<any>(
    `SELECT email, created_at FROM users WHERE status = 'banned' ORDER BY created_at DESC LIMIT 10`
  );
  for (const u of banned.rows) {
    alerts.push({
      severity: "warning",
      message: `User ${u.email} is banned`,
      createdAt: u.created_at,
    });
  }
  return alerts;
}
