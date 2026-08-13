// @haizhu/database/seed — idempotent dev seed.
// Seeds: countries, demo products, sample nodes, system settings.
// Run with: DATABASE_URL=... npm run seed
import { query, getPool, closePool } from "./client.js";

const COUNTRIES: Array<{ code: string; name: string; flag: string }> = [
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "JP", name: "Japan", flag: "🇯🇵" },
  { code: "SG", name: "Singapore", flag: "🇸🇬" },
  { code: "HK", name: "Hong Kong", flag: "🇭🇰" },
  { code: "KR", name: "South Korea", flag: "🇰🇷" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "IN", name: "India", flag: "🇮🇳" },
  { code: "NL", name: "Netherlands", flag: "🇳🇱" },
];

async function seedCountries(): Promise<void> {
  for (const c of COUNTRIES) {
    await query(
      `INSERT INTO countries (code, name, flag) VALUES ($1, $2, $3)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, flag = EXCLUDED.flag`,
      [c.code, c.name, c.flag]
    );
  }
  console.log(`✓ ${COUNTRIES.length} countries`);
}

async function seedProducts(): Promise<void> {
  const products = [
    { id: "prod_residential", slug: "residential", name: "Residential Proxy", type: "residential", traffic_bytes: null, duration_days: null, price_cents: 49, protocol_scope: ["HTTP","HTTPS","SOCKS5"], country_scope: [] },
    { id: "prod_static_isp", slug: "static-isp", name: "Static ISP", type: "isp", traffic_bytes: null, duration_days: 30, price_cents: 12, protocol_scope: ["HTTP","HTTPS","SOCKS5"], country_scope: [] },
    { id: "prod_datacenter", slug: "datacenter", name: "Datacenter Proxy", type: "datacenter", traffic_bytes: null, duration_days: 30, price_cents: 30, protocol_scope: ["HTTP","HTTPS","SOCKS5"], country_scope: [] },
    { id: "prod_rotating", slug: "rotating", name: "Rotating Proxy", type: "residential", traffic_bytes: null, duration_days: null, price_cents: 55, protocol_scope: ["HTTP","HTTPS","SOCKS5"], country_scope: [] },
    { id: "prod_dedicated", slug: "dedicated", name: "Dedicated Proxy", type: "isp", traffic_bytes: null, duration_days: 90, price_cents: 240, protocol_scope: ["HTTP","HTTPS","SOCKS5"], country_scope: [] },
    { id: "prod_traffic_pkg", slug: "traffic-package", name: "Traffic Package", type: "residential", traffic_bytes: 5 * 1024 ** 3, duration_days: null, price_cents: 45, protocol_scope: ["HTTP","HTTPS","SOCKS5"], country_scope: [] },
  ];
  for (const p of products) {
    await query(
      `INSERT INTO products (id, slug, name, type, description, traffic_bytes, duration_days, protocol_scope, country_scope, price_cents, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, traffic_bytes = EXCLUDED.traffic_bytes, duration_days = EXCLUDED.duration_days, protocol_scope = EXCLUDED.protocol_scope, price_cents = EXCLUDED.price_cents`,
      [p.id, p.slug, p.name, p.type, p.name, p.traffic_bytes, p.duration_days, p.protocol_scope, p.country_scope, p.price_cents]
    );
  }
  console.log(`✓ ${products.length} products`);
}

