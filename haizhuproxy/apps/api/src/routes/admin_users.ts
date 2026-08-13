// apps/api/src/routes/admin_users.ts — Admin: user management.
import type { FastifyInstance } from "fastify";
import { AdminUpdateUserSchema, AdminAdjustTrafficSchema } from "@haizhu/contracts";
import {
  adminListUsers,
  findUserById,
  updateUser,
  listLoginHistory,
  listCdksByUser,
  listEndpointsByUser,
  listApiKeysByUser,
} from "@haizhu/database";
import {
  findWalletByUserAndGrant,
  creditWallet,
  debitWallet,
} from "@haizhu/database";
import { withTransaction } from "@haizhu/database";
import { queryAuditLogForTarget, appendAuditLog } from "@haizhu/database";
import { requireAdmin, requireAdminWrite } from "@haizhu/auth";
import { AppError, ErrorCode, clampPagination, generateId } from "@haizhu/shared";
import { ok, paginated, fail, getClientIp, getUserAgent, noContent } from "../lib/http.js";

export async function adminUserRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /admin/users ───────────────────────────────────────────────────
  app.get("/admin/users", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const q = req.query as any;
    const { page, pageSize } = clampPagination(q.page, q.pageSize);
    const result = await adminListUsers({
      search: q.search,
      role: q.role,
      status: q.status,
      page,
      pageSize,
    });
    return paginated(
      reply,
      result.items.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.display_name,
        role: u.role,
        status: u.status,
        plan: u.plan,
        redeemCount: 0,
        invitedById: u.referred_by,
        createdAt: u.created_at,
        lastActiveAt: u.last_active_at,
      })),
      result.total,
      page,
      pageSize
    );
  });

  // ─── GET /admin/users/:id ───────────────────────────────────────────────
  app.get("/admin/users/:id", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const user = await findUserById(id);
    if (!user) throw new AppError(ErrorCode.NotFound, "User not found", 404);
    return ok(reply, {
      id: user.id,
      email: user.email,
      displayName: user.display_name,
      role: user.role,
      status: user.status,
      plan: user.plan,
      emailVerified: user.email_verified,
      referralCode: user.referral_code,
      referredById: user.referred_by,
      createdAt: user.created_at,
      lastActiveAt: user.last_active_at,
      failedLoginCount: user.failed_login_count,
      lockedUntil: user.locked_until,
    });
  });

  // ─── PATCH /admin/users/:id ─────────────────────────────────────────────
  app.patch("/admin/users/:id", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const input = AdminUpdateUserSchema.parse(req.body);
    const before = await findUserById(id);
    if (!before) throw new AppError(ErrorCode.NotFound, "User not found", 404);

    const patch: any = {};
    if (input.role && input.role !== before.role) patch.role = input.role;
    if (input.status && input.status !== before.status) patch.status = input.status;
    if (input.displayName !== undefined) patch.display_name = input.displayName;
    if (Object.keys(patch).length === 0) return ok(reply, { id });

    const updated = await updateUser(id, patch);
    await app.audit(req, "user.update", "user", id, { before: { role: before.role, status: before.status, displayName: before.display_name }, after: patch });
    if (patch.role) {
      await app.audit(req, "user.role_change", "user", id, { from: before.role, to: patch.role });
    }
    if (patch.status === "banned") {
      await app.audit(req, "user.ban", "user", id, null);
    } else if (patch.status === "suspended") {
      await app.audit(req, "user.disable", "user", id, null);
    }
    return ok(reply, {
      id: updated!.id,
      email: updated!.email,
      displayName: updated!.display_name,
      role: updated!.role,
      status: updated!.status,
    });
  });

  // ─── POST /admin/users/:id/adjust-traffic ───────────────────────────────
  app.post("/admin/users/:id/adjust-traffic", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const input = AdminAdjustTrafficSchema.parse(req.body);
    const target = await findUserById(id);
    if (!target) throw new AppError(ErrorCode.NotFound, "User not found", 404);

    // Use the "admin_adjust" wallet; create if missing
    await withTransaction(async (client) => {
      let wallet = await findWalletByUserAndGrant(id, "admin_adjust", client);
      if (!wallet) {
        const walletId = `wlt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
        const res = await client.query(
          `INSERT INTO traffic_wallets (id, user_id, grant_type, total_bytes, used_bytes, remaining_bytes)
           VALUES ($1, $2, 'admin_adjust', 0, 0, 0) RETURNING *`,
          [walletId, id]
        );
        wallet = res.rows[0];
        if (!wallet) throw new AppError(ErrorCode.Internal, "Failed to create wallet", 500);
      }
      if (input.deltaBytes > 0) {
        await creditWallet({
          walletId: wallet.id,
          userId: id,
          deltaBytes: input.deltaBytes,
          reason: "admin_adjust",
          note: input.reason,
          client,
        });
      } else {
        try {
          await debitWallet({
            walletId: wallet.id,
            userId: id,
            deltaBytes: -input.deltaBytes,
            reason: "admin_adjust",
            note: input.reason,
            client,
          });
        } catch {
          throw new AppError(ErrorCode.TrafficInsufficient, "User has insufficient balance for debit", 402);
        }
      }
    });

    await app.audit(req, "traffic.adjust", "user", id, { deltaBytes: input.deltaBytes, reason: input.reason });
    return ok(reply, { adjusted: true });
  });

  // ─── GET /admin/users/:id/cdk ───────────────────────────────────────────
  app.get("/admin/users/:id/cdk", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const rows = await listCdksByUser(id, 100);
    return ok(reply, { items: rows });
  });

  // ─── GET /admin/users/:id/nodes ─────────────────────────────────────────
  app.get("/admin/users/:id/nodes", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { items } = await listEndpointsByUser(id, { page: 1, pageSize: 100 });
    return ok(reply, { items });
  });

  // ─── GET /admin/users/:id/api-keys ──────────────────────────────────────
  app.get("/admin/users/:id/api-keys", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const rows = await listApiKeysByUser(id);
    return ok(reply, { items: rows });
  });

  // ─── GET /admin/users/:id/login-history ─────────────────────────────────
  app.get("/admin/users/:id/login-history", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const rows = await listLoginHistory(id, 100);
    return ok(reply, { items: rows });
  });

  // ─── GET /admin/users/:id/audit ─────────────────────────────────────────
  app.get("/admin/users/:id/audit", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const rows = await queryAuditLogForTarget("user", id, 100);
    return ok(reply, { items: rows });
  });
}
