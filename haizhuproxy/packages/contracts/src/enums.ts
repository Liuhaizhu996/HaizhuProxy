// @haizhu/contracts/enums — string-enum contracts shared across web/api.

export const UserRole = {
  SuperAdmin: "SUPER_ADMIN",
  Admin: "ADMIN",
  Support: "SUPPORT",
  User: "USER",
  Finance: "FINANCE",
  NodeManager: "NODE_MANAGER",
  ReadOnly: "READ_ONLY",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const UserStatus = {
  Active: "active",
  Suspended: "suspended",
  Banned: "banned",
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const NodeProtocol = {
  HTTP: "HTTP",
  HTTPS: "HTTPS",
  SOCKS5: "SOCKS5",
  SOCKS4: "SOCKS4",
} as const;
export type NodeProtocol = (typeof NodeProtocol)[keyof typeof NodeProtocol];

export const NodeType = {
  Residential: "residential",
  Isp: "isp",
  Datacenter: "datacenter",
  Mobile: "mobile",
} as const;
export type NodeType = (typeof NodeType)[keyof typeof NodeType];

export const NodeStatus = {
  Healthy: "healthy",
  Degraded: "degraded",
  Offline: "offline",
  Disabled: "disabled",
} as const;
export type NodeStatus = (typeof NodeStatus)[keyof typeof NodeStatus];

export const MeteringMode = {
  ManagedGateway: "managed_gateway",
  ProviderMetering: "provider_metering",
  Unsupported: "unsupported",
} as const;
export type MeteringMode = (typeof MeteringMode)[keyof typeof MeteringMode];

export const CdkProduct = {
  Traffic: "traffic",
  PortDays: "port-days",
  IspIp: "isp-ip",
  Bandwidth: "bandwidth",
} as const;
export type CdkProduct = (typeof CdkProduct)[keyof typeof CdkProduct];

export const CdkStatus = {
  Unused: "unused",
  Redeemed: "redeemed",
  Expired: "expired",
  Disabled: "disabled",
} as const;
export type CdkStatus = (typeof CdkStatus)[keyof typeof CdkStatus];

export const EndpointStatus = {
  Active: "active",
  Expired: "expired",
  Suspended: "suspended",
  Revoked: "revoked",
} as const;
export type EndpointStatus = (typeof EndpointStatus)[keyof typeof EndpointStatus];

export const SessionType = {
  Rotating: "rotating",
  Sticky: "sticky",
  Static: "static",
} as const;
export type SessionType = (typeof SessionType)[keyof typeof SessionType];

export const LedgerReason = {
  Cdk: "cdk",
  Referral: "referral",
  AdminAdjust: "admin_adjust",
  ProxyUsage: "proxy_usage",
  Refund: "refund",
  Expiry: "expiry",
} as const;
export type LedgerReason = (typeof LedgerReason)[keyof typeof LedgerReason];

export const AuditAction = {
  UserCreate: "user.create",
  UserUpdate: "user.update",
  UserDisable: "user.disable",
  UserBan: "user.ban",
  UserResetPassword: "user.reset_password",
  UserRoleChange: "user.role_change",
  TrafficAdjust: "traffic.adjust",
  CdkGenerate: "cdk.generate",
  CdkRedeem: "cdk.redeem",
  CdkDisable: "cdk.disable",
  CdkEnable: "cdk.enable",
  NodeCreate: "node.create",
  NodeUpdate: "node.update",
  NodeDelete: "node.delete",
  NodeImport: "node.import",
  ApiKeyCreate: "api_key.create",
  ApiKeyRotate: "api_key.rotate",
  ApiKeyRevoke: "api_key.revoke",
  ApiKeyDisable: "api_key.disable",
  EndpointGenerate: "endpoint.generate",
  EndpointRevoke: "endpoint.revoke",
  EndpointRegenerateCredentials: "endpoint.regenerate_credentials",
  SettingsUpdate: "settings.update",
  ProviderCreate: "provider.create",
  ProviderDelete: "provider.delete",
  ProviderSync: "provider.sync",
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export const ApiKeyScope = {
  ReadProfile: "read:profile",
  ReadProxies: "read:proxies",
  ReadUsage: "read:usage",
  GenerateProxies: "generate:proxies",
  RevokeProxies: "revoke:proxies",
  ManageApiKeys: "manage:api_keys",
  RedeemCdk: "redeem:cdk",
} as const;
export type ApiKeyScope = (typeof ApiKeyScope)[keyof typeof ApiKeyScope];

export const ConversationStatus = {
  Open: "open",
  Closed: "closed",
  WaitingAgent: "waiting_agent",
} as const;
export type ConversationStatus = (typeof ConversationStatus)[keyof typeof ConversationStatus];

export const MessageFrom = {
  User: "user",
  Bot: "bot",
  Agent: "agent",
} as const;
export type MessageFrom = (typeof MessageFrom)[keyof typeof MessageFrom];

/** Roles that may access the admin namespace. */
export const ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  UserRole.SuperAdmin,
  UserRole.Admin,
  UserRole.Support,
  UserRole.Finance,
  UserRole.NodeManager,
  UserRole.ReadOnly,
]);

/** Roles that may perform destructive admin mutations. */
export const ADMIN_WRITE_ROLES: ReadonlySet<UserRole> = new Set([
  UserRole.SuperAdmin,
  UserRole.Admin,
]);
