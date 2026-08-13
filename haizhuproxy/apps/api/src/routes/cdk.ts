// apps/api/src/routes/cdk.ts — CDK redeem + history.
import type { FastifyInstance } from "fastify";
import { RedeemCdkSchema } from "@haizhu/contracts";
import { AppError, ErrorCode } from "@haizhu/shared";
import {
  findCdkByCode,
  findCdkById,
  listCdksByUser,
  redeemCdk,
  CdkNotFoundError,
  CdkAlreadyRedeemedError,
  CdkExpiredError,
  CdkDisabledError,
} from "@haizhu/database";
import {
  findWalletByUserAndGrant,
  withTransaction,
} from "@haizhu/database";
import { rateLimit } from "../lib/redis.js";
import { ok, fail, getClientIp, getUserAgent } from "../lib/http.js";

export async function cdkRoutes(app: FastifyInstance): Promise<void> {
  // ─── POST /cdk/redeem ───────────────────────────────────────────────────
  app.post("/cdk/redeem", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    // Rate limit: user 10/min
    const rl = await rateLimit(`redeem:${principal.id}`, 10, 60);
    if (!rl.ok) {
      return fail(reply, ErrorCode.RateLimited, "Too many redemption attempts", 429, { retryAfter: rl.retryAfter });
    }

    const input = RedeemCdkSchema.parse(req.body);
    const cdk = await findCdkByCode(input.code);
    if (!cdk) throw new CdkNotFoundError();

    // Compute grant value (default to traffic_bytes)
    const trafficAdded = Number(cdk.grant_value) || 0;
    if (trafficAdded <= 0) {
      return fail(reply, ErrorCode.InvalidCdk, "CDK has no traffic grant", 422);
    }

    // Ensure wallet exists for grant_type "cdk"
    let walletId: string | null = null;
    await withTransaction(async (client) => {
      let wallet = await findWalletByUserAndGrant(principal.id, "cdk", client);
      if (!wallet) {
        // Create empty wallet
        const walletId_ = `wlt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
        const res = await client.query(
          `INSERT INTO traffic_wallets (id, user_id, grant_type, total_bytes, used_bytes, remaining_bytes)
           VALUES ($1, $2, 'cdk', 0, 0, 0) RETURNING id`,
          [walletId_, principal.id]
        );
        walletId = res.rows[0].id;
      } else {
        walletId = wallet.id;
      }
    });
    if (!walletId) throw new AppError(ErrorCode.Internal, "Failed to ensure wallet", 500);

    try {
      const result = await redeemCdk({
        cdkId: cdk.id,
        userId: principal.id,
        trafficAdded,
        ip: getClientIp(req),
        userAgent: getUserAgent(req),
        walletId,
      });
      await app.audit(req, "cdk.redeem", "cdk", cdk.id, { trafficAdded, code: cdk.code });
      // Re-fetch the CDK to get the latest scope info
      const updatedCdk = await findCdkById(cdk.id);
      return ok(reply, {
        redemptionId: result.redemptionId,
        trafficAdded,
        productType: cdk.product,
        countryScope: updatedCdk?.country_scope || cdk.country_scope,
        protocolScope: updatedCdk?.protocol_scope || cdk.protocol_scope,
        validityDays: cdk.validity_days,
        maxConcurrency: 50,
        newBalance: result.newBalance,
        redeemedAt: result.redeemedAt,
      }, 200);
    } catch (err) {
      if (err instanceof CdkAlreadyRedeemedError) {
        return fail(reply, ErrorCode.CdkRedeemed, err.message, 409);
      }
      if (err instanceof CdkExpiredError) {
        return fail(reply, ErrorCode.CdkExpired, err.message, 422);
      }
      if (err instanceof CdkDisabledError) {
        return fail(reply, ErrorCode.CdkDisabled, err.message, 422);
      }
      if (err instanceof CdkNotFoundError) {
        return fail(reply, ErrorCode.InvalidCdk, err.message, 404);
      }
      throw err;
    }
  });

  // ─── GET /cdk/redemptions ───────────────────────────────────────────────
  app.get("/cdk/redemptions", { preHandler: app.authenticate }, async (req, reply) => {
    const rows = await listCdksByUser(req.principal!.id, 100);
    return ok(reply, {
      items: rows.map((r) => ({
        id: r.id,
        code: r.code,
        product: r.product,
        grantValue: Number(r.grant_value),
        grantLabel: r.grant_label,
        status: r.status,
        redeemedAt: r.redeemed_at,
        trafficAdded: Number(r.traffic_added || 0),
      })),
    });
  });
}
