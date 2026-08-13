// apps/api/src/routes/reference.ts — Public reference data (countries, products, regions, store config).
import type { FastifyInstance } from "fastify";
import { listCountryAggregates } from "@haizhu/database";
import { query } from "@haizhu/database";
import { getStoreConfig, listActiveAnnouncements } from "@haizhu/database";
import { ok } from "../lib/http.js";

export async function referenceRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /countries (Public) ────────────────────────────────────────────
  app.get("/countries", async (_req, reply) => {
    const rows = await listCountryAggregates();
    return ok(reply, {
      countries: rows.map((c) => ({
        code: c.code,
        name: c.name,
        flag: c.flag,
        onlineNodes: Number(c.online_nodes),
        totalNodes: Number(c.total_nodes),
        avgLatencyMs: Number(c.avg_latency_ms),
        types: c.types,
      })),
    });
  });

  // ─── GET /products (Public) ─────────────────────────────────────────────
  app.get("/products", async (_req, reply) => {
    const res = await query<any>("SELECT * FROM products WHERE active = TRUE ORDER BY price_cents ASC");
    return ok(reply, { products: res.rows });
  });

  // ─── GET /regions?country=US (Public) ───────────────────────────────────
  app.get("/regions", async (req, reply) => {
    const country = (req.query as any).country as string | undefined;
    if (!country) return ok(reply, { regions: [] });
    const res = await query<any>("SELECT * FROM regions WHERE country_code = $1 ORDER BY name", [country]);
    return ok(reply, { regions: res.rows });
  });

  // ─── GET /config/store (Public) ─────────────────────────────────────────
  app.get("/config/store", async (_req, reply) => {
    const cfg = await getStoreConfig();
    return ok(reply, cfg);
  });

  // ─── GET /config/announcements (Public) ─────────────────────────────────
  app.get("/config/announcements", async (_req, reply) => {
    const rows = await listActiveAnnouncements();
    return ok(reply, { announcements: rows });
  });
}
