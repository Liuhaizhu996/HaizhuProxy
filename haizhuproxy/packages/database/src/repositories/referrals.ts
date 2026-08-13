// referrals.ts — Referral + referral ledger repository.
import { query } from "../client.js";

export interface ReferralRow {
  id: string;
  referrer_id: string;
  referee_id: string;
  reward_traffic_bytes: number;
  reward_credit_cents: number;
  status: "pending" | "qualified" | "paid" | "rejected";
  qualified_at: string | null;
  created_at: string;
}

export async function createReferral(input: {
  id: string;
  referrerId: string;
  refereeId: string;
  rewardTrafficBytes: number;
  rewardCreditCents: number;
}): Promise<ReferralRow> {
  const res = await query<any>(
    `INSERT INTO referrals (id, referrer_id, referee_id, reward_traffic_bytes, reward_credit_cents)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (referee_id) DO NOTHING
     RETURNING *`,
    [input.id, input.referrerId, input.refereeId, input.rewardTrafficBytes, input.rewardCreditCents]
  );
  return res.rows[0];
}

export async function listReferralsByReferrer(referrerId: string, limit = 50): Promise<ReferralRow[]> {
  const res = await query<any>(
    "SELECT * FROM referrals WHERE referrer_id = $1 ORDER BY created_at DESC LIMIT $2",
    [referrerId, limit]
  );
  return res.rows;
}

export async function getReferralStats(referrerId: string): Promise<{
  invitedCount: number;
  registeredCount: number;
  rewardTrafficBytes: number;
  rewardCreditCents: number;
}> {
  const res = await query<any>(
    `SELECT
       COUNT(*)::int AS invited_count,
       COUNT(*) FILTER (WHERE status IN ('qualified','paid'))::int AS registered_count,
       COALESCE(SUM(reward_traffic_bytes) FILTER (WHERE status IN ('qualified','paid')),0)::bigint AS reward_traffic_bytes,
       COALESCE(SUM(reward_credit_cents) FILTER (WHERE status IN ('qualified','paid')),0)::int AS reward_credit_cents
     FROM referrals WHERE referrer_id = $1`,
    [referrerId]
  );
  const r = res.rows[0];
  return {
    invitedCount: r.invited_count,
    registeredCount: r.registered_count,
    rewardTrafficBytes: Number(r.reward_traffic_bytes),
    rewardCreditCents: r.reward_credit_cents,
  };
}

export async function qualifyReferral(refereeId: string): Promise<ReferralRow | null> {
  const res = await query<any>(
    `UPDATE referrals
        SET status = 'qualified', qualified_at = NOW()
      WHERE referee_id = $1 AND status = 'pending'
      RETURNING *`,
    [refereeId]
  );
  return res.rows[0] || null;
}

export async function appendReferralLedger(input: {
  referrerId: string;
  refereeId: string | null;
  deltaTrafficBytes: number;
  deltaCreditCents: number;
  reason: string;
}): Promise<void> {
  await query(
    `INSERT INTO referral_ledger (referrer_id, referee_id, delta_traffic_bytes, delta_credit_cents, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [input.referrerId, input.refereeId, input.deltaTrafficBytes, input.deltaCreditCents, input.reason]
  );
}

export async function listReferralLedger(referrerId: string, limit = 50): Promise<Array<{ id: string; referee_id: string | null; delta_traffic_bytes: number; delta_credit_cents: number; reason: string; created_at: string }>> {
  const res = await query<any>(
    `SELECT * FROM referral_ledger WHERE referrer_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [referrerId, limit]
  );
  return res.rows;
}
