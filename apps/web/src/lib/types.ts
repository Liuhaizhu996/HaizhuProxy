// Domain types shared across the HaizhuProxy frontend.

export type NodeProtocol = "HTTP" | "HTTPS" | "SOCKS5" | "SOCKS4";
export type NodeType = "residential" | "isp" | "datacenter" | "mobile";
export type NodeStatus = "online" | "offline" | "maintenance";

export interface ProxyNode {
  id: string;
  country: string; // ISO 3166-1 alpha-2
  countryName: string;
  city: string;
  type: NodeType;
  protocol: NodeProtocol;
  host: string;
  port: number;
  status: NodeStatus;
  latencyMs: number;
  uptime: number; // percentage 0-100
  load: number; // percentage 0-100
}

export interface CountryAggregate {
  code: string;
  name: string;
  flag: string; // emoji
  onlineNodes: number;
  totalNodes: number;
  avgLatency: number;
  types: NodeType[];
}

export type CdkStatus = "unused" | "used" | "expired" | "disabled";
export type CdkProduct = "traffic" | "port-days" | "isp-ip" | "bandwidth";

export interface Cdk {
  id: string;
  code: string;
  product: CdkProduct;
  /** For traffic CDKs: bytes granted. For port-days: number of ports. */
  grantValue: number;
  grantLabel: string;
  status: CdkStatus;
  batch: string;
  createdAt: string;
  expiresAt: string;
  usedBy?: string;
  usedAt?: string;
}

export interface TrafficPoint {
  t: string; // ISO time
  ingress: number; // bytes
  egress: number; // bytes
}

export interface UserNodeCredential {
  id: string;
  username: string;
  password: string;
  countryCode: string;
  countryName: string;
  protocol: NodeProtocol;
  endpoint: string;
  trafficUsed: number;
  trafficLimit: number;
  expiresAt: string;
  status: "active" | "expired" | "suspended";
}

export interface ShopLink {
  id: string;
  name: string;
  url: string;
  region: string;
  active: boolean;
  orders: number;
}

export interface BotConfig {
  enabled: boolean;
  botUsername: string;
  botToken: string;
  welcomeMessage: string;
  placeholder: string;
  position: "bottom-right" | "bottom-left";
  accentColor: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  plan: "free" | "starter" | "pro" | "enterprise";
  status: "active" | "suspended" | "banned";
  trafficUsed: number;
  trafficLimit: number;
  joinedAt: string;
  invitedBy?: string;
  redeemCount: number;
}
