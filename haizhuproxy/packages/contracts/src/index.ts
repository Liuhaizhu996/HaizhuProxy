// @haizhu/contracts — public entry. Re-exports enums + schemas + response types.
export * from "./enums";
export * from "./schemas";

// Import enum types for local use in the interface definitions below.
// `export *` only forwards re-exports to consumers; it does NOT bring the
// names into this module's scope.
import type {
  UserRole,
  UserStatus,
  NodeProtocol,
  NodeType,
  NodeStatus,
  MeteringMode,
  CdkProduct,
  CdkStatus,
  EndpointStatus,
  SessionType,
  ConversationStatus,
  MessageFrom,
} from "./enums";

// ─── Response envelope types ───────────────────────────────────────────────

export interface ApiSuccess<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ─── Resource types returned by API ────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  referralCode: string;
  createdAt: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: AuthUser;
  trafficBalanceBytes: number;
}

export interface TrafficWalletDto {
  remainingBytes: number;
  totalBytes: number;
  usedBytes: number;
  expiresAt: string | null;
  lastGrantType: string | null;
}

export interface CountryDto {
  code: string;
  name: string;
  flag: string;
  onlineNodes: number;
  totalNodes: number;
  avgLatencyMs: number;
  types: NodeType[];
}

export interface ProxyEndpointDto {
  id: string;
  country: string;
  countryName: string;
  region: string | null;
  city: string | null;
  host: string;
  port: number;
  protocol: NodeProtocol;
  type: NodeType;
  sessionType: SessionType;
  username: string;
  /** Plaintext password — only returned on create/regenerate. */
  password?: string;
  trafficUsedBytes: number;
  trafficLimitBytes: number;
  expiresAt: string | null;
  status: EndpointStatus;
  createdAt: string;
}

export interface CdkDto {
  id: string;
  code: string;
  product: CdkProduct;
  grantValue: number;
  grantLabel: string;
  status: CdkStatus;
  batchId: string;
  countryScope: string[];
  protocolScope: NodeProtocol[];
  proxyType: NodeType | null;
  validityDays: number;
  maxRedeem: number;
  redeemCount: number;
  expiresAt: string;
  createdAt: string;
  usedBy: string | null;
  usedAt: string | null;
}

export interface CdkRedemptionDto {
  redemptionId: string;
  trafficAdded: number;
  productType: NodeType | CdkProduct;
  countryScope: string[];
  protocolScope: NodeProtocol[];
  validityDays: number;
  maxConcurrency: number;
  newBalance: number;
  redeemedAt: string;
}

export interface ApiKeyDto {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface ApiKeyCreatedDto extends ApiKeyDto {
  /** Plaintext key — only returned on create / rotate. */
  key: string;
}

export interface ReferralDto {
  code: string;
  url: string;
  invitedCount: number;
  registeredCount: number;
  rewardTrafficBytes: number;
  rewardCreditCents: number;
}

export interface UsageSummaryDto {
  upload: number;
  download: number;
  total: number;
  connections: number;
  requests: number;
}

export interface UsagePointDto {
  ts: string;
  bytes: number;
}

export interface UsageResponseDto {
  summary: UsageSummaryDto;
  series: UsagePointDto[];
}

export interface AdminUserDto {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  plan: string;
  trafficUsedBytes: number;
  trafficLimitBytes: number;
  redeemCount: number;
  invitedById: string | null;
  createdAt: string;
  lastActiveAt: string | null;
}

export interface ProxyNodeDto {
  id: string;
  name: string;
  country: string;
  countryName: string;
  region: string | null;
  city: string | null;
  host: string;
  port: number;
  protocols: NodeProtocol[];
  type: NodeType;
  providerId: string | null;
  providerName: string | null;
  meteringMode: MeteringMode;
  status: NodeStatus;
  health: {
    latencyMs: number | null;
    lastCheckAt: string | null;
    successRate: number;
    failureCount: number;
  };
  trafficLimitBytes: number | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogDto {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  diff: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AdminDashboardDto {
  users: number;
  activeUsers: number;
  nodes: number;
  onlineNodes: number;
  totalTrafficBytes: number;
  trafficTodayBytes: number;
  cdkRedeemed: number;
  cdkRemaining: number;
  apiRequests: number;
  systemAlerts: number;
}

export interface AnnouncementDto {
  id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  active: boolean;
  startsAt: string;
  endsAt: string | null;
}

export interface ConversationDto {
  id: string;
  userId: string;
  status: ConversationStatus;
  subject: string | null;
  telegramThreadId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  from: MessageFrom;
  text: string;
  createdAt: string;
}
