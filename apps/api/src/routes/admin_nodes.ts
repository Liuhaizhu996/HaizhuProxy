// apps/api/src/routes/admin_nodes.ts — Admin: nodes (CRUD + bulk import) + providers.
import type { FastifyInstance } from "fastify";
import { AdminCreateNodeSchema, AdminUpdateNodeSchema } from "@haizhu/contracts";
import type { NodeProtocol, NodeType, MeteringMode, NodeStatus } from "@haizhu/contracts";
import {
  createNode,
  findNodeById,
  updateNode,
  softDeleteNode,
  listNodes,
  findNodeByHostPort,
} from "@haizhu/database";
import { query } from "@haizhu/database";
import { requireAdmin, requireAdminWrite } from "@haizhu/auth";
import { AppError, ErrorCode, clampPagination, generateId } from "@haizhu/shared";
import { loadEnv, encryptString, decryptString } from "@haizhu/config";
import { ok, paginated, fail, noContent } from "../lib/http.js";
import { getRedis } from "../lib/redis.js";
import { getProviderAdapter } from "@haizhu/providers";

export async function adminNodeRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /admin/nodes ───────────────────────────────────────────────────
  app.get("/admin/nodes", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const q = req.query as any;
    const { page, pageSize } = clampPagination(q.page, q.pageSize);
    const result = await listNodes({
      country: q.country,
      status: q.status,
      provider: q.provider,
      type: q.type,
      page,
      pageSize,
    });
    return paginated(reply, result.items, result.total, page, pageSize);
  });

  // ─── POST /admin/nodes ──────────────────────────────────────────────────
  app.post("/admin/nodes", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const input = AdminCreateNodeSchema.parse(req.body);
    const env = loadEnv();

    // Duplicate detection on (host, port)
    const dup = await findNodeByHostPort(input.host, input.port);
    if (dup) {
      return fail(reply, ErrorCode.Conflict, "Node with this host:port already exists", 409);
    }

    // Encrypt upstream password if provided
    let upstreamPasswordEnc: any = null;
    if (input.password) {
      upstreamPasswordEnc = encryptString(input.password, env.CONFIG_ENCRYPTION_KEY);
    }

    const id = generateId("node");
    const row = await createNode({
      id,
      name: input.name,
      country: input.country,
      region: input.region ?? null,
      city: input.city ?? null,
      host: input.host,
      port: input.port,
      protocols: input.protocol,
      type: input.type,
      providerId: input.providerId ?? null,
      meteringMode: input.meteringMode,
      upstreamUsername: input.username ?? null,
      upstreamPasswordEnc,
      trafficLimitBytes: input.trafficLimitBytes ?? null,
      tags: input.tags ?? [],
    });
    await app.audit(req, "node.create", "node", id, { name: input.name, host: input.host });
    return ok(reply, row, 201);
  });

  // ─── PATCH /admin/nodes/:id ─────────────────────────────────────────────
  app.patch("/admin/nodes/:id", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const input = AdminUpdateNodeSchema.parse(req.body);
    const env = loadEnv();
    const patch: any = { ...input };
    if (input.password) {
      patch.upstreamPasswordEnc = encryptString(input.password, env.CONFIG_ENCRYPTION_KEY);
      delete patch.password;
    }
    if (input.username !== undefined) {
      patch.upstreamUsername = input.username;
      delete patch.username;
    }
    if (input.protocol !== undefined) {
      patch.protocols = input.protocol;
      delete patch.protocol;
    }
    if (input.country !== undefined) {
      patch.country = input.country;
      // map to country_code in repo
    }
    const row = await updateNode(id, patch as any);
    if (!row) throw new AppError(ErrorCode.NotFound, "Node not found", 404);
    await app.audit(req, "node.update", "node", id, patch);
    return ok(reply, row);
  });

  // ─── DELETE /admin/nodes/:id ────────────────────────────────────────────
  app.delete("/admin/nodes/:id", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const node = await findNodeById(id);
    if (!node) throw new AppError(ErrorCode.NotFound, "Node not found", 404);
    await softDeleteNode(id);
    await app.audit(req, "node.delete", "node", id, null);
    return noContent(reply);
  });

  // ─── POST /admin/nodes/import (multipart or JSON) ───────────────────────
  // Body: { format: "txt"|"csv"|"json", data: string } (parsed client-side
  // already; or raw text with auto-detect).
  app.post("/admin/nodes/import", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const body = req.body as any;
    const raw: string = typeof body === "string" ? body : body?.data ?? "";
    if (!raw) return fail(reply, ErrorCode.ValidationFailed, "Empty import payload", 422);

    // Auto-detect format
    let format: "txt" | "csv" | "json";
    if (raw.trim().startsWith("[")) format = "json";
    else if (raw.includes(",") && raw.split("\n")[0].toLowerCase().includes("host")) format = "csv";
    else format = "txt";

    const parsed = parseImport(raw, format);
    // Duplicate detection against existing nodes (host:port)
    const unique: typeof parsed.valid = [];
    const duplicates: typeof parsed.invalid = [];
    for (const v of parsed.valid) {
      const existing = await findNodeByHostPort(v.host, v.port);
      if (existing) {
        duplicates.push({ line: v.line, raw: v.raw, reason: "duplicate host:port" });
      } else {
        unique.push(v);
      }
    }

    const previewId = generateId("imp");
    const redis = getRedis();
    await redis.set(
      `nodeimport:${previewId}`,
      JSON.stringify({ items: unique, format }),
      "EX",
      600
    );
    return ok(reply, {
      previewId,
      total: parsed.total,
      valid: unique.length,
      duplicates: duplicates.length,
      invalid: parsed.invalid.length,
      invalidItems: parsed.invalid.slice(0, 50),
      duplicateItems: duplicates.slice(0, 50),
    });
  });

  // ─── POST /admin/nodes/import/:previewId/confirm ────────────────────────
  app.post("/admin/nodes/import/:previewId/confirm", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const { previewId } = req.params as { previewId: string };
    const redis = getRedis();
    const raw = await redis.get(`nodeimport:${previewId}`);
    if (!raw) throw new AppError(ErrorCode.NotFound, "Preview not found or expired", 404);
    const data = JSON.parse(raw) as { items: ParsedNode[]; format: string };
    const env = loadEnv();
    let inserted = 0;
    for (const n of data.items) {
      const id = generateId("node");
      let upstreamPasswordEnc: any = null;
      if (n.upstreamPassword) {
        upstreamPasswordEnc = encryptString(n.upstreamPassword, env.CONFIG_ENCRYPTION_KEY);
      }
      await createNode({
        id,
        name: n.name || `${n.country}-${n.host}`,
        country: n.country,
        region: null,
        city: n.city ?? null,
        host: n.host,
        port: n.port,
        protocols: n.protocols || ["HTTP", "HTTPS", "SOCKS5"],
        type: n.type || "residential",
        meteringMode: n.meteringMode || "managed_gateway",
        upstreamUsername: n.upstreamUsername ?? null,
        upstreamPasswordEnc,
        trafficLimitBytes: null,
        tags: n.tags ?? [],
      });
      inserted++;
    }
    await redis.del(`nodeimport:${previewId}`);
    await app.audit(req, "node.import", "node", null, { count: inserted });
    return ok(reply, { imported: inserted });
  });

  // ─── POST /admin/providers ──────────────────────────────────────────────
  app.post("/admin/providers", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const input = req.body as any;
    const env = loadEnv();
    const id = generateId("prov");
    const credentialsEnc = encryptString(JSON.stringify(input.credentials), env.CONFIG_ENCRYPTION_KEY);
    await query(
      `INSERT INTO proxy_providers (id, name, slug, type, base_url, credentials_enc, config)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, input.name, input.slug, input.type, input.baseUrl, credentialsEnc, JSON.stringify(input.config ?? {})]
    );
    await app.audit(req, "provider.create", "provider", id, { name: input.name, slug: input.slug });
    return ok(reply, { id, name: input.name, slug: input.slug }, 201);
  });

  // ─── POST /admin/providers/:id/test ─────────────────────────────────────
  app.post("/admin/providers/:id/test", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const env = loadEnv();
    const res = await query<any>("SELECT * FROM proxy_providers WHERE id = $1", [id]);
    if (res.rows.length === 0) throw new AppError(ErrorCode.NotFound, "Provider not found", 404);
    const p = res.rows[0];
    const credentialsStr = decryptString(p.credentials_enc, env.CONFIG_ENCRYPTION_KEY);
    const credentials = JSON.parse(credentialsStr);
    try {
      const adapter = getProviderAdapter(p.slug, {
        baseUrl: p.base_url,
        credentials,
        config: p.config,
      });
      await adapter.authenticate();
      return ok(reply, { ok: true });
    } catch (err: any) {
      return ok(reply, { ok: false, reason: err.message });
    }
  });
}

// ─── Import parsing helpers ─────────────────────────────────────────────────

interface ParsedNode {
  line: number;
  raw: string;
  name?: string;
  country: string;
  city?: string;
  host: string;
  port: number;
  protocols?: NodeProtocol[];
  type?: NodeType;
  meteringMode?: MeteringMode;
  upstreamUsername?: string;
  upstreamPassword?: string;
  tags?: string[];
}

function parseImport(raw: string, format: "txt" | "csv" | "json"): {
  total: number;
  valid: ParsedNode[];
  invalid: Array<{ line: number; raw: string; reason: string }>;
} {
  const valid: ParsedNode[] = [];
  const invalid: Array<{ line: number; raw: string; reason: string }> = [];

  if (format === "json") {
    let arr: any[];
    try {
      arr = JSON.parse(raw);
    } catch {
      return { total: 0, valid: [], invalid: [{ line: 1, raw: "(file)", reason: "Invalid JSON" }] };
    }
    arr.forEach((obj, i) => {
      const item = normalize(obj, i + 1, JSON.stringify(obj));
      if (item) valid.push(item);
      else invalid.push({ line: i + 1, raw: JSON.stringify(obj), reason: "missing host/port or invalid format" });
    });
    return { total: arr.length, valid, invalid };
  }

  const lines = raw.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    let obj: any = {};
    if (format === "csv") {
      // Expected header: name,country,city,host,port,protocol,type,username,password,tags
      const parts = line.split(",").map((s) => s.trim());
      if (idx === 0 && parts[0].toLowerCase() === "name") return; // skip header
      obj = {
        name: parts[0],
        country: parts[1],
        city: parts[2],
        host: parts[3],
        port: parts[4],
        protocol: parts[5],
        type: parts[6],
        username: parts[7],
        password: parts[8],
        tags: parts[9],
      };
    } else {
      // TXT formats:
      //   host:port:username:password
      //   host:port
      //   country|host:port:username:password
      const parts = line.includes("|") ? line.split("|") : ["", line];
      const country = parts[0].trim().toUpperCase();
      const rest = parts[1] || parts[0];
      const segs = rest.split(":");
      if (segs.length < 2) {
        invalid.push({ line: lineNo, raw: line, reason: "expected host:port[:user:pass]" });
        return;
      }
      obj = {
        country: country || "US",
        host: segs[0],
        port: segs[1],
        username: segs[2] || undefined,
        password: segs[3] || undefined,
      };
    }
    const item = normalize(obj, lineNo, line);
    if (item) valid.push(item);
    else invalid.push({ line: lineNo, raw: line, reason: "missing host/port or invalid format" });
  });
  return { total: lines.length, valid, invalid };
}

function normalize(obj: any, line: number, raw: string): ParsedNode | null {
  const host = String(obj.host || "").trim();
  const port = Number(obj.port);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  const country = String(obj.country || "US").trim().toUpperCase().slice(0, 2);
  let protocols: NodeProtocol[] | undefined;
  if (obj.protocol || obj.protocols) {
    const arr = String(obj.protocol || obj.protocols).split(/[\/|,\s]+/).filter(Boolean).map((s) => s.toUpperCase());
    protocols = arr.filter((p): p is NodeProtocol => ["HTTP", "HTTPS", "SOCKS5", "SOCKS4"].includes(p));
  }
  let type: NodeType | undefined;
  if (obj.type) {
    const t = String(obj.type).toLowerCase();
    if (["residential", "isp", "datacenter", "mobile"].includes(t)) type = t as NodeType;
  }
  let meteringMode: MeteringMode | undefined;
  if (obj.meteringMode) {
    const m = String(obj.meteringMode).toLowerCase();
    if (["managed_gateway", "provider_metering", "unsupported"].includes(m)) meteringMode = m as MeteringMode;
  }
  let tags: string[] | undefined;
  if (obj.tags) tags = String(obj.tags).split(/[|,\s]+/).filter(Boolean);
  return {
    line,
    raw,
    name: obj.name,
    country,
    city: obj.city || undefined,
    host,
    port,
    protocols,
    type,
    meteringMode,
    upstreamUsername: obj.username || obj.upstreamUsername,
    upstreamPassword: obj.password || obj.upstreamPassword,
    tags,
  };
}
