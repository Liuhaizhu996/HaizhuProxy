// apps/api/src/routes/admin_cdk.ts — Admin: CDK batches + CDK listing/disabled.
import type { FastifyInstance } from "fastify";
import { AdminCreateCdkBatchSchema, AdminUpdateCdkSchema } from "@haizhu/contracts";
import type { CdkProduct } from "@haizhu/contracts";
import {
  createCdkBatch,
  bulkInsertCdks,
  listCdkBatches,
  listCdksByBatch,
  adminListCdks,
  updateCdkStatus,
} from "@haizhu/database";
import { requireAdmin, requireAdminWrite } from "@haizhu/auth";
import { AppError, ErrorCode, generateId, generateCdkCode, clampPagination } from "@haizhu/shared";
import { ok, paginated, noContent } from "../lib/http.js";

export async function adminCdkRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /admin/cdk/batches ─────────────────────────────────────────────
  app.get("/admin/cdk/batches", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (_req, reply) => {
    const rows = await listCdkBatches(100);
    return ok(reply, { items: rows });
  });

  // ─── POST /admin/cdk/batches ────────────────────────────────────────────
  app.post("/admin/cdk/batches", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const input = AdminCreateCdkBatchSchema.parse(req.body);
    const batchId = generateId("btch");
    const product = input.product as CdkProduct;

    // Determine grant value + label
    let grantValue = input.trafficBytes ?? 0;
    let grantLabel: string;
    if (product === "traffic") {
      if (!input.trafficBytes) throw new AppError(ErrorCode.ValidationFailed, "trafficBytes required for traffic product", 422);
      grantValue = input.trafficBytes;
      grantLabel = labelBytes(grantValue);
    } else if (product === "port-days") {
      grantValue = 5; // ports
      grantLabel = `${grantValue} Ports / ${input.validityDays} Days`;
    } else if (product === "isp-ip") {
      grantValue = 10;
      grantLabel = `${grantValue} Static ISP IPs`;
    } else {
      grantValue = 1;
      grantLabel = `${input.validityDays} Day Unlimited`;
    }

    const expiresAt = new Date(Date.now() + input.validityDays * 86400_000);

    const batch = await createCdkBatch({
      id: batchId,
      productId: null,
      product,
      trafficBytes: input.trafficBytes ?? null,
      countryScope: input.countryScope ?? [],
      proxyType: input.proxyType ?? null,
      protocolScope: input.protocolScope ?? [],
      validityDays: input.validityDays,
      maxRedeem: input.maxRedeem,
      count: input.count,
      note: input.note ?? null,
      createdBy: req.principal!.id,
    });

    // Generate CDK codes
    const codes: string[] = [];
    const rows: Array<any> = [];
    const usedCodes = new Set<string>();
    for (let i = 0; i < input.count; i++) {
      let code = generateCdkCode("HZP");
      while (usedCodes.has(code)) code = generateCdkCode("HZP");
      usedCodes.add(code);
      codes.push(code);
      rows.push({
        id: generateId("cdk"),
        code,
        batchId,
        product,
        grantValue,
        grantLabel,
        countryScope: input.countryScope ?? [],
        protocolScope: input.protocolScope ?? [],
        proxyType: input.proxyType ?? null,
        validityDays: input.validityDays,
        maxRedeem: input.maxRedeem,
        expiresAt,
      });
    }
    // Bulk insert in chunks of 500
    const CHUNK = 500;
    for (let i = 0; i < rows.length; i += CHUNK) {
      await bulkInsertCdks(rows.slice(i, i + CHUNK));
    }

    await app.audit(req, "cdk.generate", "cdk_batch", batchId, {
      count: input.count,
      product,
      trafficBytes: input.trafficBytes ?? null,
      validityDays: input.validityDays,
    });

    return ok(reply, { batchId, codes, count: codes.length }, 201);
  });

  // ─── GET /admin/cdk ─────────────────────────────────────────────────────
  app.get("/admin/cdk", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const q = req.query as any;
    const { page, pageSize } = clampPagination(q.page, q.pageSize);
    const result = await adminListCdks({
      batchId: q.batch,
      status: q.status,
      page,
      pageSize,
    });
    return paginated(reply, result.items, result.total, page, pageSize);
  });

  // ─── PATCH /admin/cdk/:id ───────────────────────────────────────────────
  app.patch("/admin/cdk/:id", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const input = AdminUpdateCdkSchema.parse(req.body);
    if (input.status === "unused") {
      // Re-enable
      await updateCdkStatus(id, "unused");
      await app.audit(req, "cdk.enable", "cdk", id, null);
    } else if (input.status === "disabled") {
      await updateCdkStatus(id, "disabled");
      await app.audit(req, "cdk.disable", "cdk", id, null);
    }
    return ok(reply, { id, status: input.status });
  });

  // ─── GET /admin/cdk/export?batch= ───────────────────────────────────────
  app.get("/admin/cdk/export", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (req, reply) => {
    const batchId = (req.query as any).batch as string | undefined;
    const rows = batchId ? await listCdksByBatch(batchId, 10000) : [];
    const csv = ["code,product,grant_label,status,expires_at,created_at"]
      .concat(rows.map((r) => `${r.code},${r.product},${r.grant_label},${r.status},${r.expires_at},${r.created_at}`))
      .join("\n");
    reply.header("content-type", "text/csv");
    reply.header("content-disposition", `attachment; filename="cdk-${batchId || "all"}.csv"`);
    return reply.send(csv);
  });
}

function labelBytes(bytes: number): string {
  const gib = 1024 ** 3;
  const mib = 1024 ** 2;
  if (bytes >= gib) return `${Math.round((bytes / gib) * 100) / 100} GB`;
  if (bytes >= mib) return `${Math.round((bytes / mib) * 100) / 100} MB`;
  return `${bytes} B`;
}
