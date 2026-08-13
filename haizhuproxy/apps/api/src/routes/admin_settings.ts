// apps/api/src/routes/admin_settings.ts — Admin: store / telegram / system settings + announcements.
import type { FastifyInstance } from "fastify";
import { StoreConfigSchema, TelegramConfigSchema, SystemSettingsSchema } from "@haizhu/contracts";
import {
  getStoreConfig,
  setStoreConfig,
  getTelegramConfig,
  setTelegramConfig,
  getSystemSettings,
  setSystemSettings,
  listAllAnnouncements,
  createAnnouncement,
  updateAnnouncement,
} from "@haizhu/database";
import { loadEnv, encryptString } from "@haizhu/config";
import { requireAdmin, requireAdminWrite } from "@haizhu/auth";
import { generateId } from "@haizhu/shared";
import { ok } from "../lib/http.js";

export async function adminSettingsRoutes(app: FastifyInstance): Promise<void> {
  // ─── GET /admin/settings/store ──────────────────────────────────────────
  app.get("/admin/settings/store", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (_req, reply) => {
    return ok(reply, await getStoreConfig());
  });

  // ─── PUT /admin/settings/store ──────────────────────────────────────────
  app.put("/admin/settings/store", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const input = StoreConfigSchema.parse(req.body);
    const config = {
      enabled: input.enabled,
      buttonText: input.buttonText,
      primaryUrl: input.primaryUrl,
      backupUrl: input.backupUrl ?? "",
      primaryName: input.primaryName ?? "",
      backupName: input.backupName ?? "",
    };
    await setStoreConfig(config, req.principal!.id);
    await app.audit(req, "settings.update", "system_setting", "store", config);
    return ok(reply, config);
  });

  // ─── GET /admin/settings/telegram ───────────────────────────────────────
  app.get("/admin/settings/telegram", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (_req, reply) => {
    const cfg = await getTelegramConfig();
    // Never return the encrypted blob; just metadata.
    return ok(reply, {
      enabled: cfg.enabled,
      botUsername: cfg.botUsername,
      botTokenSet: !!cfg.botTokenEnc,
      webhookSecretSet: !!cfg.webhookSecretEnc,
      supportChatId: cfg.supportChatId,
      supportGroupId: cfg.supportGroupId,
      welcomeMessage: cfg.welcomeMessage,
      offlineMessage: cfg.offlineMessage,
    });
  });

  // ─── PUT /admin/settings/telegram ───────────────────────────────────────
  app.put("/admin/settings/telegram", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const input = TelegramConfigSchema.parse(req.body);
    const env = loadEnv();
    // Encrypt new secrets if provided; otherwise keep existing (pass undefined)
    const botTokenEnc = input.botToken ? encryptString(input.botToken, env.CONFIG_ENCRYPTION_KEY) : undefined;
    const webhookSecretEnc = input.webhookSecret ? encryptString(input.webhookSecret, env.CONFIG_ENCRYPTION_KEY) : undefined;

    await setTelegramConfig({
      enabled: input.enabled,
      botUsername: input.botUsername,
      botTokenEnc,
      webhookSecretEnc,
      supportChatId: input.supportChatId,
      supportGroupId: input.supportGroupId,
      welcomeMessage: input.welcomeMessage,
      offlineMessage: input.offlineMessage,
    });
    await app.audit(req, "settings.update", "system_setting", "telegram", {
      enabled: input.enabled,
      botUsername: input.botUsername,
      botTokenRotated: !!input.botToken,
      webhookSecretRotated: !!input.webhookSecret,
    });
    return ok(reply, { updated: true });
  });

  // ─── GET /admin/settings/system ─────────────────────────────────────────
  app.get("/admin/settings/system", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (_req, reply) => {
    return ok(reply, await getSystemSettings());
  });

  // ─── PUT /admin/settings/system ─────────────────────────────────────────
  app.put("/admin/settings/system", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const input = SystemSettingsSchema.parse(req.body);
    await setSystemSettings(input, req.principal!.id);
    await app.audit(req, "settings.update", "system_setting", "system", input);
    return ok(reply, input);
  });

  // ─── GET /admin/announcements ───────────────────────────────────────────
  app.get("/admin/announcements", { preHandler: [app.authenticate, async (req, _r) => requireAdmin(req.principal)] }, async (_req, reply) => {
    return ok(reply, { items: await listAllAnnouncements(100) });
  });

  // ─── POST /admin/announcements ──────────────────────────────────────────
  app.post("/admin/announcements", { preHandler: [app.authenticate, async (req, _r) => requireAdminWrite(req.principal)] }, async (req, reply) => {
    const input = req.body as any;
    const id = generateId("ann");
    const row = await createAnnouncement({
      id,
      title: input.title,
      body: input.body,
      severity: input.severity || "info",
      active: input.active ?? true,
      startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
    });
    await app.audit(req, "settings.update", "announcement", id, { title: input.title });
    return ok(reply, row, 201);
  });
}
