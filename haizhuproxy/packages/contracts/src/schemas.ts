// @haizhu/contracts/schemas — Zod validation schemas for every API request body.
import { z } from "zod";

const email = z.string().email().max(254).toLowerCase().trim();
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .regex(/[A-Z]/, "Must contain an uppercase letter")
  .regex(/[a-z]/, "Must contain a lowercase letter")
  .regex(/[0-9]/, "Must contain a digit");

const isoTimestamp = z.string().datetime({ offset: true });
const positiveInt = z.number().int().positive();
const nonNegInt = z.number().int().nonnegative();
const isoCountryCode = z.string().regex(/^[A-Z]{2}$/);

// ─── Auth ───────────────────────────────────────────────────────────────────

export const RegisterSchema = z
  .object({
    email,
    password,
    confirmPassword: password,
    invitationCode: z.string().trim().max(64).optional(),
    recaptchaToken: z.string().max(2048).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
  recaptchaToken: z.string().max(2048).optional(),
  rememberMe: z.boolean().optional(),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RefreshSchema = z.object({
  refreshToken: z.string().min(1).max(512).optional(),
});
export type RefreshInput = z.infer<typeof RefreshSchema>;

export const ForgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z
  .object({
    token: z.string().min(1).max(256),
    password,
    confirmPassword: password,
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: password,
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    path: ["newPassword"],
    message: "New password must differ from current",
  });
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const UpdateProfileSchema = z.object({
  displayName: z.string().min(1).max(80).trim().optional(),
  avatarUrl: z.string().url().max(512).optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

// ─── CDK ────────────────────────────────────────────────────────────────────

export const RedeemCdkSchema = z.object({
  code: z
    .string()
    .trim()
    .min(8)
    .max(64)
    .transform((s) => s.toUpperCase()),
});
export type RedeemCdkInput = z.infer<typeof RedeemCdkSchema>;

// ─── Proxies ────────────────────────────────────────────────────────────────

export const GenerateProxiesSchema = z
  .object({
    country: isoCountryCode,
    region: z.string().trim().max(80).optional(),
    proxyType: z.enum(["residential", "static-isp", "datacenter", "rotating", "dedicated"]),
    protocol: z.enum(["HTTP", "HTTPS", "SOCKS5", "SOCKS4"]),
    sessionType: z.enum(["rotating", "sticky", "static"]),
    quantity: z.number().int().min(1).max(100),
    trafficBytes: positiveInt.max(1024 ** 4),
  })
  .refine(
    (d) => !(d.sessionType === "static" && d.proxyType === "rotating"),
    { path: ["sessionType"], message: "Rotating proxy cannot use static session" }
  );
export type GenerateProxiesInput = z.infer<typeof GenerateProxiesSchema>;

// ─── Usage ──────────────────────────────────────────────────────────────────

export const UsageRangeSchema = z.enum(["today", "7d", "30d", "total"]);
export type UsageRange = z.infer<typeof UsageRangeSchema>;

// ─── API Keys ───────────────────────────────────────────────────────────────

export const CreateApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z
    .array(
      z.enum([
        "read:profile",
        "read:proxies",
        "read:usage",
        "generate:proxies",
        "revoke:proxies",
        "manage:api_keys",
        "redeem:cdk",
      ])
    )
    .min(1)
    .max(10),
});
export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>;

// ─── Admin — Users ──────────────────────────────────────────────────────────

export const AdminUpdateUserSchema = z
  .object({
    role: z
      .enum(["SUPER_ADMIN", "ADMIN", "SUPPORT", "USER", "FINANCE", "NODE_MANAGER", "READ_ONLY"])
      .optional(),
    status: z.enum(["active", "suspended", "banned"]).optional(),
    displayName: z.string().trim().max(80).optional(),
  })
  .strict();
export type AdminUpdateUserInput = z.infer<typeof AdminUpdateUserSchema>;

export const AdminAdjustTrafficSchema = z.object({
  deltaBytes: z.number().int().refine((v) => v !== 0, "deltaBytes must be non-zero"),
  reason: z.string().trim().min(1).max(280),
});
export type AdminAdjustTrafficInput = z.infer<typeof AdminAdjustTrafficSchema>;

// ─── Admin — Nodes ──────────────────────────────────────────────────────────

export const AdminCreateNodeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  country: isoCountryCode,
  region: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  host: z.string().trim().min(1).max(255),
  port: z.number().int().min(1).max(65535),
  protocol: z.array(z.enum(["HTTP", "HTTPS", "SOCKS5", "SOCKS4"])).min(1),
  username: z.string().trim().max(120).optional(),
  password: z.string().max(256).optional(),
  providerId: z.string().max(120).optional(),
  type: z.enum(["residential", "isp", "datacenter", "mobile"]),
  meteringMode: z.enum(["managed_gateway", "provider_metering", "unsupported"]),
  trafficLimitBytes: nonNegInt.optional(),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
});
export type AdminCreateNodeInput = z.infer<typeof AdminCreateNodeSchema>;

