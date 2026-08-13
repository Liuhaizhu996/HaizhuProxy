// proxies.ts — Proxy node + endpoint repository.
import { query } from "../client.js";
import type { NodeProtocol, NodeStatus, NodeType, MeteringMode, EndpointStatus, SessionType } from "@haizhu/contracts";

export interface ProxyNodeRow {
  id: string;
  name: string;
  country_code: string;
  region: string | null;
  city: string | null;
  host: string;
  port: number;
  protocols: NodeProtocol[];
  type: NodeType;
  provider_id: string | null;
  metering_mode: MeteringMode;
  upstream_username: string | null;
  upstream_password_enc: any;
  traffic_limit_bytes: number | null;
  status: NodeStatus;
  latency_ms: number | null;
  last_check_at: string | null;
  success_rate: string;
  failure_count: number;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface CreateNodeInput {
  id: string;
  name: string;
  country: string;
  region?: string | null;
  city?: string | null;
  host: string;
  port: number;
  protocols: NodeProtocol[];
  type: NodeType;
  providerId?: string | null;
  meteringMode: MeteringMode;
  upstreamUsername?: string | null;
  upstreamPasswordEnc?: any;
  trafficLimitBytes?: number | null;
  tags?: string[];
}

export async function createNode(input: CreateNodeInput): Promise<ProxyNodeRow> {
  const res = await query<any>(
    `INSERT INTO proxy_nodes (id, name, country_code, region, city, host, port, protocols, type, provider_id, metering_mode, upstream_username, upstream_password_enc, traffic_limit_bytes, tags)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      input.id,
      input.name,
      input.country,
      input.region ?? null,
      input.city ?? null,
      input.host,
      input.port,
      input.protocols,
      input.type,
      input.providerId ?? null,
      input.meteringMode,
      input.upstreamUsername ?? null,
      input.upstreamPasswordEnc ?? null,
      input.trafficLimitBytes ?? null,
      input.tags ?? [],
    ]
  );
  return res.rows[0];
}

export async function findNodeById(id: string): Promise<ProxyNodeRow | null> {
  const res = await query<any>("SELECT * FROM proxy_nodes WHERE id = $1", [id]);
  return res.rows[0] || null;
}

export async function findNodeByHostPort(host: string, port: number): Promise<ProxyNodeRow | null> {
  const res = await query<any>("SELECT * FROM proxy_nodes WHERE host = $1 AND port = $2", [host, port]);
  return res.rows[0] || null;
}

export async function updateNode(id: string, patch: Partial<CreateNodeInput> & { status?: NodeStatus; latencyMs?: number; lastCheckAt?: Date; successRate?: number; failureCount?: number }): Promise<ProxyNodeRow | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  const map: Record<string, string> = {
    name: "name",
    country: "country_code",
    region: "region",
    city: "city",
    host: "host",
    port: "port",
    protocols: "protocols",
    type: "type",
    providerId: "provider_id",
    meteringMode: "metering_mode",
    upstreamUsername: "upstream_username",
    upstreamPasswordEnc: "upstream_password_enc",
    trafficLimitBytes: "traffic_limit_bytes",
    tags: "tags",
    status: "status",
    latencyMs: "latency_ms",
    lastCheckAt: "last_check_at",
    successRate: "success_rate",
    failureCount: "failure_count",
  };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    const col = map[k];
    if (!col) continue;
    fields.push(`${col} = $${i++}`);
    values.push(v);
  }
  if (fields.length === 0) return findNodeById(id);
  values.push(id);
  const res = await query<any>(
    `UPDATE proxy_nodes SET ${fields.join(", ")} WHERE id = $${i} RETURNING *`,
    values
  );
  return res.rows[0] || null;
}

export async function softDeleteNode(id: string): Promise<void> {
  await query("UPDATE proxy_nodes SET status = 'disabled' WHERE id = $1", [id]);
}

export async function listNodes(filters: {
  country?: string;
  status?: NodeStatus;
  provider?: string;
  type?: NodeType;
  page: number;
  pageSize: number;
}): Promise<{ items: ProxyNodeRow[]; total: number }> {
  const conds: string[] = [];
  const params: unknown[] = [];
  if (filters.country) {
    params.push(filters.country);
    conds.push(`country_code = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conds.push(`status = $${params.length}`);
  }
  if (filters.provider) {
    params.push(filters.provider);
    conds.push(`provider_id = $${params.length}`);
  }
  if (filters.type) {
    params.push(filters.type);
    conds.push(`type = $${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const offset = (filters.page - 1) * filters.pageSize;
  const countRes = await query<any>(`SELECT COUNT(*)::int AS total FROM proxy_nodes ${where}`, params);
  const res = await query<any>(
    `SELECT * FROM proxy_nodes ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, filters.pageSize, offset]
  );
  return { items: res.rows, total: countRes.rows[0].total };
}

export async function listNodesForCountry(country: string): Promise<ProxyNodeRow[]> {
  const res = await query<any>(
    `SELECT * FROM proxy_nodes WHERE country_code = $1 AND status = 'healthy' ORDER BY latency_ms ASC NULLS LAST LIMIT 100`,
    [country]
  );
  return res.rows;
}

export interface CountryAggregateRow {
  code: string;
  name: string;
  flag: string;
  online_nodes: number;
  total_nodes: number;
  avg_latency_ms: number;
  types: string[];
}

export async function listCountryAggregates(): Promise<CountryAggregateRow[]> {
  const res = await query<any>(
    `SELECT c.code, c.name, c.flag,
            COUNT(*) FILTER (WHERE n.status = 'healthy')::int AS online_nodes,
            COUNT(*)::int AS total_nodes,
            COALESCE(AVG(n.latency_ms) FILTER (WHERE n.latency_ms IS NOT NULL), 0)::int AS avg_latency_ms,
            COALESCE(array_agg(DISTINCT n.type) FILTER (WHERE n.type IS NOT NULL), ARRAY[]::text[]) AS types
       FROM countries c
       LEFT JOIN proxy_nodes n ON n.country_code = c.code
      GROUP BY c.code, c.name, c.flag
      ORDER BY online_nodes DESC, c.name ASC`
  );
  return res.rows;
}

// ─── Endpoints ───────────────────────────────────────────────────────────────

export interface ProxyEndpointRow {
  id: string;
  user_id: string;
  node_id: string;
  country_code: string;
  region: string | null;
  host: string;
  port: number;
  protocol: NodeProtocol;
  type: NodeType;
  session_type: SessionType;
  username: string;
  password_enc: any;
  traffic_used_bytes: number;
  traffic_limit_bytes: number;
  expires_at: string | null;
  status: EndpointStatus;
  last_active_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function createEndpoint(input: {
  id: string;
  userId: string;
  nodeId: string;
  country: string;
  region?: string | null;
  host: string;
  port: number;
  protocol: NodeProtocol;
  type: NodeType;
  sessionType: SessionType;
  username: string;
  passwordEnc: any;
  trafficLimitBytes: number;
  expiresAt?: Date | null;
}): Promise<ProxyEndpointRow> {
  const res = await query<any>(
    `INSERT INTO proxy_endpoints
       (id, user_id, node_id, country_code, region, host, port, protocol, type, session_type, username, password_enc, traffic_limit_bytes, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     RETURNING *`,
    [
      input.id,
      input.userId,
      input.nodeId,
      input.country,
      input.region ?? null,
      input.host,
      input.port,
      input.protocol,
      input.type,
      input.sessionType,
      input.username,
      input.passwordEnc,
      input.trafficLimitBytes,
      input.expiresAt ?? null,
    ]
  );
  return res.rows[0];
}

export async function findEndpointById(id: string): Promise<ProxyEndpointRow | null> {
  const res = await query<any>("SELECT * FROM proxy_endpoints WHERE id = $1", [id]);
  return res.rows[0] || null;
}

export async function findEndpointByUsername(username: string): Promise<ProxyEndpointRow | null> {
  const res = await query<any>("SELECT * FROM proxy_endpoints WHERE username = $1", [username]);
  return res.rows[0] || null;
}

export async function listEndpointsByUser(userId: string, filters: { status?: EndpointStatus; page: number; pageSize: number }): Promise<{ items: ProxyEndpointRow[]; total: number }> {
  const conds = ["user_id = $1"];
  const params: unknown[] = [userId];
  if (filters.status) {
    params.push(filters.status);
    conds.push(`status = $${params.length}`);
  }
  const where = `WHERE ${conds.join(" AND ")}`;
  const offset = (filters.page - 1) * filters.pageSize;
  const countRes = await query<any>(`SELECT COUNT(*)::int AS total FROM proxy_endpoints ${where}`, params);
  const res = await query<any>(
    `SELECT * FROM proxy_endpoints ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, filters.pageSize, offset]
  );
  return { items: res.rows, total: countRes.rows[0].total };
}

export async function updateEndpointCredentials(id: string, username: string, passwordEnc: any): Promise<ProxyEndpointRow | null> {
  const res = await query<any>(
    "UPDATE proxy_endpoints SET username = $2, password_enc = $3 WHERE id = $1 RETURNING *",
    [id, username, passwordEnc]
  );
  return res.rows[0] || null;
}

export async function updateEndpointStatus(id: string, status: EndpointStatus): Promise<void> {
  await query("UPDATE proxy_endpoints SET status = $2 WHERE id = $1", [id, status]);
}

export async function updateEndpointUsage(id: string, usedDelta: number): Promise<ProxyEndpointRow | null> {
  const res = await query<any>(
    "UPDATE proxy_endpoints SET traffic_used_bytes = traffic_used_bytes + $2, last_active_at = NOW() WHERE id = $1 RETURNING *",
    [id, usedDelta]
  );
  return res.rows[0] || null;
}

export async function expireEndpoints(): Promise<number> {
  const res = await query<any>(
    "UPDATE proxy_endpoints SET status = 'expired' WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < NOW()"
  );
  return res.rowCount ?? 0;
}

export async function countActiveEndpoints(): Promise<number> {
  const res = await query<any>("SELECT COUNT(*)::int AS n FROM proxy_endpoints WHERE status = 'active'");
  return res.rows[0].n;
}

export async function countAllNodes(): Promise<number> {
  const res = await query<any>("SELECT COUNT(*)::int AS n FROM proxy_nodes");
  return res.rows[0].n;
}

export async function countOnlineNodes(): Promise<number> {
  const res = await query<any>("SELECT COUNT(*)::int AS n FROM proxy_nodes WHERE status = 'healthy'");
  return res.rows[0].n;
}
