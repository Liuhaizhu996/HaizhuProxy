# RESEARCH.md — Stage 0 Research

> Competitor analysis, open-source architecture research, and feature benchmarking for HaizhuProxy. This document grounds the product and architecture decisions in `PRODUCT.md`, `ARCHITECTURE.md`, and `DECISIONS.md`.

## 1. Research method

Three commercial proxy SaaS sites were inspected end-to-end (landing → pricing → dashboard mental model → API snippets → support channel):

- **zooproxy.com** — enterprise residential / ISP / port / bandwidth reseller
- **ippeak.com** — residential + ISP, developer-friendly with code samples
- **ccbaohe.com** (and its `#dailiip` proxy directory + TK Baohe shop) — CN-market reseller aggregating multiple upstream shops

Open-source proxy management / SaaS patterns were surveyed for architecture inspiration only (no source copied). Names referenced here are for architectural learning; their code is **not** redistributed.

## 2. Commercial competitor analysis

### 2.1 ZooProxy — enterprise breadth
- **Product taxonomy:** Dynamic Residential (traffic, $/GB), Static ISP ($/IP), Unlimited Port ($/port/day), Unlimited Bandwidth ($/day). Four distinct billing axes — traffic / IP / port / time.
- **Positioning hooks:** 99.92% uptime, <0.5s response, free city-level geo, sub-account traffic allocation, 7×24 support.
- **Landing pattern:** trust bar (logos) → infrastructure grid (global distribution, concurrency, latency, geo, uptime, support) → solution cards → use cases → CTA. Information-dense, B2B tone.
- **Takeaway for HaizhuProxy:** multi-axis billing is the norm; surface uptime/latency/geo as first-class trust signals; keep the landing B2B-dense without becoming a brochure.

### 2.2 IPPeak — developer clarity
- **Product taxonomy:** Core Residential, Premium Residential, Unlimited Residential, ISP Proxies. Clear tiering by success rate + concurrency.
- **Onboarding narrative:** "What is a proxy?" → "How it works" (4 steps: subscribe → configure endpoint → receive proxy → integrate). Excellent first-time-user education.
- **Code samples:** inline C/C++, Go, Node.js, PHP, Java, Python snippets with `CURLOPT_PROXY`. Strong developer ergonomics signal.
- **Support:** Telegram `t.me/ippeak` linked directly — confirms Telegram is the de-facto support channel in this market.
- **Takeaway:** 4-step "how it works" is gold for activation; multi-language code samples belong on the marketing site; Telegram support is expected, not novel.

### 2.3 CC Baohe — reseller / shop aggregation
- **Model:** content/directory site (`ccbaohe.com`) that curates proxy shops + tutorials, monetized via a separate mall (`mall.tkbaohe.com`). The `#dailiip` anchor lists multiple commercial proxy providers.
- **Pattern relevant to HaizhuProxy:** the platform itself does **not** process payment — it routes buyers to external shops and earns via CDK distribution. This is exactly the HaizhuProxy commerce model: **external shop + CDK redemption**.
- **Takeaway:** decouple "where you buy" from "where you redeem"; admin must be able to swap shop URLs without code changes; CDK is the unifying settlement instrument.

### 2.4 Cross-cutting patterns observed
| Pattern | All three | Implication for HaizhuProxy |
|---|---|---|
| Multi-protocol (HTTP/HTTPS/SOCKS5) | ✅ | Protocol is a per-node/per-credential attribute |
| Country + city geo-targeting | ✅ | Country list is a first-class entity, not hardcoded |
| Traffic + IP + port + time billing axes | ✅ | `Product` model must express grant type |
| Success-rate / latency / uptime stats | ✅ | Node health is continuous, not static |
| Telegram support | ✅ (ippeak) | Floating widget expected; admin-configurable |
| External shop + redemption code | ✅ (ccbaohe) | CDK system is core, not optional |
| Developer code samples on site | ✅ (ippeak) | Code showcase on landing + docs page |

## 3. Feature benchmark — HaizhuProxy target parity

| Capability | ZooProxy | IPPeak | CC Baohe | **HaizhuProxy target** |
|---|---|---|---|---|
| Residential / ISP / DC / mobile pools | ✅ | ✅ | (aggregated) | ✅ via `NodeType` |
| City-level targeting | ✅ | ✅ | — | ✅ |
| Rotating + sticky sessions | ✅ | ✅ | — | ✅ |
| CDK redemption | — | — | ✅ | ✅ (core) |
| External shop config | — | — | ✅ | ✅ admin-managed |
| User console + traffic metering | ✅ | ✅ | — | ✅ real-time |
| Dynamic API (extract/rotate/usage) | ✅ | ✅ | — | ✅ signed keys |
| Referral / invitation | partial | partial | — | ✅ with ledger |
| Telegram support widget | — | ✅ (link) | — | ✅ **in-app floating widget** (differentiator) |
| Admin node import (bulk) | — | — | — | ✅ TXT/CSV/JSON |
| Provider adapter abstraction | — | — | — | ✅ `ProxyProviderAdapter` |
| Control/Data plane separation | — | — | — | ✅ Go gateway + Node API |

