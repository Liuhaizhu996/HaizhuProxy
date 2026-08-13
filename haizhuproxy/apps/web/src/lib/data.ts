import type {
  AdminUser,
  BotConfig,
  Cdk,
  CountryAggregate,
  ProxyNode,
  ShopLink,
  TrafficPoint,
  UserNodeCredential,
} from "./types";

export const NODES: ProxyNode[] = [
  { id: "n1", country: "US", countryName: "United States", city: "Ashburn", type: "residential", protocol: "SOCKS5", host: "us-res.ash01.haizhu.net", port: 10000, status: "online", latencyMs: 42, uptime: 99.95, load: 38 },
  { id: "n2", country: "US", countryName: "United States", city: "Los Angeles", type: "residential", protocol: "HTTP", host: "us-res.lax02.haizhu.net", port: 10001, status: "online", latencyMs: 58, uptime: 99.9, load: 61 },
  { id: "n3", country: "US", countryName: "United States", city: "New York", type: "isp", protocol: "SOCKS5", host: "us-isp.nyc01.haizhu.net", port: 10002, status: "online", latencyMs: 35, uptime: 99.99, load: 22 },
  { id: "n4", country: "GB", countryName: "United Kingdom", city: "London", type: "residential", protocol: "HTTP", host: "gb-res.lon01.haizhu.net", port: 10003, status: "online", latencyMs: 71, uptime: 99.92, load: 44 },
  { id: "n5", country: "DE", countryName: "Germany", city: "Frankfurt", type: "datacenter", protocol: "SOCKS5", host: "de-dc.fra01.haizhu.net", port: 10004, status: "online", latencyMs: 29, uptime: 99.98, load: 15 },
  { id: "n6", country: "JP", countryName: "Japan", city: "Tokyo", type: "residential", protocol: "HTTP", host: "jp-res.tyo01.haizhu.net", port: 10005, status: "online", latencyMs: 88, uptime: 99.9, load: 52 },
  { id: "n7", country: "JP", countryName: "Japan", city: "Osaka", type: "isp", protocol: "SOCKS5", host: "jp-isp.osa01.haizhu.net", port: 10006, status: "maintenance", latencyMs: 0, uptime: 99.5, load: 0 },
  { id: "n8", country: "SG", countryName: "Singapore", city: "Singapore", type: "datacenter", protocol: "HTTP", host: "sg-dc.sin01.haizhu.net", port: 10007, status: "online", latencyMs: 64, uptime: 99.96, load: 33 },
  { id: "n9", country: "HK", countryName: "Hong Kong", city: "Hong Kong", type: "residential", protocol: "SOCKS5", host: "hk-res.hkg01.haizhu.net", port: 10008, status: "online", latencyMs: 39, uptime: 99.93, load: 47 },
  { id: "n10", country: "KR", countryName: "South Korea", city: "Seoul", type: "isp", protocol: "HTTP", host: "kr-isp.sel01.haizhu.net", port: 10009, status: "online", latencyMs: 53, uptime: 99.91, load: 28 },
  { id: "n11", country: "FR", countryName: "France", city: "Paris", type: "residential", protocol: "SOCKS5", host: "fr-res.par01.haizhu.net", port: 10010, status: "offline", latencyMs: 0, uptime: 99.4, load: 0 },
  { id: "n12", country: "CA", countryName: "Canada", city: "Toronto", type: "datacenter", protocol: "HTTP", host: "ca-dc.tor01.haizhu.net", port: 10011, status: "online", latencyMs: 47, uptime: 99.97, load: 19 },
  { id: "n13", country: "AU", countryName: "Australia", city: "Sydney", type: "residential", protocol: "SOCKS5", host: "au-res.syd01.haizhu.net", port: 10012, status: "online", latencyMs: 96, uptime: 99.88, load: 41 },
  { id: "n14", country: "BR", countryName: "Brazil", city: "São Paulo", type: "mobile", protocol: "HTTP", host: "br-mob.sao01.haizhu.net", port: 10013, status: "online", latencyMs: 112, uptime: 99.7, load: 57 },
  { id: "n15", country: "IN", countryName: "India", city: "Mumbai", type: "residential", protocol: "SOCKS5", host: "in-res.bom01.haizhu.net", port: 10014, status: "online", latencyMs: 78, uptime: 99.85, load: 36 },
  { id: "n16", country: "NL", countryName: "Netherlands", city: "Amsterdam", type: "datacenter", protocol: "HTTP", host: "nl-dc.ams01.haizhu.net", port: 10015, status: "online", latencyMs: 31, uptime: 99.99, load: 24 },
];

