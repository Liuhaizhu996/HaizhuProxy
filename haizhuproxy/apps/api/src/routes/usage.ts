// apps/api/src/routes/usage.ts — Traffic usage stats.
import type { FastifyInstance } from "fastify";
import { UsageRangeSchema } from "@haizhu/contracts";
import { getUsageSummary, getUsageSeries, getAggregateWallet } from "@haizhu/database";
import { ok } from "../lib/http.js";

export async function usageRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /usage ─────────────────────────────────────────────────────────
  app.get("/usage", { preHandler: app.authenticate }, async (req, reply) => {
    const range = UsageRangeSchema.parse((req.query as any).range || "7d");
    const principal = req.principal!;
    const [summary, series, wallet] = await Promise.all([
      getUsageSummary(principal.id, range),
      getUsageSeries(principal.id, range),
      getAggregateWallet(principal.id),
    ]);
    return ok(reply, {
      summary,
      series,
      wallet,
    });
  });

  // ─── GET /usage/breakdown ───────────────────────────────────────────────
  app.get("/usage/breakdown", { preHandler: app.authenticate }, async (req, reply) => {
    // Stubbed — real impl groups traffic_usage by country/protocol/endpoint
    return ok(reply, { groupBy: (req.query as any).groupBy || "country", items: [] });
  });
}
