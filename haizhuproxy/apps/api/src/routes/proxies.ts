// apps/api/src/routes/proxies.ts — Proxy endpoints: list, generate, revoke, regenerate credentials.
import type { FastifyInstance } from "fastify";
import { GenerateProxiesSchema } from "@haizhu/contracts";
import type { NodeProtocol, NodeType, SessionType, EndpointStatus } from "@haizhu/contracts";
import { AppError, ErrorCode, generateId, generateProxyPassword, generateProxyUsername } from "@haizhu/shared";
import { encryptString } from "@haizhu/config";
import { loadEnv } from "@haizhu/config";
import {
  createEndpoint,
  findEndpointById,
  listEndpointsByUser,
  listNodesForCountry,
  updateEndpointCredentials,
  updateEndpointStatus,
  updateEndpointUsage,
} from "@haizhu/database";
import { getAggregateWallet } from "@haizhu/database";
import { requireOwnership } from "@haizhu/auth";
import { ok, fail, noContent, paginated } from "../lib/http.js";
import { clampPagination } from "@haizhu/shared";

const GATEWAY_HOST = "gw.haizhuproxy.io";
const PROTOCOL_DEFAULT_PORT: Record<NodeProtocol, number> = {
  HTTP: 8080,
  HTTPS: 8080,
  SOCKS5: 1080,
  SOCKS4: 1080,
};

/** Map frontend "proxyType" product selector to internal NodeType. */
function proxyTypeToNodeType(proxyType: string): NodeType {
  switch (proxyType) {
    case "residential":
    case "rotating":
      return "residential";
    case "static-isp":
    case "dedicated":
      return "isp";
    case "datacenter":
      return "datacenter";
    default:
      return "residential";
  }
}

