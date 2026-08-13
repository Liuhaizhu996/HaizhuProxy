// settings.ts — System settings + announcements + telegram/store config.
import { query } from "../client.js";
import { encryptString, decryptString, type EncryptedBlob } from "@haizhu/config";

// ─── System settings (key-value JSONB) ─────────────────────────────────────

export async function getSetting<T = unknown>(key: string, fallback: T): Promise<T> {
  const res = await query<any>("SELECT value FROM system_settings WHERE key = $1", [key]);
  return res.rows[0] ? (res.rows[0].value as T) : fallback;
}

export async function setSetting(key: string, value: unknown, updatedBy: string | null): Promise<void> {
  await query(
    `INSERT INTO system_settings (key, value, updated_by)
     VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
    [key, JSON.stringify(value), updatedBy]
  );
}

export interface SystemSettings {
  requireInviteCode: boolean;
  emailVerificationRequired: boolean;
  referralRewardTrafficBytes: number;
  referralRewardCreditCents: number;
  maxInvitationsPerUser: number;
  referralEnabled: boolean;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  requireInviteCode: false,
  emailVerificationRequired: false,
  referralRewardTrafficBytes: 1 * 1024 ** 3, // 1 GiB per qualified referral
  referralRewardCreditCents: 0,
  maxInvitationsPerUser: 1000,
  referralEnabled: true,
};

export async function getSystemSettings(): Promise<SystemSettings> {
  return getSetting<SystemSettings>("system", DEFAULT_SYSTEM_SETTINGS);
}

export async function setSystemSettings(value: SystemSettings, updatedBy: string | null): Promise<void> {
  await setSetting("system", value, updatedBy);
}

// ─── Store config (public) ──────────────────────────────────────────────────

export interface StoreConfig {
  enabled: boolean;
  buttonText: string;
  primaryUrl: string;
  backupUrl: string;
  primaryName: string;
  backupName: string;
}

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  enabled: false,
  buttonText: "Buy CDK",
  primaryUrl: "",
  backupUrl: "",
  primaryName: "",
  backupName: "",
};

export async function getStoreConfig(): Promise<StoreConfig> {
  return getSetting<StoreConfig>("store", DEFAULT_STORE_CONFIG);
}

export async function setStoreConfig(value: StoreConfig, updatedBy: string | null): Promise<void> {
  await setSetting("store", value, updatedBy);
}

// ─── Telegram config (encrypted at rest) ────────────────────────────────────

export interface TelegramConfig {
  enabled: boolean;
  botUsername: string;
  botTokenEnc: EncryptedBlob | null;
  webhookSecretEnc: EncryptedBlob | null;
  supportChatId: string;
  supportGroupId: string;
  welcomeMessage: string;
  offlineMessage: string;
}

export const DEFAULT_TELEGRAM_CONFIG: TelegramConfig = {
  enabled: false,
  botUsername: "",
  botTokenEnc: null,
  webhookSecretEnc: null,
  supportChatId: "",
  supportGroupId: "",
  welcomeMessage: "Hi! I'm the HaizhuProxy assistant. How can I help you today?",
  offlineMessage: "Our agents are offline. Please leave a message and we'll reply as soon as possible.",
};

export async function getTelegramConfig(): Promise<TelegramConfig> {
  const res = await query<any>("SELECT * FROM telegram_config WHERE id = 1");
  if (res.rows.length === 0) return DEFAULT_TELEGRAM_CONFIG;
  const r = res.rows[0];
  return {
    enabled: r.enabled,
    botUsername: r.bot_username || "",
    botTokenEnc: r.bot_token_enc,
    webhookSecretEnc: r.webhook_secret_enc,
    supportChatId: r.support_chat_id || "",
    supportGroupId: r.support_group_id || "",
    welcomeMessage: r.welcome_message || DEFAULT_TELEGRAM_CONFIG.welcomeMessage,
    offlineMessage: r.offline_message || DEFAULT_TELEGRAM_CONFIG.offlineMessage,
  };
}

export async function setTelegramConfig(input: {
  enabled: boolean;
  botUsername?: string;
  botTokenEnc?: EncryptedBlob | null; // null = keep existing
  webhookSecretEnc?: EncryptedBlob | null;
  supportChatId?: string;
  supportGroupId?: string;
  welcomeMessage?: string;
  offlineMessage?: string;
}): Promise<void> {
  await query(
    `UPDATE telegram_config SET
       enabled = $2,
       bot_username = COALESCE($3, bot_username),
       bot_token_enc = COALESCE($4, bot_token_enc),
       webhook_secret_enc = COALESCE($5, webhook_secret_enc),
       support_chat_id = COALESCE($6, support_chat_id),
       support_group_id = COALESCE($7, support_group_id),
       welcome_message = COALESCE($8, welcome_message),
       offline_message = COALESCE($9, offline_message),
       updated_at = NOW()
     WHERE id = 1`,
    [
      1,
      input.enabled,
      input.botUsername ?? null,
      input.botTokenEnc ?? null,
      input.webhookSecretEnc ?? null,
      input.supportChatId ?? null,
      input.supportGroupId ?? null,
      input.welcomeMessage ?? null,
      input.offlineMessage ?? null,
    ]
  );
}

export async function getDecryptedBotToken(encryptionKey: string): Promise<string | null> {
  const cfg = await getTelegramConfig();
  if (!cfg.botTokenEnc) return null;
  try {
    return decryptString(cfg.botTokenEnc, encryptionKey);
  } catch {
    return null;
  }
}

export async function getDecryptedWebhookSecret(encryptionKey: string): Promise<string | null> {
  const cfg = await getTelegramConfig();
  if (!cfg.webhookSecretEnc) return null;
  try {
    return decryptString(cfg.webhookSecretEnc, encryptionKey);
  } catch {
    return null;
  }
}

export function encryptTelegramToken(plaintext: string, encryptionKey: string): EncryptedBlob {
  return encryptString(plaintext, encryptionKey);
}

// ─── Announcements ─────────────────────────────────────────────────────────

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  active: boolean;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
}

export async function listActiveAnnouncements(): Promise<AnnouncementRow[]> {
  const res = await query<any>(
    `SELECT * FROM announcements
      WHERE active = TRUE
        AND starts_at <= NOW()
        AND (ends_at IS NULL OR ends_at > NOW())
      ORDER BY created_at DESC`
  );
  return res.rows;
}

export async function listAllAnnouncements(limit = 50): Promise<AnnouncementRow[]> {
  const res = await query<any>("SELECT * FROM announcements ORDER BY created_at DESC LIMIT $1", [limit]);
  return res.rows;
}

export async function createAnnouncement(input: {
  id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  active: boolean;
  startsAt?: Date;
  endsAt?: Date | null;
}): Promise<AnnouncementRow> {
  const res = await query<any>(
    `INSERT INTO announcements (id, title, body, severity, active, starts_at, ends_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [input.id, input.title, input.body, input.severity, input.active, input.startsAt ?? new Date(), input.endsAt ?? null]
  );
  return res.rows[0];
}

export async function updateAnnouncement(id: string, patch: Partial<Pick<AnnouncementRow, "title" | "body" | "severity" | "active" | "ends_at">>): Promise<void> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let i = 1;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    fields.push(`${k} = $${i++}`);
    values.push(v);
  }
  if (fields.length === 0) return;
  values.push(id);
  await query(`UPDATE announcements SET ${fields.join(", ")} WHERE id = $${i}`, values);
}
