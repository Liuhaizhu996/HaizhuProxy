// traffic.ts — Traffic wallet + ledger repository (transactional).
import type { PoolClient } from "pg";
import { query, withTransaction, asQueryable } from "../client.js";
import type { LedgerReason } from "@haizhu/contracts";

export interface TrafficWalletRow {
  id: string;
  user_id: string;
  grant_type: string;
  total_bytes: bigint;
  used_bytes: bigint;
  remaining_bytes: bigint;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function findWalletByUserAndGrant(userId: string, grantType: string, client?: PoolClient): Promise<TrafficWalletRow | null> {
  const q = asQueryable(client);
  const res = await q.query<any>(
    "SELECT * FROM traffic_wallets WHERE user_id = $1 AND grant_type = $2 FOR UPDATE",
    [userId, grantType]
  );
  return res.rows[0] || null;
}

export async function listWalletsByUser(userId: string): Promise<TrafficWalletRow[]> {
  const res = await query<any>(
    "SELECT * FROM traffic_wallets WHERE user_id = $1 ORDER BY created_at ASC",
    [userId]
  );
  return res.rows;
}

export async function getAggregateWallet(userId: string): Promise<{
  remainingBytes: number;
  totalBytes: number;
  usedBytes: number;
  expiresAt: string | null;
}> {
  const res = await query<any>(
    `SELECT
       COALESCE(SUM(remaining_bytes), 0)::bigint AS remaining_bytes,
       COALESCE(SUM(total_bytes), 0)::bigint AS total_bytes,
       COALESCE(SUM(used_bytes), 0)::bigint AS used_bytes,
       MIN(expires_at) AS expires_at
     FROM traffic_wallets WHERE user_id = $1`,
    [userId]
  );
  const r = res.rows[0];
  return {
    remainingBytes: Number(r.remaining_bytes),
    totalBytes: Number(r.total_bytes),
    usedBytes: Number(r.used_bytes),
    expiresAt: r.expires_at,
  };
}

export async function createWallet(input: {
  id: string;
  userId: string;
  grantType: string;
  totalBytes: number;
  expiresAt?: Date | null;
}): Promise<TrafficWalletRow> {
  const res = await query<any>(
    `INSERT INTO traffic_wallets (id, user_id, grant_type, total_bytes, used_bytes, remaining_bytes, expires_at)
     VALUES ($1, $2, $3, $4, 0, $4, $5)
     ON CONFLICT (user_id, grant_type) DO UPDATE
       SET total_bytes = traffic_wallets.total_bytes + EXCLUDED.total_bytes,
           remaining_bytes = traffic_wallets.remaining_bytes + EXCLUDED.total_bytes
     RETURNING *`,
    [input.id, input.userId, input.grantType, input.totalBytes, input.expiresAt ?? null]
  );
  return res.rows[0];
}

/**
 * Credit a wallet atomically. Writes a ledger row. Returns updated wallet.
 * Locks the wallet row with FOR UPDATE — safe under concurrency.
 */
export async function creditWallet(input: {
  walletId: string;
  userId: string;
  deltaBytes: number;
  reason: LedgerReason;
  refId?: string | null;
  note?: string | null;
  client: PoolClient;
}): Promise<TrafficWalletRow> {
  const { client, walletId, userId, deltaBytes, reason, refId, note } = input;
  if (deltaBytes <= 0) throw new Error("credit delta must be positive");
  const res = await client.query<any>(
    `UPDATE traffic_wallets
        SET total_bytes = total_bytes + $2,
            remaining_bytes = remaining_bytes + $2
      WHERE id = $1
      RETURNING *`,
    [walletId, deltaBytes]
  );
  if (res.rows.length === 0) throw new Error(`wallet ${walletId} not found`);
  const updated = res.rows[0];
  await client.query(
    `INSERT INTO traffic_ledger (wallet_id, user_id, delta_bytes, balance_after, reason, ref_id, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [walletId, userId, deltaBytes, updated.remaining_bytes, reason, refId ?? null, note ?? null]
  );
  return updated;
}

/**
 * Debit a wallet atomically. Throws if insufficient balance.
 * Caller is responsible for ensuring the wallet is locked (FOR UPDATE).
 */
export async function debitWallet(input: {
  walletId: string;
  userId: string;
  deltaBytes: number;
  reason: LedgerReason;
  refId?: string | null;
  note?: string | null;
  client: PoolClient;
}): Promise<TrafficWalletRow> {
  const { client, walletId, userId, deltaBytes, reason, refId, note } = input;
  if (deltaBytes <= 0) throw new Error("debit delta must be positive");
  const res = await client.query<any>(
    `UPDATE traffic_wallets
        SET used_bytes = used_bytes + $2,
            remaining_bytes = remaining_bytes - $2
      WHERE id = $1 AND remaining_bytes >= $2
      RETURNING *`,
    [walletId, deltaBytes]
  );
  if (res.rows.length === 0) {
    throw new InsufficientBalanceError(walletId);
  }
  const updated = res.rows[0];
  await client.query(
    `INSERT INTO traffic_ledger (wallet_id, user_id, delta_bytes, balance_after, reason, ref_id, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [walletId, userId, -deltaBytes, updated.remaining_bytes, reason, refId ?? null, note ?? null]
  );
  return updated;
}

export class InsufficientBalanceError extends Error {
  readonly code = "TRAFFIC_INSUFFICIENT";
  constructor(walletId: string) {
    super(`Insufficient balance in wallet ${walletId}`);
    this.name = "InsufficientBalanceError";
  }
}

export async function recordUsage(input: {
  userId: string;
  bucketHour: Date;
  uploadBytes: number;
  downloadBytes: number;
  connections: number;
  requests: number;
  client?: PoolClient;
}): Promise<void> {
  const q = asQueryable(input.client);
  await q.query<any>(
    `INSERT INTO traffic_usage (user_id, bucket_hour, upload_bytes, download_bytes, total_bytes, connections, requests)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, bucket_hour) DO UPDATE
       SET upload_bytes   = traffic_usage.upload_bytes   + EXCLUDED.upload_bytes,
           download_bytes = traffic_usage.download_bytes + EXCLUDED.download_bytes,
           total_bytes    = traffic_usage.total_bytes    + EXCLUDED.total_bytes,
           connections    = traffic_usage.connections    + EXCLUDED.connections,
           requests       = traffic_usage.requests       + EXCLUDED.requests,
           updated_at     = NOW()`,
    [
      input.userId,
      input.bucketHour,
      input.uploadBytes,
      input.downloadBytes,
      input.uploadBytes + input.downloadBytes,
      input.connections,
      input.requests,
    ]
  );
}

export async function getUsageSummary(userId: string, range: "today" | "7d" | "30d" | "total"): Promise<{
  upload: number;
  download: number;
  total: number;
  connections: number;
  requests: number;
}> {
  let sinceClause = "";
  const params: unknown[] = [userId];
  if (range !== "total") {
    const hours = range === "today" ? 24 : range === "7d" ? 24 * 7 : 24 * 30;
    sinceClause = "AND bucket_hour >= date_trunc('hour', NOW() - ($2 || ' hours')::interval)";
    params.push(String(hours));
  }
  const res = await query<any>(
    `SELECT
       COALESCE(SUM(upload_bytes),0)::bigint AS upload,
       COALESCE(SUM(download_bytes),0)::bigint AS download,
       COALESCE(SUM(total_bytes),0)::bigint AS total,
       COALESCE(SUM(connections),0)::int AS connections,
       COALESCE(SUM(requests),0)::int AS requests
     FROM traffic_usage
     WHERE user_id = $1 ${sinceClause}`,
    params
  );
  const r = res.rows[0];
  return {
    upload: Number(r.upload),
    download: Number(r.download),
    total: Number(r.total),
    connections: Number(r.connections),
    requests: Number(r.requests),
  };
}

export async function getUsageSeries(userId: string, range: "today" | "7d" | "30d" | "total"): Promise<Array<{ ts: string; bytes: number }>> {
  let hours = 24;
  if (range === "7d") hours = 24 * 7;
  else if (range === "30d") hours = 24 * 30;
  else if (range === "total") hours = 24 * 90; // cap series at 90d
  const res = await query<any>(
    `SELECT date_trunc('hour', bucket_hour) AS ts, SUM(total_bytes)::bigint AS bytes
     FROM traffic_usage
     WHERE user_id = $1 AND bucket_hour >= NOW() - ($2 || ' hours')::interval
     GROUP BY 1
     ORDER BY 1 ASC`,
    [userId, String(hours)]
  );
  return res.rows.map((r: any) => ({ ts: r.ts, bytes: Number(r.bytes) }));
}

export async function getAdminTrafficTotals(): Promise<{ totalBytes: number; todayBytes: number }> {
  const res = await query<any>(
    `SELECT
       (SELECT COALESCE(SUM(used_bytes),0)::bigint FROM traffic_wallets) AS total_bytes,
       (SELECT COALESCE(SUM(total_bytes),0)::bigint FROM traffic_usage WHERE bucket_hour >= date_trunc('day', NOW())) AS today_bytes`
  );
  return {
    totalBytes: Number(res.rows[0].total_bytes),
    todayBytes: Number(res.rows[0].today_bytes),
  };
}

/**
 * Snapshot current remaining balance for a user (used by worker for trend charts).
 */
export async function snapshotUserBalance(userId: string, remainingBytes: number, usedBytes: number): Promise<void> {
  await query(
    "INSERT INTO traffic_snapshots (user_id, remaining_bytes, used_bytes) VALUES ($1, $2, $3)",
    [userId, remainingBytes, usedBytes]
  );
}

export { withTransaction };