export const COUNTRIES: CountryAggregate[] = [
  { code: "US", name: "United States", flag: "🇺🇸", onlineNodes: 1284, totalNodes: 1310, avgLatency: 42, types: ["residential", "isp", "datacenter"] },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", onlineNodes: 642, totalNodes: 660, avgLatency: 65, types: ["residential", "isp"] },
  { code: "DE", name: "Germany", flag: "🇩🇪", onlineNodes: 921, totalNodes: 950, avgLatency: 38, types: ["residential", "datacenter"] },
  { code: "JP", name: "Japan", flag: "🇯🇵", onlineNodes: 534, totalNodes: 560, avgLatency: 80, types: ["residential", "isp"] },
  { code: "SG", name: "Singapore", flag: "🇸🇬", onlineNodes: 410, totalNodes: 420, avgLatency: 60, types: ["datacenter", "residential"] },
  { code: "HK", name: "Hong Kong", flag: "🇭🇰", onlineNodes: 388, totalNodes: 400, avgLatency: 45, types: ["residential"] },
  { code: "KR", name: "South Korea", flag: "🇰🇷", onlineNodes: 297, totalNodes: 305, avgLatency: 52, types: ["isp"] },
  { code: "FR", name: "France", flag: "🇫🇷", onlineNodes: 455, totalNodes: 470, avgLatency: 50, types: ["residential", "datacenter"] },
  { code: "CA", name: "Canada", flag: "🇨🇦", onlineNodes: 372, totalNodes: 380, avgLatency: 48, types: ["datacenter"] },
  { code: "AU", name: "Australia", flag: "🇦🇺", onlineNodes: 264, totalNodes: 270, avgLatency: 95, types: ["residential"] },
  { code: "BR", name: "Brazil", flag: "🇧🇷", onlineNodes: 198, totalNodes: 210, avgLatency: 110, types: ["mobile", "residential"] },
  { code: "IN", name: "India", flag: "🇮🇳", onlineNodes: 412, totalNodes: 430, avgLatency: 75, types: ["residential"] },
  { code: "NL", name: "Netherlands", flag: "🇳🇱", onlineNodes: 528, totalNodes: 540, avgLatency: 33, types: ["datacenter", "residential"] },
];

export const CDKS: Cdk[] = [
  { id: "c1", code: "HZP-7F3K-9X2M-QR8T", product: "traffic", grantValue: 5 * 1024 ** 3, grantLabel: "5 GB", status: "unused", batch: "BATCH-2026-08-A", createdAt: "2026-08-10T09:00:00Z", expiresAt: "2026-11-10T09:00:00Z" },
  { id: "c2", code: "HZP-2B9N-4K7P-LM3W", product: "traffic", grantValue: 20 * 1024 ** 3, grantLabel: "20 GB", status: "unused", batch: "BATCH-2026-08-A", createdAt: "2026-08-11T10:30:00Z", expiresAt: "2026-11-11T10:30:00Z" },
  { id: "c3", code: "HZP-8Q4R-1T6Y-VN2K", product: "port-days", grantValue: 5, grantLabel: "5 Ports / 30 Days", status: "used", batch: "BATCH-2026-07-C", createdAt: "2026-07-20T08:00:00Z", expiresAt: "2026-08-20T08:00:00Z", usedBy: "user_8821", usedAt: "2026-07-21T14:22:00Z" },
  { id: "c4", code: "HZP-5M8D-3W9F-XP4L", product: "isp-ip", grantValue: 10, grantLabel: "10 Static ISP IPs", status: "unused", batch: "BATCH-2026-08-B", createdAt: "2026-08-12T11:00:00Z", expiresAt: "2027-02-12T11:00:00Z" },
  { id: "c5", code: "HZP-6H1C-7J3T-KQ9S", product: "traffic", grantValue: 100 * 1024 ** 3, grantLabel: "100 GB", status: "expired", batch: "BATCH-2026-05-A", createdAt: "2026-05-01T09:00:00Z", expiresAt: "2026-08-01T09:00:00Z" },
  { id: "c6", code: "HZP-9Z2X-4R8N-FT5B", product: "bandwidth", grantValue: 1, grantLabel: "1 Day Unlimited", status: "unused", batch: "BATCH-2026-08-B", createdAt: "2026-08-13T07:00:00Z", expiresAt: "2026-09-13T07:00:00Z" },
  { id: "c7", code: "HZP-1L6V-2M9K-DP7W", product: "traffic", grantValue: 10 * 1024 ** 3, grantLabel: "10 GB", status: "disabled", batch: "BATCH-2026-06-D", createdAt: "2026-06-15T09:00:00Z", expiresAt: "2026-09-15T09:00:00Z" },
];