export async function proxyRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /proxies ───────────────────────────────────────────────────────
  app.get("/proxies", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const q = req.query as { status?: EndpointStatus; page?: string; pageSize?: string };
    const { page, pageSize } = clampPagination(q.page, q.pageSize);
    const result = await listEndpointsByUser(principal.id, {
      status: q.status,
      page,
      pageSize,
    });
    const env = loadEnv();
    const items = await Promise.all(
      result.items.map(async (e) => ({
        id: e.id,
        country: e.country_code,
        countryName: "", // populated by countries join in real impl
        region: e.region,
        host: e.host,
        port: e.port,
        protocol: e.protocol,
        type: e.type,
        sessionType: e.session_type,
        username: e.username,
        trafficUsedBytes: Number(e.traffic_used_bytes),
        trafficLimitBytes: Number(e.traffic_limit_bytes),
        expiresAt: e.expires_at,
        status: e.status,
        createdAt: e.created_at,
      }))
    );
    return paginated(reply, items, result.total, page, pageSize);
  });

  // ─── POST /proxies/generate ─────────────────────────────────────────────
  app.post("/proxies/generate", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const input = GenerateProxiesSchema.parse(req.body);
    const env = loadEnv();

    // Check traffic balance
    const wallet = await getAggregateWallet(principal.id);
    const requestedTotal = input.trafficBytes * input.quantity;
    if (wallet.remainingBytes < requestedTotal) {
      return fail(reply, ErrorCode.TrafficInsufficient, "Insufficient traffic balance", 402, {
        remaining: wallet.remainingBytes,
        requested: requestedTotal,
      });
    }

    // Find a healthy node for the country
    const nodes = await listNodesForCountry(input.country);
    if (nodes.length === 0) {
      return fail(reply, ErrorCode.NodeOffline, "No healthy nodes for this country", 404, {
        country: input.country,
      });
    }
    const node = nodes[0];
    const nodeType = proxyTypeToNodeType(input.proxyType);

    // Allocate endpoints on the gateway host
    const endpoints: any[] = [];
    for (let i = 0; i < input.quantity; i++) {
      const id = generateId("ep");
      const username = generateProxyUsername();
      const password = generateProxyPassword();
      const passwordEnc = encryptString(password, env.CONFIG_ENCRYPTION_KEY);
      const row = await createEndpoint({
        id,
        userId: principal.id,
        nodeId: node.id,
        country: input.country,
        region: input.region ?? node.region,
        host: GATEWAY_HOST,
        port: PROTOCOL_DEFAULT_PORT[input.protocol] + (i % 100),
        protocol: input.protocol,
        type: nodeType,
        sessionType: input.sessionType,
        username,
        passwordEnc,
        trafficLimitBytes: input.trafficBytes,
        expiresAt: input.sessionType === "static" ? new Date(Date.now() + 30 * 86400_000) : null,
      });
      endpoints.push({
        id: row.id,
        host: row.host,
        port: row.port,
        protocol: row.protocol,
        username: row.username,
        password, // plaintext returned once
        country: row.country_code,
      });
    }

    await app.audit(req, "endpoint.generate", "endpoint", null, {
      count: input.quantity,
      country: input.country,
      protocol: input.protocol,
      trafficBytes: input.trafficBytes,
    });

    return ok(reply, { endpoints }, 201);
  });

  // ─── GET /proxies/:id ───────────────────────────────────────────────────
  app.get("/proxies/:id", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const { id } = req.params as { id: string };
    const e = await findEndpointById(id);
    if (!e) return fail(reply, ErrorCode.NotFound, "Endpoint not found", 404);
    requireOwnership(principal, e.user_id);
    return ok(reply, {
      id: e.id,
      country: e.country_code,
      region: e.region,
      host: e.host,
      port: e.port,
      protocol: e.protocol,
      type: e.type,
      sessionType: e.session_type,
      username: e.username,
      trafficUsedBytes: Number(e.traffic_used_bytes),
      trafficLimitBytes: Number(e.traffic_limit_bytes),
      expiresAt: e.expires_at,
      status: e.status,
      lastActiveAt: e.last_active_at,
      createdAt: e.created_at,
    });
  });

  // ─── DELETE /proxies/:id ────────────────────────────────────────────────
  app.delete("/proxies/:id", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const { id } = req.params as { id: string };
    const e = await findEndpointById(id);
    if (!e) return fail(reply, ErrorCode.NotFound, "Endpoint not found", 404);
    requireOwnership(principal, e.user_id);
    await updateEndpointStatus(id, "revoked");
    await app.audit(req, "endpoint.revoke", "endpoint", id, null);
    return noContent(reply);
  });

  // ─── POST /proxies/:id/regenerate-credentials ───────────────────────────
  app.post("/proxies/:id/regenerate-credentials", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const env = loadEnv();
    const { id } = req.params as { id: string };
    const e = await findEndpointById(id);
    if (!e) return fail(reply, ErrorCode.NotFound, "Endpoint not found", 404);
    requireOwnership(principal, e.user_id);

    const username = generateProxyUsername();
    const password = generateProxyPassword();
    const passwordEnc = encryptString(password, env.CONFIG_ENCRYPTION_KEY);
    const updated = await updateEndpointCredentials(id, username, passwordEnc);
    await app.audit(req, "endpoint.regenerate_credentials", "endpoint", id, null);
    return ok(reply, {
      id: updated!.id,
      username: updated!.username,
      password,
    });
  });

  // ─── GET /proxies/:id/usage ─────────────────────────────────────────────
  app.get("/proxies/:id/usage", { preHandler: app.authenticate }, async (req, reply) => {
    const principal = req.principal!;
    const { id } = req.params as { id: string };
    const e = await findEndpointById(id);
    if (!e) return fail(reply, ErrorCode.NotFound, "Endpoint not found", 404);
    requireOwnership(principal, e.user_id);
    return ok(reply, {
      usedBytes: Number(e.traffic_used_bytes),
      limitBytes: Number(e.traffic_limit_bytes),
      lastActiveAt: e.last_active_at,
    });
  });
}
