// users.ts — User repository.
import type { PoolClient } from "pg";
import { query, withTransaction } from "../client.js";
import type { UserRole, UserStatus } from "@haizhu/contracts";

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  role: UserRole;
  status: UserStatus;
  plan: string;
  email_verified: boolean;
  email_verified_at: string | null;
  referral_code: string;
  referred_by: string | null;
  failed_login_count: number;
  locked_until: string | null;
  last_active_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateUserInput {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  role?: UserRole;
  referralCode: string;
  referredById?: string | null;
}

export function rowToUser(r: any): UserRow {
  return {
    id: r.id,
    email: r.email,
    password_hash: r.password_hash,
    display_name: r.display_name,
    role: r.role,
    status: r.status,
    plan: r.plan,
    email_verified: r.email_verified,
    email_verified_at: r.email_verified_at,
    referral_code: r.referral_code,
    referred_by: r.referred_by,
    failed_login_count: r.failed_login_count,
    locked_until: r.locked_until,
    last_active_at: r.last_active_at,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export async function createUser(input: CreateUserInput): Promise<UserRow> {
  const res = await query<any>(
    `INSERT INTO users (id, email, password_hash, display_name, role, referral_code, referred_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      input.id,
      input.email,
      input.passwordHash,
      input.displayName,
      input.role || "USER",
      input.referralCode,
      input.referredById ?? null,
    ]
  );
  return rowToUser(res.rows[0]);
}

export async function findUserById(id: string): Promise<UserRow | null> {
  const res = await query<any>("SELECT * FROM users WHERE id = $1", [id]);
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const res = await query<any>("SELECT * FROM users WHERE email = $1", [email]);
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function findUserByReferralCode(code: string): Promise<UserRow | null> {
  const res = await query<any>("SELECT * FROM users WHERE referral_code = $1", [code]);
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function updateUser(
  id: string,
  patch: Partial<Pick<UserRow, "display_name" | "role" | "status" | "email_verified" | "email_verified_at" | "last_active_at" | "failed_login_count" | "locked_until">>
): Promise<UserRow | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    fields.push(`${k} = $${i++}`);
    values.push(v);
  }
  if (fields.length === 0) return findUserById(id);
  values.push(id);
  const res = await query<any>(
    `UPDATE users SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function recordFailedLogin(userId: string, reason: string): Promise<{ failed: number; lockedUntil: string | null }> {
  return withTransaction(async (client) => {
    const res = await client.query<any>(
      `UPDATE users
         SET failed_login_count = failed_login_count + 1,
             locked_until = CASE WHEN failed_login_count + 1 >= 5 THEN NOW() + INTERVAL '15 minutes' ELSE locked_until END
       WHERE id = $1
       RETURNING failed_login_count, locked_until`,
      [userId]
    );
    await client.query(
      `INSERT INTO login_history (user_id, success, failure_reason) VALUES ($1, FALSE, $2)`,
      [userId, reason]
    );
    return {
      failed: res.rows[0].failed_login_count,
      lockedUntil: res.rows[0].locked_until,
    };
  });
}

export async function recordSuccessfulLogin(userId: string, ip: string | null, ua: string): Promise<void> {
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE users SET failed_login_count = 0, locked_until = NULL, last_active_at = NOW() WHERE id = $1`,
      [userId]
    );
    await client.query(
      `INSERT INTO login_history (user_id, ip, user_agent, success) VALUES ($1, $2, $3, TRUE)`,
      [userId, ip, ua]
    );
  });
}

export async function listLoginHistory(userId: string, limit = 20): Promise<Array<{ id: string; ip: string | null; user_agent: string; success: boolean; failure_reason: string | null; created_at: string }>> {
  const res = await query<any>(
    `SELECT id, host(ip) AS ip, user_agent, success, failure_reason, created_at
       FROM login_history
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [userId, limit]
  );
  return res.rows;
}

export interface AdminUserListFilters {
  search?: string;
  role?: UserRole;
  status?: UserStatus;
  page: number;
  pageSize: number;
}

export async function adminListUsers(filters: AdminUserListFilters): Promise<{ items: UserRow[]; total: number }> {
  const conds: string[] = [];
  const params: unknown[] = [];
  if (filters.search) {
    params.push(`%${filters.search}%`);
    conds.push(`(email ILIKE $${params.length} OR display_name ILIKE $${params.length})`);
  }
  if (filters.role) {
    params.push(filters.role);
    conds.push(`role = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conds.push(`status = $${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const offset = (filters.page - 1) * filters.pageSize;
  const countRes = await query<any>(`SELECT COUNT(*)::int AS total FROM users ${where}`, params);
  const res = await query<any>(
    `SELECT * FROM users ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, filters.pageSize, offset]
  );
  return { items: res.rows.map(rowToUser), total: countRes.rows[0].total };
}

export async function countActiveUsers(since: Date): Promise<number> {
  const res = await query<any>("SELECT COUNT(*)::int AS n FROM users WHERE last_active_at >= $1 AND status = 'active'", [since]);
  return res.rows[0].n;
}

export async function countAllUsers(): Promise<number> {
  const res = await query<any>("SELECT COUNT(*)::int AS n FROM users");
  return res.rows[0].n;
}