export const USER_CREDENTIALS: UserNodeCredential[] = [
  { id: "uc1", username: "hzp_8821a4f2", password: "9xK7mP2q", countryCode: "US", countryName: "United States", protocol: "SOCKS5", endpoint: "us-res.ash01.haizhu.net:10000", trafficUsed: 1.8 * 1024 ** 3, trafficLimit: 5 * 1024 ** 3, expiresAt: "2026-11-10T09:00:00Z", status: "active" },
  { id: "uc2", username: "hzp_8821b7e1", password: "Lm4Qw8Rz", countryCode: "JP", countryName: "Japan", protocol: "HTTP", endpoint: "jp-res.tyo01.haizhu.net:10005", trafficUsed: 4.2 * 1024 ** 3, trafficLimit: 5 * 1024 ** 3, expiresAt: "2026-11-10T09:00:00Z", status: "active" },
  { id: "uc3", username: "hzp_8821c0d9", password: "T2vN6yBc", countryCode: "DE", countryName: "Germany", protocol: "SOCKS5", endpoint: "de-dc.fra01.haizhu.net:10004", trafficUsed: 0.3 * 1024 ** 3, trafficLimit: 20 * 1024 ** 3, expiresAt: "2026-11-11T10:30:00Z", status: "active" },
];

export function genTrafficSeries(hours = 24, base = 1.2 * 1024 ** 3): TrafficPoint[] {
  const out: TrafficPoint[] = [];
  const now = Date.now();
  for (let i = hours - 1; i >= 0; i--) {
    const t = new Date(now - i * 3600_000).toISOString();
    const wave = Math.sin((hours - i) / 3) * 0.35 + 1;
    const noise = Math.random() * 0.25 + 0.85;
    const egress = base * wave * noise;
    out.push({ t, ingress: egress * 0.62, egress });
  }
  return out;
}

export const SHOPS: ShopLink[] = [
  { id: "s1", name: "Haizhu Mall (Global)", url: "https://mall.haizhuproxy.com", region: "Global", active: true, orders: 4821 },
  { id: "s2", name: "TK Baohe Shop", url: "https://mall.tkbaohe.com", region: "APAC", active: true, orders: 1932 },
  { id: "s3", name: "CC Baohe Proxy", url: "https://ccbaohe.com/#dailiip", region: "CN", active: true, orders: 764 },
  { id: "s4", name: "IPPeak Reseller", url: "https://www.ippeak.com", region: "Global", active: false, orders: 0 },
];