export const AdminUpdateNodeSchema = AdminCreateNodeSchema.partial().strict();
export type AdminUpdateNodeInput = z.infer<typeof AdminUpdateNodeSchema>;

export const AdminImportNodesConfirmSchema = z.object({
  previewId: z.string().min(1).max(120),
});
export type AdminImportNodesConfirmInput = z.infer<typeof AdminImportNodesConfirmSchema>;

// ─── Admin — CDK Batches ────────────────────────────────────────────────────

export const AdminCreateCdkBatchSchema = z.object({
  count: z.number().int().min(1).max(10000),
  product: z.enum(["traffic", "port-days", "isp-ip", "bandwidth"]),
  trafficBytes: nonNegInt.optional(),
  countryScope: z.array(isoCountryCode).max(50).optional(),
  proxyType: z.enum(["residential", "static-isp", "datacenter", "rotating", "dedicated"]).optional(),
  protocolScope: z.array(z.enum(["HTTP", "HTTPS", "SOCKS5", "SOCKS4"])).optional(),
  validityDays: z.number().int().min(1).max(730),
  maxRedeem: z.number().int().min(1).max(1000).default(1),
  note: z.string().trim().max(280).optional(),
});
export type AdminCreateCdkBatchInput = z.infer<typeof AdminCreateCdkBatchSchema>;

export const AdminUpdateCdkSchema = z.object({
  status: z.enum(["unused", "disabled"]).optional(),
});
export type AdminUpdateCdkInput = z.infer<typeof AdminUpdateCdkSchema>;

// ─── Admin — Providers ──────────────────────────────────────────────────────

export const AdminCreateProviderSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/).min(1).max(80),
  type: z.enum(["residential", "isp", "datacenter", "mobile", "mixed"]),
  baseUrl: z.string().url().max(512),
  credentials: z.record(z.string(), z.unknown()),
  config: z.record(z.string(), z.unknown()).optional(),
});
export type AdminCreateProviderInput = z.infer<typeof AdminCreateProviderSchema>;

// ─── Admin — Settings ───────────────────────────────────────────────────────

export const StoreConfigSchema = z.object({
  enabled: z.boolean(),
  buttonText: z.string().trim().min(1).max(40),
  primaryUrl: z.string().url().max(512),
  backupUrl: z.string().url().max(512).optional().or(z.literal("")),
  primaryName: z.string().trim().max(80).optional(),
  backupName: z.string().trim().max(80).optional(),
});
export type StoreConfigInput = z.infer<typeof StoreConfigSchema>;

export const TelegramConfigSchema = z.object({
  enabled: z.boolean(),
  botUsername: z.string().trim().max(80).optional(),
  botToken: z.string().max(256).optional(), // empty = keep existing
  webhookSecret: z.string().max(256).optional(), // empty = keep existing
  supportChatId: z.string().trim().max(40).optional(),
  supportGroupId: z.string().trim().max(40).optional(),
  welcomeMessage: z.string().trim().max(800).optional(),
  offlineMessage: z.string().trim().max(800).optional(),
});
export type TelegramConfigInput = z.infer<typeof TelegramConfigSchema>;

export const SystemSettingsSchema = z.object({
  requireInviteCode: z.boolean(),
  emailVerificationRequired: z.boolean(),
  referralRewardTrafficBytes: nonNegInt,
  referralRewardCreditCents: nonNegInt,
  maxInvitationsPerUser: z.number().int().min(0).max(100000),
  referralEnabled: z.boolean(),
});
export type SystemSettingsInput = z.infer<typeof SystemSettingsSchema>;

// ─── Telegram Support ───────────────────────────────────────────────────────

export const CreateConversationSchema = z.object({
  subject: z.string().trim().max(200).optional(),
});
export type CreateConversationInput = z.infer<typeof CreateConversationSchema>;

export const SendMessageSchema = z.object({
  text: z.string().trim().min(1).max(4096),
});
export type SendMessageInput = z.infer<typeof SendMessageSchema>;

// ─── Common ─────────────────────────────────────────────────────────────────

export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const AuditQuerySchema = PaginationSchema.extend({
  actor: z.string().max(120).optional(),
  action: z.string().max(80).optional(),
  from: isoTimestamp.optional(),
  to: isoTimestamp.optional(),
});

export const iso = isoTimestamp;