**Differentiators HaizhuProxy will lean into:** (1) in-app Telegram support widget (not just a link), (2) explicit Control/Data Plane split with a real metering gateway, (3) provider-adapter abstraction for multi-upstream, (4) honest traffic-metering model (Managed Gateway vs Provider Metering vs Unsupported — see `ARCHITECTURE.md` §6).

## 4. Open-source architecture research

Surveyed for **patterns only**; no source reused. Key architectural lessons:

### 4.1 Proxy pool / gateway projects
- **Pattern:** proxy pools typically expose a single HTTP endpoint that rotates upstreams server-side, vs. issuing per-user credentials. HaizhuProxy adopts **per-user credentials + optional gateway** because CDK/traffic accounting requires per-user attribution.
- **Health checking:** mature projects run periodic TCP + auth + latency probes and classify nodes as Healthy / Degraded / Offline, never auto-deleting. HaizhuProxy adopts this state machine verbatim (`ARCHITECTURE.md` §7).
- **Failover:** sticky-session affinity with fallback to rotation is the robust default.

### 4.2 License / CDK systems
- **Pattern:** codes are generated in batches, carry a product grant + validity + max-redeem, and redemption must be **idempotent + transactional** with a `CDKRedemption` ledger row to prevent double-redeem under concurrency.
- **Security:** codes should be unguessable (≥96 bits entropy) and rate-limited at the redeem endpoint. Listing redemptions must never leak codes to other users.

### 4.3 Bandwidth billing / traffic accounting
- **Critical lesson:** a SaaS dashboard that updates a number is **not** traffic enforcement. Real enforcement requires the proxy gateway to (a) authenticate the connection, (b) count bytes at the forwarding layer, (c) check quota before each new connection / periodically mid-connection, (d) hard-stop when `remaining ≤ 0`.
- **High-throughput counting:** in-memory counters in the gateway flushed to Redis (HINCRBY) periodically, then aggregated to PostgreSQL snapshots. Direct DB writes per-byte do not scale.
- **Honesty about third-party direct-connect:** if a user connects directly to a third-party `IP:PORT:USER:PASS` that HaizhuProxy doesn't proxy, HaizhuProxy **cannot** reliably meter it. The system must surface `Traffic Metering Unsupported` rather than fabricate stats (`ARCHITECTURE.md` §6).

### 4.4 SaaS admin / RBAC
- **Pattern:** roles are enforced **server-side**; hiding frontend buttons is not authorization. HaizhuProxy enforces RBAC in the API with a `role` enum + per-route permission checks.
- **Audit log:** privileged operations (user suspend, balance adjust, CDK generate, node import) write an append-only `AuditLog` row with actor + target + diff.

### 4.5 Telegram customer-service bots
- **Pattern:** bot token is **never** exposed to the browser. Flow: browser → backend → Telegram Bot API → support group; replies flow back via Telegram webhook → backend → user conversation → WebSocket/SSE → browser. A `User ↔ Conversation ↔ Telegram thread` mapping is required.
- **Security:** webhook validated by secret; sensitive config (token, chat IDs) encrypted at rest.

## 5. What HaizhuProxy will *not* copy

Per the project charter, the following are **forbidden**:
- Any competitor's logo, brand, original copy, images, or proprietary assets
- Direct redistribution of any open-source project's source
- Marketing language promoting black-hat / fraud / risk-control-evasion use cases
- Fabricated "real-time precise" traffic stats for unmeterable third-party direct-connect nodes

## 6. Research conclusions → design inputs

1. **Product model:** CDK is the settlement unit; external shops are swappable; product grants are multi-axis (traffic / IP / port / time). → `PRODUCT.md` §3–4.
2. **Architecture model:** Control Plane (Node/Fastify) + Data Plane (Go gateway) must be separate processes; traffic metering lives in the gateway, not the API. → `ARCHITECTURE.md` §2, §6.
3. **Honesty model:** three metering modes (Managed / Provider-Metered / Unsupported) must be a first-class concept, not an afterthought. → `ARCHITECTURE.md` §6.
4. **Trust model:** RBAC + audit log are server-enforced; Telegram token + provider keys are encrypted at rest. → `SECURITY.md`.
5. **UX model:** 4-step "how it works", multi-language code samples, country-first node browsing, in-app Telegram widget. → `DESIGN.md` + implemented in `apps/web`.

---

**Stage 0 status:** ✅ Complete. Acceptance report: `docs/acceptance/STAGE-0.md`.