export const ADMIN_USERS: AdminUser[] = [
  { id: "u1", email: "alex@dataworks.io", name: "Alex Chen", plan: "pro", status: "active", trafficUsed: 48 * 1024 ** 3, trafficLimit: 100 * 1024 ** 3, joinedAt: "2026-06-12T09:00:00Z", redeemCount: 7, invitedBy: "direct" },
  { id: "u2", email: "mira.k@indiez.dev", name: "Mira K", plan: "starter", status: "active", trafficUsed: 3 * 1024 ** 3, trafficLimit: 10 * 1024 ** 3, joinedAt: "2026-07-02T09:00:00Z", redeemCount: 2, invitedBy: "u1" },
  { id: "u3", email: "ops@brightscrape.com", name: "Bright Scrape Ops", plan: "enterprise", status: "active", trafficUsed: 740 * 1024 ** 3, trafficLimit: 2000 * 1024 ** 3, joinedAt: "2026-05-20T09:00:00Z", redeemCount: 34, invitedBy: "direct" },
  { id: "u4", email: "spam@temp.xyz", name: "Temp Account", plan: "free", status: "suspended", trafficUsed: 0.2 * 1024 ** 3, trafficLimit: 1 * 1024 ** 3, joinedAt: "2026-08-08T09:00:00Z", redeemCount: 0, invitedBy: "u2" },
  { id: "u5", email: "leo@growthlabs.co", name: "Leo Martin", plan: "pro", status: "active", trafficUsed: 22 * 1024 ** 3, trafficLimit: 100 * 1024 ** 3, joinedAt: "2026-07-19T09:00:00Z", redeemCount: 4, invitedBy: "u1" },
  { id: "u6", email: "nora@seaconsult.com", name: "Nora S", plan: "starter", status: "banned", trafficUsed: 9 * 1024 ** 3, trafficLimit: 10 * 1024 ** 3, joinedAt: "2026-06-30T09:00:00Z", redeemCount: 1, invitedBy: "u3" },
];

export const DEFAULT_BOT_CONFIG: BotConfig = {
  enabled: true,
  botUsername: "HaizhuProxyBot",
  botToken: "78••••••••••••:AA••••••••••••••••••••••••••••••-Q8z",
  welcomeMessage:
    "Hi! I'm the HaizhuProxy assistant. Ask me about CDK redemption, node extraction, or billing — a human agent will join if needed.",
  placeholder: "Type your message…",
  position: "bottom-right",
  accentColor: "#10B981",
};

export const TESTIMONIALS = [
  { name: "Alex Chen", role: "Data Engineer, Dataworks", quote: "We migrated 40 scraper fleets to HaizhuProxy. The CDK redemption flow is the fastest we've used — balance lands in seconds.", rating: 5 },
  { name: "Mira K", role: "Indie Developer", quote: "Clean console, real-time traffic metering, and I can grab a SOCKS5 endpoint in any country in two clicks.", rating: 5 },
  { name: "Leo Martin", role: "Growth Lead, GrowthLabs", quote: "The invitation system paid for our own proxy bill. Reliable residential IPs with 99.9%+ uptime.", rating: 5 },
  { name: "Nora S", role: "Market Researcher", quote: "City-level targeting actually works. Our ad-verification accuracy went up the moment we switched.", rating: 4 },
];

export const FAQS = [
  { q: "How do I get proxy access?", a: "Purchase a CDK from one of our authorized shops, then sign in to your console and redeem it under “Redeem CDK”. The granted traffic or ports are added to your balance instantly." },
  { q: "What protocols are supported?", a: "HTTP, HTTPS, SOCKS5 and SOCKS4. Each node lists its supported protocols, and you can extract credentials filtered by country and type." },
  { q: "How is traffic metered?", a: "Traffic-based plans meter ingress + egress in real time. Port-day and ISP-IP plans are billed by allocation, not volume. You can monitor usage live in the Traffic console." },
  { q: "Can I set traffic or balance limits?", a: "Yes. Admins can impose per-user traffic caps and balance limits. Users see their remaining balance and expiry at all times." },
  { q: "Do you support API integration?", a: "Yes. Generate API credentials from the console to programmatically extract proxies, rotate IPs, and query usage. Dynamic API calls are supported." },
  { q: "Is there an invitation reward?", a: "Yes. Invite users with your referral code; when they redeem their first CDK, bonus traffic is credited to your account." },
];

