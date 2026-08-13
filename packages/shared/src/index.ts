// @haizhu/shared — cross-cutting utilities shared across api/worker/gateway-node.
import { randomBytes, randomInt } from "node:crypto";

const KIB = 1024;
const MIB = KIB * 1024;
const GIB = MIB * 1024;
const TIB = GIB * 1024;

/** Format bytes to a human-readable string (binary units). */
export function formatBytes(bytes: number, fractionDigits = 2): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < KIB) return `${bytes} B`;
  if (bytes < MIB) return `${(bytes / KIB).toFixed(fractionDigits)} KiB`;
  if (bytes < GIB) return `${(bytes / MIB).toFixed(fractionDigits)} MiB`;
  if (bytes < TIB) return `${(bytes / GIB).toFixed(fractionDigits)} GiB`;
  return `${(bytes / TIB).toFixed(fractionDigits)} TiB`;
}

/** Format numbers with thousands separators. */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

const ID_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const ID_ALPHABET_LEN = ID_ALPHABET.length;

/** Generate a random ID with the given prefix and length (e.g. `usr_abc12345`). */
export function generateId(prefix: string, len = 16): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += ID_ALPHABET[bytes[i] % ID_ALPHABET_LEN];
  }
  return `${prefix}_${out}`;
}

/** Generate a CDK-style code: HZP-XXXX-XXXX-XXXX (alphanumeric, ambiguous chars removed). */
const CDK_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CDK_GROUP_LEN = 4;

export function generateCdkCode(prefix = "HZP"): string {
  const groups: string[] = [];
  for (let g = 0; g < 3; g++) {
    let group = "";
    for (let i = 0; i < CDK_GROUP_LEN; i++) {
      group += CDK_ALPHABET[randomInt(0, CDK_ALPHABET.length)];
    }
    groups.push(group);
  }
  return `${prefix}-${groups.join("-")}`;
}

/** Generate a random alphanumeric secret of given byte length (default 32). */
export function generateSecret(byteLen = 32): string {
  return randomBytes(byteLen).toString("hex");
}

/** Generate an API key with the given prefix. Returns full plaintext key. */
export function generateApiKey(prefix = "hpk"): string {
  return `${prefix}_${randomBytes(24).toString("hex")}`;
}

/** Generate a strong proxy credential password. */
export function generateProxyPassword(byteLen = 10): string {
  return randomBytes(byteLen).toString("base64url").slice(0, 16);
}

/** Generate a username suitable for proxy auth (alphanumeric, lowercase). */
export function generateProxyUsername(prefix = "hzp"): string {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

/** Sleep helper. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Pagination helper — clamps page/pageSize and computes offset. */
export function clampPagination(page: unknown, pageSize: unknown): {
  page: number;
  pageSize: number;
  offset: number;
} {
  const p = Math.max(1, Math.floor(Number(page) || 1));
  const ps = Math.min(100, Math.max(1, Math.floor(Number(pageSize) || 20)));
  return { page: p, pageSize: ps, offset: (p - 1) * ps };
}

/** Type-safe Object.keys. */
export function keys<T extends object>(obj: T): (keyof T)[] {
  return Object.keys(obj) as (keyof T)[];
}

/** Pick selected keys off an object (does not mutate). */
export function pick<T extends object, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of keys) {
    if (k in obj) out[k] = obj[k];
  }
  return out;
}

/** RFC3339 timestamp (UTC). */
export function nowIso(): string {
  return new Date().toISOString();
}

/** Add days to a date and return ISO string. */
export function addDays(days: number, from: Date = new Date()): string {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

/** RFC 7807-style error code factory (avoids magic strings). */
export const ErrorCode = {
  InvalidCredentials: "INVALID_CREDENTIALS",
  AccountLocked: "ACCOUNT_LOCKED",
  AccountDisabled: "ACCOUNT_DISABLED",
  InvalidCdk: "INVALID_CDK",
  CdkRedeemed: "CDK_REDEEMED",
  CdkExpired: "CDK_EXPIRED",
  CdkDisabled: "CDK_DISABLED",
  TrafficInsufficient: "TRAFFIC_INSUFFICIENT",
  NodeOffline: "NODE_OFFLINE",
  RateLimited: "RATE_LIMITED",
  ForbiddenRole: "FORBIDDEN_ROLE",
  IdorForbidden: "IDOR_FORBIDDEN",
  ValidationFailed: "VALIDATION_FAILED",
  NotFound: "NOT_FOUND",
  Conflict: "CONFLICT",
  Unauthorized: "UNAUTHORIZED",
  Internal: "INTERNAL_ERROR",
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly httpStatus: number;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message: string, httpStatus: number, details?: Record<string, unknown>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}
