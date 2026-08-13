// @haizhu/config — environment parsing + at-rest encryption helpers.
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ENV: z.string().default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(20),

  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  REDIS_PREFIX: z.string().default("haizhu:"),

  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be >= 32 chars"),
  JWT_ISSUER: z.string().default("haizhuproxy"),
  SESSION_COOKIE_NAME: z.string().default("hzp_session"),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(7),
  ACCESS_TOKEN_TTL_SEC: z.coerce.number().int().positive().default(900),

  API_PORT: z.coerce.number().int().positive().default(4000),
  API_BASE_URL: z.string().default("http://localhost:4000"),
  API_CORS_ORIGINS: z.string().default("http://localhost:3000"),

  GATEWAY_HTTP_PORT: z.coerce.number().int().positive().default(8080),
  GATEWAY_SOCKS5_PORT: z.coerce.number().int().positive().default(1080),
  GATEWAY_METRICS_PORT: z.coerce.number().int().positive().default(9090),
  GATEWAY_API_BASE_URL: z.string().default("http://localhost:4000"),
  GATEWAY_SHARED_SECRET: z.string().min(16, "GATEWAY_SHARED_SECRET must be >= 16 chars"),

  TELEGRAM_BOT_TOKEN: z.string().default(""),
  TELEGRAM_WEBHOOK_SECRET: z.string().default(""),
  TELEGRAM_SUPPORT_CHAT_ID: z.string().default(""),
  TELEGRAM_WEBHOOK_PUBLIC_URL: z.string().default(""),

  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(""),
  SMTP_PASSWORD: z.string().default(""),
  SMTP_FROM: z.string().default(""),

  CONFIG_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "CONFIG_ENCRYPTION_KEY must be 64 hex chars (32 bytes)"),

  RATE_LIMIT_AUTH_PER_MIN: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_API_PER_MIN: z.coerce.number().int().positive().default(600),

  REQUIRE_INVITE_CODE: z
    .union([z.string(), z.boolean()])
    .transform((v) => v === true || v === "true")
    .default(false),
  EMAIL_VERIFICATION_REQUIRED: z
    .union([z.string(), z.boolean()])
    .transform((v) => v === true || v === "true")
    .default(false),
});

export type AppEnv = z.infer<typeof EnvSchema>;

let cached: AppEnv | null = null;

export function loadEnv(input: Record<string, string | undefined> = process.env): AppEnv {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${errors}`);
  }
  cached = parsed.data;
  return cached;
}

/** Reset cache — used in tests. */
export function resetEnv(): void {
  cached = null;
}

// ─── At-rest encryption (AES-256-GCM) ──────────────────────────────────────

const ALGO = "aes-256-gcm";

function keyBytes(hex: string): Buffer {
  return Buffer.from(hex, "hex");
}

export interface EncryptedBlob {
  /** base64-encoded ciphertext */
  v: string;
  /** base64-encoded auth tag */
  t: string;
  /** base64-encoded IV */
  i: string;
}

export function encryptString(plaintext: string, keyHex: string): EncryptedBlob {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, keyBytes(keyHex), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: enc.toString("base64"),
    t: tag.toString("base64"),
    i: iv.toString("base64"),
  };
}

export function decryptString(blob: EncryptedBlob, keyHex: string): string {
  const decipher = createDecipheriv(ALGO, keyBytes(keyHex), Buffer.from(blob.i, "base64"));
  decipher.setAuthTag(Buffer.from(blob.t, "base64"));
  const dec = Buffer.concat([decipher.update(Buffer.from(blob.v, "base64")), decipher.final()]);
  return dec.toString("utf8");
}

export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** Mask a secret for logging: keep first 2 + last 2 chars. */
export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 6) return "****";
  return `${value.slice(0, 2)}••••${value.slice(-2)}`;
}
