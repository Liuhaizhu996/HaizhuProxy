// apps/api/src/routes/me.ts — User profile + traffic wallet summary.
import type { FastifyInstance } from "fastify";
import { UpdateProfileSchema } from "@haizhu/contracts";
import { findUserById, updateUser } from "@haizhu/database";
import { getAggregateWallet } from "@haizhu/database";
import { requireRole } from "@haizhu/auth";
import { AppError, ErrorCode } from "@haizhu/shared";
import { ok } from "../lib/http.js";

export async function meRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /me ────────────────────────────────────────────────────────────
  app.get("/me", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const user = await findUserById(principal.id);
    if (!user) throw new AppError(ErrorCode.NotFound, "User not found", 404);
    const wallet = await getAggregateWallet(principal.id);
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
      trafficWallet: wallet,
    });
  });

  // ─── PATCH /me ──────────────────────────────────────────────────────────
  app.patch("/me", { preHandler: app.authenticate }, async (req, reply) => {
    const input = UpdateProfileSchema.parse(req.body);
    const updated = await updateUser(req.principal!.id, {
      display_name: input.displayName,
    } as any);
    return ok(reply, {
      id: updated!.id,
      email: updated!.email,
      displayName: updated!.display_name,
    });
  });
}