export const PRICING = [
  {
    name: "Core Residential",
    tagline: "For cost-sensitive, large-scale tasks",
    price: "$0.49",
    unit: "/GB",
    type: "traffic" as const,
    highlight: false,
    features: ["99.5% success rate", "Rotating & sticky sessions", "<0.5s response time", "City-level targeting", "195+ countries"],
  },
  {
    name: "Premium Residential",
    tagline: "80M+ premium residential IPs",
    price: "$0.60",
    unit: "/GB",
    type: "traffic" as const,
    highlight: true,
    features: ["99.95% success rate", "Unlimited concurrent sessions", "<0.5s response time", "Sub-account allocation", "Priority routing"],
  },
  {
    name: "Static ISP",
    tagline: "Dedicated IPs, unlimited traffic",
    price: "$0.12",
    unit: "/IP/Day",
    type: "isp-ip" as const,
    highlight: false,
    features: ["Dedicated IP addresses", "Unlimited traffic", "30+ countries", "Long-term stability", "ASN providers"],
  },
  {
    name: "Unlimited Port",
    tagline: "Unlimited traffic & IPs by port",
    price: "$0.38",
    unit: "/Port/Day",
    type: "port-days" as const,
    highlight: false,
    features: ["Multi-port mode", "6 Mbps per port", "Unlimited traffic & IPs", "High concurrency", "Stable long-term"],
  },
];

export interface ProductCard {
  id: string;
  name: string;
  type: "residential" | "static-isp" | "datacenter" | "rotating" | "dedicated" | "traffic-package";
  tagline: string;
  countries: string;
  protocol: string;
  traffic: string;
  duration: string;
  concurrency: string;
  session: string;
  status: "available" | "limited" | "sold-out";
  price: string;
  unit: string;
  highlight?: boolean;
}

export const PRODUCTS: ProductCard[] = [
  {
    id: "p1",
    name: "Residential Proxy",
    type: "residential",
    tagline: "80M+ real residential IPs from 195+ countries",
    countries: "195+",
    protocol: "HTTP / HTTPS / SOCKS5",
    traffic: "1 GB – 1 TB",
    duration: "Pay per GB",
    concurrency: "Unlimited",
    session: "Rotating & Sticky",
    status: "available",
    price: "$0.49",
    unit: "/GB",
    highlight: true,
  },
  {
    id: "p2",
    name: "Static ISP",
    type: "static-isp",
    tagline: "Dedicated ISP IPs with unlimited traffic",
    countries: "30+",
    protocol: "HTTP / HTTPS / SOCKS5",
    traffic: "Unlimited",
    duration: "1 – 90 days",
    concurrency: "Dedicated",
    session: "Static",
    status: "available",
    price: "$0.12",
    unit: "/IP/Day",
  },
  {
    id: "p3",
    name: "Datacenter Proxy",
    type: "datacenter",
    tagline: "High-speed datacenter IPs for fast automation",
    countries: "40+",
    protocol: "HTTP / HTTPS / SOCKS5",
    traffic: "Unlimited",
    duration: "1 – 30 days",
    concurrency: "High",
    session: "Rotating & Static",
    status: "available",
    price: "$0.30",
    unit: "/GB",
  },
  {
    id: "p4",
    name: "Rotating Proxy",
    type: "rotating",
    tagline: "Auto-rotating IPs on every request or interval",
    countries: "195+",
    protocol: "HTTP / HTTPS / SOCKS5",
    traffic: "1 GB – 1 TB",
    duration: "Pay per GB",
    concurrency: "Unlimited",
    session: "Rotating",
    status: "available",
    price: "$0.55",
    unit: "/GB",
  },
  {
    id: "p5",
    name: "Dedicated Proxy",
    type: "dedicated",
    tagline: "Private dedicated IPs, no shared bandwidth",
    countries: "20+",
    protocol: "HTTP / HTTPS / SOCKS5",
    traffic: "Unlimited",
    duration: "7 – 90 days",
    concurrency: "Dedicated",
    session: "Static",
    status: "limited",
    price: "$2.40",
    unit: "/IP/Day",
  },
  {
    id: "p6",
    name: "Traffic Package",
    type: "traffic-package",
    tagline: "Prepaid traffic bundles, never expire",
    countries: "195+",
    protocol: "HTTP / HTTPS / SOCKS5",
    traffic: "5 GB – 1 TB",
    duration: "No expiry",
    concurrency: "Unlimited",
    session: "Rotating & Sticky",
    status: "available",
    price: "$0.45",
    unit: "/GB",
  },
];