async function seedSampleNodes(): Promise<void> {
  const existing = await query<any>("SELECT COUNT(*)::int AS n FROM proxy_nodes");
  if (existing.rows[0].n > 0) {
    console.log(`✓ nodes already seeded (${existing.rows[0].n})`);
    return;
  }
  const nodes = [
    { id: "node_us_ash_01", name: "US-Ashburn-Res-01", country: "US", region: "Virginia", city: "Ashburn", host: "us-res.ash01.haizhu.net", port: 10000, protocols: ["SOCKS5"], type: "residential", metering_mode: "managed_gateway", latency: 42, status: "healthy" },
    { id: "node_us_lax_02", name: "US-LA-Res-02", country: "US", region: "California", city: "Los Angeles", host: "us-res.lax02.haizhu.net", port: 10001, protocols: ["HTTP","HTTPS"], type: "residential", metering_mode: "managed_gateway", latency: 58, status: "healthy" },
    { id: "node_us_nyc_03", name: "US-NYC-ISP-03", country: "US", region: "New York", city: "New York", host: "us-isp.nyc01.haizhu.net", port: 10002, protocols: ["SOCKS5"], type: "isp", metering_mode: "managed_gateway", latency: 35, status: "healthy" },
    { id: "node_gb_lon_01", name: "GB-London-Res-01", country: "GB", region: "England", city: "London", host: "gb-res.lon01.haizhu.net", port: 10003, protocols: ["HTTP","HTTPS"], type: "residential", metering_mode: "managed_gateway", latency: 71, status: "healthy" },
    { id: "node_de_fra_01", name: "DE-Frankfurt-DC-01", country: "DE", region: "Hesse", city: "Frankfurt", host: "de-dc.fra01.haizhu.net", port: 10004, protocols: ["SOCKS5"], type: "datacenter", metering_mode: "managed_gateway", latency: 29, status: "healthy" },
    { id: "node_jp_tyo_01", name: "JP-Tokyo-Res-01", country: "JP", region: "Tokyo", city: "Tokyo", host: "jp-res.tyo01.haizhu.net", port: 10005, protocols: ["HTTP","HTTPS"], type: "residential", metering_mode: "managed_gateway", latency: 88, status: "healthy" },
    { id: "node_jp_osa_01", name: "JP-Osaka-ISP-01", country: "JP", region: "Osaka", city: "Osaka", host: "jp-isp.osa01.haizhu.net", port: 10006, protocols: ["SOCKS5"], type: "isp", metering_mode: "managed_gateway", latency: 0, status: "degraded" },
    { id: "node_sg_sin_01", name: "SG-Singapore-DC-01", country: "SG", region: "Singapore", city: "Singapore", host: "sg-dc.sin01.haizhu.net", port: 10007, protocols: ["HTTP","HTTPS"], type: "datacenter", metering_mode: "managed_gateway", latency: 64, status: "healthy" },
    { id: "node_hk_hkg_01", name: "HK-Res-01", country: "HK", region: "Hong Kong", city: "Hong Kong", host: "hk-res.hkg01.haizhu.net", port: 10008, protocols: ["SOCKS5"], type: "residential", metering_mode: "managed_gateway", latency: 39, status: "healthy" },
    { id: "node_kr_sel_01", name: "KR-Seoul-ISP-01", country: "KR", region: "Seoul", city: "Seoul", host: "kr-isp.sel01.haizhu.net", port: 10009, protocols: ["HTTP","HTTPS"], type: "isp", metering_mode: "managed_gateway", latency: 53, status: "healthy" },
    { id: "node_fr_par_01", name: "FR-Paris-Res-01", country: "FR", region: "Île-de-France", city: "Paris", host: "fr-res.par01.haizhu.net", port: 10010, protocols: ["SOCKS5"], type: "residential", metering_mode: "managed_gateway", latency: 0, status: "offline" },
    { id: "node_ca_tor_01", name: "CA-Toronto-DC-01", country: "CA", region: "Ontario", city: "Toronto", host: "ca-dc.tor01.haizhu.net", port: 10011, protocols: ["HTTP","HTTPS"], type: "datacenter", metering_mode: "managed_gateway", latency: 47, status: "healthy" },
    { id: "node_au_syd_01", name: "AU-Sydney-Res-01", country: "AU", region: "NSW", city: "Sydney", host: "au-res.syd01.haizhu.net", port: 10012, protocols: ["SOCKS5"], type: "residential", metering_mode: "managed_gateway", latency: 96, status: "healthy" },
    { id: "node_br_sao_01", name: "BR-SaoPaulo-Mobile-01", country: "BR", region: "São Paulo", city: "São Paulo", host: "br-mob.sao01.haizhu.net", port: 10013, protocols: ["HTTP","HTTPS"], type: "mobile", metering_mode: "managed_gateway", latency: 112, status: "healthy" },
    { id: "node_in_bom_01", name: "IN-Mumbai-Res-01", country: "IN", region: "Maharashtra", city: "Mumbai", host: "in-res.bom01.haizhu.net", port: 10014, protocols: ["SOCKS5"], type: "residential", metering_mode: "managed_gateway", latency: 78, status: "healthy" },
    { id: "node_nl_ams_01", name: "NL-Amsterdam-DC-01", country: "NL", region: "North Holland", city: "Amsterdam", host: "nl-dc.ams01.haizhu.net", port: 10015, protocols: ["HTTP","HTTPS"], type: "datacenter", metering_mode: "managed_gateway", latency: 31, status: "healthy" },
  ];
  for (const n of nodes) {
    await query(
      `INSERT INTO proxy_nodes (id, name, country_code, region, city, host, port, protocols, type, metering_mode, status, latency_ms, last_check_at, success_rate, failure_count, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), 1.0, 0, ARRAY[]::text[])
       ON CONFLICT (host, port) DO NOTHING`,
      [n.id, n.name, n.country, n.region, n.city, n.host, n.port, n.protocols, n.type, n.metering_mode, n.status, n.latency || null]
    );
  }
  console.log(`✓ ${nodes.length} sample nodes`);
}

async function seedSystemSettings(): Promise<void> {
  await query(
    `INSERT INTO system_settings (key, value)
     VALUES ('system', '{"requireInviteCode":false,"emailVerificationRequired":false,"referralRewardTrafficBytes":1073741824,"referralRewardCreditCents":0,"maxInvitationsPerUser":1000,"referralEnabled":true}')
     ON CONFLICT (key) DO NOTHING`,
    []
  );
  await query(
    `INSERT INTO system_settings (key, value)
     VALUES ('store', '{"enabled":true,"buttonText":"Buy CDK","primaryUrl":"https://mall.haizhuproxy.com","backupUrl":"https://shop.tkbaohe.com","primaryName":"Haizhu Mall","backupName":"TK Baohe Shop"}')
     ON CONFLICT (key) DO NOTHING`,
    []
  );
  console.log("✓ system settings");
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  // Ensure pool is initialized
  getPool();
  await seedCountries();
  await seedProducts();
  await seedSampleNodes();
  await seedSystemSettings();
  await closePool();
  console.log("✓ seed complete");
}

void main().catch((err) => {
  console.error("Seed failed:", err);
  closePool().finally(() => process.exit(1));
});
