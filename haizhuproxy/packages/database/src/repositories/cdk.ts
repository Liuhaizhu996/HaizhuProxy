// cdk.ts — CDK batch + CDK + redemption repository (transactional, idempotent).
import type { PoolClient } from "pg";
import { query, withTransaction, asQueryable } from "../client.js";
import type { CdkProduct, CdkStatus } from "@haizhu/contracts";

export interface CdkBatchRow {
  id: string;
  product_id: string | null;
  product: CdkProduct;
  traffic_bytes: number | null;
  country_scope: string[];
  proxy_type: string | null;
  protocol_scope: string[];
  validity_days: number;
  max_redeem: number;
  count: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CdkRow {
  id: string;
  code: string;
  batch_id: string;
  product: CdkProduct;
  grant_value: number;
  grant_label: string;
  status: CdkStatus;
  country_scope: string[];
  protocol_scope: string[];
  proxy_type: string | null;
  validity_days: number;
  max_redeem: number;
  redeem_count: number;
  expires_at: string;
  created_at: string;
  used_by: string | null;
  used_at: string | null;
}

export async function createCdkBatch(input: {
  id: string;
  productId: string | null;
  product: CdkProduct;
  trafficBytes: number | null;
  countryScope: string[];
  proxyType: string | null;
  protocolScope: string[];
  validityDays: number;
  maxRedeem: number;
  count: number;
  note: string | null;
  createdBy: string | null;
}): Promise<CdkBatchRow> {
  const res = await query<any>(
    `INSERT INTO cdk_batches (id, product_id, product, traffic_bytes, country_scope, proxy_type, protocol_scope, validity_days, max_redeem, count, note, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [
      input.id,
      input.productId,
      input.product,
      input.trafficBytes,
      input.countryScope,
      input.proxyType,
      input.protocolScope,
      input.validityDays,
      input.maxRedeem,
      input.count,
      input.note,
      input.createdBy,
    ]
  );
  return res.rows[0];
}

export async function bulkInsertCdks(rows: Array<{
  id: string;
  code: string;
  batchId: string;
  product: CdkProduct;
  grantValue: number;
  grantLabel: string;
  countryScope: string[];
  protocolScope: string[];
  proxyType: string | null;
  validityDays: number;
  maxRedeem: number;
  expiresAt: Date;
}>): Promise<number> {
  // Use a single multi-row insert for performance
  if (rows.length === 0) return 0;
  const values: string[] = [];
  const params: unknown[] = [];
  let i = 1;
  for (const r of rows) {
    params.push(r.id, r.code, r.batchId, r.product, r.grantValue, r.grantLabel, r.countryScope, r.protocolScope, r.proxyType, r.validityDays, r.maxRedeem, r.expiresAt);
    const ph = Array.from({ length: 12 }, (_, k) => `$${i + k}`).join(",");
    values.push(`(${ph})`);
    i += 12;
  }
  const res = await query<any>(
    `INSERT INTO cdks (id, code, batch_id, product, grant_value, grant_label, country_scope, protocol_scope, proxy_type, validity_days, max_redeem, expires_at)
     VALUES ${values.join(",")}`,
    params
  );
  return res.rowCount ?? 0;
}

export async function findCdkByCode(code: string, client?: PoolClient): Promise<CdkRow | null> {
  const q = asQueryable(client);
  const res = await q.query<any>("SELECT * FROM cdks WHERE code = $1", [code]);
  return res.rows[0] || null;
}

export async function findCdkById(id: string): Promise<CdkRow | null> {
  const res = await query<any>("SELECT * FROM cdks WHERE id = $1", [id]);
  return res.rows[0] || null;
}

export async function listCdksByUser(userId: string, limit = 50): Promise<Array<{ id: string; code: string; product: string; grant_value: number; grant_label: string; status: string; redeemed_at: string | null; traffic_added: number }>> {
  const res = await query<any>(
    `SELECT c.id, c.code, c.product, c.grant_value, c.grant_label, c.status, r.redeemed_at, r.traffic_added
       FROM cdk_redemptions r
       JOIN cdks c ON c.id = r.cdk_id
      WHERE r.user_id = $1
      ORDER BY r.redeemed_at DESC
      LIMIT $2`,
    [userId, limit]
  );
  return res.rows;
}

export async function listCdkBatches(limit = 100): Promise<CdkBatchRow[]> {
  const res = await query<any>("SELECT * FROM cdk_batches ORDER BY created_at DESC LIMIT $1", [limit]);
  return res.rows;
}

export async function listCdksByBatch(batchId: string, limit = 5000): Promise<CdkRow[]> {
  const res = await query<any>("SELECT * FROM cdks WHERE batch_id = $1 ORDER BY created_at ASC LIMIT $2", [batchId, limit]);
  return res.rows;
}

export interface CdkListFilters {
  batchId?: string;
  status?: CdkStatus;
  page: number;
  pageSize: number;
}

export async function adminListCdks(filters: CdkListFilters): Promise<{ items: CdkRow[]; total: number }> {
  const conds: string[] = [];
  const params: unknown[] = [];
  if (filters.batchId) {
    params.push(filters.batchId);
    conds.push(`batch_id = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conds.push(`status = $${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const offset = (filters.page - 1) * filters.pageSize;
  const countRes = await query<any>(`SELECT COUNT(*)::int AS total FROM cdks ${where}`, params);
  const res = await query<any>(
    `SELECT * FROM cdks ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, filters.pageSize, offset]
  );
  return { items: res.rows, total: countRes.rows[0].total };
}

export async function updateCdkStatus(id: string, status: CdkStatus): Promise<void> {
  await query("UPDATE cdks SET status = $2 WHERE id = $1", [id, status]);
}

export async function expirePastCdks(): Promise<number> {
  const res = await query<any>(
    "UPDATE cdks SET status = 'expired' WHERE status IN ('unused','redeemed') AND expires_at < NOW() AND expires_at IS NOT NULL"
  );
  return res.rowCount ?? 0;
}

export async function countRedeemedCdks(): Promise<number> {
  const res = await query<any>("SELECT COUNT(*)::int AS n FROM cdk_redemptions");
  return res.rows[0].n;
}

export async function countUnusedCdks(): Promise<number> {
  const res = await query<any>("SELECT COUNT(*)::int AS n FROM cdks WHERE status = 'unused'");
  return res.rows[0].n;
}

/**
 * Atomically redeem a CDK with `FOR UPDATE` + unique constraint on `cdk_redemptions.cdk_id`.
 * Returns the redemption row, or throws if already redeemed / disabled / expired.
 */
export async function redeemCdk(input: {
  cdkId: string;
  userId: string;
  trafficAdded: number;
  ip: string | null;
  userAgent: string;
  walletId: string;
}): Promise<{ redemptionId: string; newBalance: number; redeemedAt: string }> {
  return withTransaction(async (client) => {
    // Lock the CDK row
    const cdkRes = await client.query<any>("SELECT * FROM cdks WHERE id = $1 FOR UPDATE", [input.cdkId]);
    if (cdkRes.rows.length === 0) throw new CdkNotFoundError();
    const cdk = cdkRes.rows[0];
    if (cdk.status === "redeemed") throw new CdkAlreadyRedeemedError(cdk.code);
    if (cdk.status === "disabled") throw new CdkDisabledError(cdk.code);
    if (cdk.status === "expired" || new Date(cdk.expires_at) < new Date()) {
      throw new CdkExpiredError(cdk.code);
    }
    if (cdk.redeem_count >= cdk.max_redeem) throw new CdkAlreadyRedeemedError(cdk.code);

    const redemptionId = `rdm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    // The unique constraint on cdk_redemptions.cdk_id enforces single-redemption idempotency
    // at the DB level even under race conditions.
    try {
      await client.query(
        `INSERT INTO cdk_redemptions (id, cdk_id, user_id, traffic_added, ip, user_agent)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [redemptionId, input.cdkId, input.userId, input.trafficAdded, input.ip, input.userAgent]
      );
    } catch (err: any) {
      if (err.code === "23505") throw new CdkAlreadyRedeemedError(cdk.code);
      throw err;
    }
    await client.query(
      "UPDATE cdks SET status = 'redeemed', redeem_count = redeem_count + 1, used_by = $2, used_at = NOW() WHERE id = $1",
      [input.cdkId, input.userId]
    );

    // Credit the wallet (FOR UPDATE locked inside creditWallet).
    const creditRes = await client.query<any>(
      `UPDATE traffic_wallets
          SET total_bytes = total_bytes + $2,
              remaining_bytes = remaining_bytes + $2
        WHERE id = $1
        RETURNING remaining_bytes`,
      [input.walletId, input.trafficAdded]
    );
    const newBalance = Number(creditRes.rows[0].remaining_bytes);
    await client.query(
      `INSERT INTO traffic_ledger (wallet_id, user_id, delta_bytes, balance_after, reason, ref_id, note)
       VALUES ($1, $2, $3, $4, 'cdk', $5, $6)`,
      [input.walletId, input.userId, input.trafficAdded, newBalance, input.cdkId, `CDK redeemed`]
    );

    return {
      redemptionId,
      newBalance,
      redeemedAt: new Date().toISOString(),
    };
  });
}

export class CdkNotFoundError extends Error {
  readonly code = "INVALID_CDK";
  constructor() {
    super("CDK not found");
    this.name = "CdkNotFoundError";
  }
}
export class CdkAlreadyRedeemedError extends Error {
  readonly code = "CDK_REDEEMED";
  constructor(code: string) {
    super(`CDK ${code} has already been redeemed`);
    this.name = "CdkAlreadyRedeemedError";
  }
}
export class CdkExpiredError extends Error {
  readonly code = "CDK_EXPIRED";
  constructor(code: string) {
    super(`CDK ${code} has expired`);
    this.name = "CdkExpiredError";
  }
}
export class CdkDisabledError extends Error {
  readonly code = "CDK_DISABLED";
  constructor(code: string) {
    super(`CDK ${code} is disabled`);
    this.name = "CdkDisabledError";
  }
}
