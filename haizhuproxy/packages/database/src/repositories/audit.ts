// audit.ts — Append-only audit log + query helpers.
import { query } from "../client.js";

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  diff: Record<string, unknown> | null;
  ip: string | null;
  user_agent: string;
  created_at: string;
}

export async function appendAuditLog(input: {
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  diff?: Record<string, unknown> | null;
  ip?: string | null;
  userAgent?: string;
}): Promise<void> {
  await query(
    `INSERT INTO audit_log (actor_id, actor_email, action, target_type, target_id, diff, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      input.actorId,
      input.actorEmail,
      input.action,
      input.targetType,
      input.targetId,
      input.diff ?? null,
      input.ip ?? null,
      input.userAgent ?? "",
    ]
  );
}

export async function queryAuditLog(filters: {
  actor?: string;
  action?: string;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}): Promise<{ items: AuditLogRow[]; total: number }> {
  const conds: string[] = [];
  const params: unknown[] = [];
  if (filters.actor) {
    params.push(filters.actor);
    conds.push(`(actor_id = $${params.length} OR actor_email = $${params.length})`);
  }
  if (filters.action) {
    params.push(filters.action);
    conds.push(`action = $${params.length}`);
  }
  if (filters.from) {
    params.push(filters.from);
    conds.push(`created_at >= $${params.length}`);
  }
  if (filters.to) {
    params.push(filters.to);
    conds.push(`created_at <= $${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const offset = (filters.page - 1) * filters.pageSize;
  const countRes = await query<any>(`SELECT COUNT(*)::int AS total FROM audit_log ${where}`, params);
  const res = await query<any>(
    `SELECT id, actor_id, actor_email, action, target_type, target_id, diff, host(ip) AS ip, user_agent, created_at
       FROM audit_log ${where}
      ORDER BY created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, filters.pageSize, offset]
  );
  return { items: res.rows, total: countRes.rows[0].total };
}

export async function queryAuditLogForTarget(targetType: string, targetId: string, limit = 50): Promise<AuditLogRow[]> {
  const res = await query<any>(
    `SELECT id, actor_id, actor_email, action, target_type, target_id, diff, host(ip) AS ip, user_agent, created_at
       FROM audit_log
      WHERE target_type = $1 AND target_id = $2
      ORDER BY created_at DESC
      LIMIT $3`,
    [targetType, targetId, limit]
  );
  return res.rows;
}