export interface DocArticle {
  slug: string;
  title: string;
  description: string;
  category: string;
  readMins: number;
}

export const DOC_CATEGORIES = [
  {
    name: "Getting Started",
    articles: [
      { slug: "quickstart", title: "Quickstart: redeem a CDK", description: "Redeem your first CDK and extract a proxy in under two minutes.", readMins: 4 },
      { slug: "account", title: "Account & billing", description: "Create an account, manage balance, and invite teammates.", readMins: 6 },
      { slug: "console-tour", title: "Console tour", description: "A guided tour of the HaizhuProxy console and its modules.", readMins: 5 },
    ],
  },
  {
    name: "Proxy Extraction",
    articles: [
      { slug: "extract-by-country", title: "Extract proxies by country", description: "Filter and extract residential or ISP proxies by country and city.", readMins: 5 },
      { slug: "session-types", title: "Rotating vs sticky sessions", description: "Understand session types and when to use each.", readMins: 4 },
      { slug: "protocols", title: "Protocol reference (HTTP/SOCKS5)", description: "Supported protocols, ports, and authentication methods.", readMins: 6 },
    ],
  },
  {
    name: "API Reference",
    articles: [
      { slug: "authentication", title: "Authentication", description: "How to authenticate API requests with API keys and scopes.", readMins: 5 },
      { slug: "extract-endpoint", title: "Extract & rotate endpoints", description: "Programmatic proxy extraction and IP rotation.", readMins: 7 },
      { slug: "usage-api", title: "Usage & balance API", description: "Query real-time traffic usage and remaining balance.", readMins: 5 },
    ],
  },
  {
    name: "Traffic & Billing",
    articles: [
      { slug: "traffic-metering", title: "How traffic is metered", description: "Understand ingress/egress metering and quota enforcement.", readMins: 6 },
      { slug: "cdk-redemption", title: "CDK redemption flow", description: "Step-by-step CDK redemption and verification.", readMins: 4 },
      { slug: "quotas", title: "Quotas & concurrency limits", description: "Per-user quotas, concurrency, and rate limits.", readMins: 5 },
    ],
  },
];

export interface ApiCapability {
  method: "GET" | "POST" | "DELETE" | "PATCH";
  path: string;
  title: string;
  description: string;
  auth: "Public" | "User" | "Admin";
}

export const API_CAPABILITIES: ApiCapability[] = [
  { method: "POST", path: "/api/v1/proxies/generate", title: "Generate proxies", description: "Generate HTTP/HTTPS/SOCKS5 endpoints by country, type, and session.", auth: "User" },
  { method: "GET", path: "/api/v1/proxies", title: "List proxies", description: "List all active proxy endpoints with usage and status.", auth: "User" },
  { method: "POST", path: "/api/v1/proxies/{id}/regenerate-credentials", title: "Regenerate credentials", description: "Rotate the username/password for a proxy endpoint.", auth: "User" },
  { method: "GET", path: "/api/v1/usage", title: "Query usage", description: "Real-time traffic usage and remaining balance, with time series.", auth: "User" },
  { method: "POST", path: "/api/v1/cdk/redeem", title: "Redeem CDK", description: "Redeem a CDK code to add traffic or ports to your balance.", auth: "User" },
  { method: "GET", path: "/api/v1/countries", title: "List countries", description: "List supported countries with online node counts and protocols.", auth: "Public" },
  { method: "POST", path: "/api/v1/api-keys", title: "Create API key", description: "Create a scoped API key. Plaintext is returned only once.", auth: "User" },
  { method: "GET", path: "/api/v1/admin/nodes", title: "Admin: list nodes", description: "Admin listing of all proxy nodes with health.", auth: "Admin" },
];
