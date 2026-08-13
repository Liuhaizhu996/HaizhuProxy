// sessions.ts — Session repository (refresh token rotation).
import { query } from "../client.js";
import { hashSecret } from "@haizhu/config";

export interface SessionRow {
  id: string;
  user_id: string;
  refresh_token_hash: string;
  user_agent: string;
  ip: string | null;
  location: string;
  created_at: string;
  last_used_at: string;
  expires_at: string;
  revoked_at: string | null;
}

export async function createSession(input: {
  id: string;
  userId: string;
  refreshToken: string;
  userAgent: string;
  ip: string | null;
  location?: string;
  expiresAt: Date;
}): Promise<SessionRow> {
  const hash = hashSecret(input.refreshToken);
  const res = await query<any>(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, user_agent, ip, location, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [input.id, input.userId, hash, input.userAgent, input.ip, input.location || "", input.expiresAt]
  );
  return res.rows[0];
}

export async function findActiveSessionByRefreshToken(refreshToken: string): Promise<SessionRow | null> {
  const hash = hashSecret(refreshToken);
  const res = await query<any>(
    `SELECT * FROM sessions
      WHERE refresh_token_hash = $1
        AND revoked_at IS NULL
        AND expires_at > NOW()
      LIMIT 1`,
    [hash]
  );
  return res.rows[0] || null;
}

export async function findSessionById(id: string): Promise<SessionRow | null> {
  const res = await query<any>("SELECT * FROM sessions WHERE id = $1", [id]);
  return res.rows[0] || null;
}

export async function listSessionsByUser(userId: string): Promise<SessionRow[]> {
  const res = await query<any>(
    `SELECT * FROM sessions
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
      ORDER BY last_used_at DESC`,
    [userId]
  );
  return res.rows;
}

export async function touchSession(sessionId: string): Promise<void> {
  await query("UPDATE sessions SET last_used_at = NOW() WHERE id = $1", [sessionId]);
}

export async function revokeSession(id: string): Promise<void> {
  await query("UPDATE sessions SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL", [id]);
}

export async function revokeAllOtherSessions(userId: string, exceptSessionId: string): Promise<number> {
  const res = await query<any>(
    `UPDATE sessions SET revoked_at = NOW()
      WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
    [userId, exceptSessionId]
  );
  return res.rowCount ?? 0;
}

export async function revokeAllUserSessions(userId: string): Promise<number> {
  const res = await query<any>(
    "UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL",
    [userId]
  );
  return res.rowCount ?? 0;
}

export async function purgeExpiredSessions(): Promise<number> {
  const res = await query<any>("DELETE FROM sessions WHERE expires_at < NOW() AND revoked_at IS NOT NULL");
  return res.rowCount ?? 0;
}
