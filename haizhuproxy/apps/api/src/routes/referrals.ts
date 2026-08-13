// apps/api/src/routes/referrals.ts — Referral code + history.
import type { FastifyInstance } from "fastify";
import { findUserById } from "@haizhu/database";
import {
  getReferralStats,
  listReferralsByReferrer,
  listReferralLedger,
} from "@haizhu/database";
import { loadEnv } from "@haizhu/config";
import { ok } from "../lib/http.js";

export async function referralRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /referrals/me ──────────────────────────────────────────────────
  app.get("/referrals/me", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const env = loadEnv();
    const user = await findUserById(principal.id);
    const stats = await getReferralStats(principal.id);
    const url = `${env.API_BASE_URL.replace(":4000", ":3000")}/register?ref=${user!.referral_code}`;
    return ok(reply, {
      code: user!.referral_code,
      url,
      invitedCount: stats.invitedCount,
      registeredCount: stats.registeredCount,
      rewardTrafficBytes: stats.rewardTrafficBytes,
      rewardCreditCents: stats.rewardCreditCents,
    });
  });

  // ─── GET /referrals/history ─────────────────────────────────────────────
  app.get("/referrals/history", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const [referrals, ledger] = await Promise.all([
      listReferralsByReferrer(principal.id, 50),
      listReferralLedger(principal.id, 50),
    ]);
    return ok(reply, {
      referrals: referrals.map((r) => ({
        id: r.id,
        refereeId: r.referee_id,
        status: r.status,
        rewardTrafficBytes: Number(r.reward_traffic_bytes),
        rewardCreditCents: r.reward_credit_cents,
        qualifiedAt: r.qualified_at,
        createdAt: r.created_at,
      })),
      ledger: ledger.map((l) => ({
        id: l.id,
        refereeId: l.referee_id,
        deltaTrafficBytes: Number(l.delta_traffic_bytes),
        deltaCreditCents: l.delta_credit_cents,
        reason: l.reason,
        createdAt: l.created_at,
      })),
    });
  });
}
