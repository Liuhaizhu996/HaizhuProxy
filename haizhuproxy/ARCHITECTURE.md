# ARCHITECTURE.md — System Architecture

> How HaizhuProxy is built. Covers the Monorepo layout, the Control Plane / Proxy Data Plane separation, the database ERD, the API architecture, the metering model, and the health-check state machine.

## 1. High-level architecture

```
                          ┌─────────────────────────────────────────────┐
                          │                   Users / Clients            │
                          │  Browser  ·  curl  ·  scraper  ·  Telegram   │
                          └───────────┬───────────────────┬──────────────┘
                                      │ HTTPS             │ HTTP/SOCKS5
                                      ▼                   ▼
        ┌─────────────────────────── Control Plane ───────────────────────────┐
        │  apps/web (Next.js)   apps/api (Node/Fastify)   apps/worker (Node)  │
        │   - public site         - auth/RBAC                - health checks   │
        │   - user console        - CDK redeem (TX)          - traffic agg     │
        │   - admin               - users / nodes            - provider sync   │
        │   - telegram widget     - API keys                 - webhook retry   │
        │                         - telegram webhook         - email           │
        └───────────┬───────────────────────┬───────────────────┬─────────────┘
                    │                       │                   │
                    ▼                       ▼                   ▼
              PostgreSQL                Redis                  (SSE/WS to browser)
              (source of truth)    (counters, rate limit,
                                   session, queue)
                    
        ┌─────────────────────────── Proxy Data Plane ─────────────────────────┐
        │  apps/gateway (Go)                                                       │
        │   - authenticates proxy connections (user:pass)                         │
        │   - forwards HTTP / HTTPS / SOCKS5 to upstream nodes                    │
        │   - meters bytes per connection (in-memory → Redis HINCRBY)             │
        │   - enforces quota (reject when wallet.remaining ≤ 0)                   │
        │   - connection limits, session affinity, failover                       │
        └───────────┬───────────────────────────────────────────────────────────┘
                    │
                    ▼
              Upstream Proxy Nodes (managed / provider / direct)
```

**Why two planes?** Mixing proxy forwarding (millions of connections, hot byte counters) into the Next.js / API process is an anti-pattern: a slow upstream would block event-loop threads that also serve auth and admin. The Go gateway owns the hot path; the Node Control Plane owns correctness (transactions, RBAC, audit). They communicate via Redis (real-time counters) + PostgreSQL (snapshots, ledger) + a shared HMAC-signed control API.

## 2. Monorepo layout

```
HaizhuProxy/
├── apps/
│   ├── web/        # Next.js 14 — public site + user console + admin (Stage 3 ✅)
│   ├── api/        # Fastify Control Plane API (Stage 4)
│   ├── worker/     # Background jobs (Stage 5)
│   └── gateway/    # Go proxy gateway (Stage 5)
├── packages/
│   ├── ui/         # Shared UI primitives (mirrors apps/web/components/ui for reuse)
│   ├── database/   # Prisma/Kysely schema, migrations, seed
│   ├── auth/       # Session, password hashing (argon2id), RBAC guards
│   ├── contracts/  # Zod schemas + OpenAPI types shared web↔api
│   ├── providers/  # ProxyProviderAdapter implementations
│   ├── config/     # Env parsing, encryption helpers
│   └── shared/     # Misc shared utils
├── docker/         # Per-service Dockerfiles
├── docs/           # Architecture, API, acceptance reports
├── scripts/        # create-admin, migrate, seed
├── tests/          # Integration + e2e
├── .env.example
├── docker-compose.yml
└── *.md            # Root-level design/product/arch docs
```

## 3. Control Plane responsibilities

| Concern | Owner | Notes |
|---|---|---|
| Auth & sessions | `apps/api` + `packages/auth` | argon2id passwords, HttpOnly+Secure+SameSite cookies |
| RBAC | `apps/api` | server-enforced; `role` enum on `User` |
| CDK generation & redemption | `apps/api` | transactional, `FOR UPDATE`, ledger-backed |
| Users / referrals / API keys | `apps/api` | API keys hashed; plaintext shown once |
| Nodes / providers / shops config | `apps/api` | admin-only mutations, audited |
| Telegram webhook + conversation mapping | `apps/api` | token encrypted at rest |
| Admin & audit log | `apps/api` | append-only `AuditLog` |

## 4. Proxy Data Plane responsibilities

| Concern | Owner | Notes |
|---|---|---|
| Proxy connection auth | `apps/gateway` | validates credential against Redis cache of active creds |
| HTTP/HTTPS/SOCKS5 forwarding | `apps/gateway` | protocol adapters, pluggable |
| Byte metering | `apps/gateway` | in-memory → `HINCRBY` Redis per credential |
| Quota enforcement | `apps/gateway` | checks `wallet.remaining` (Redis mirror) before accept |
| Connection limits / session affinity | `apps/gateway` | per-credential caps |
| Failover | `apps/gateway` | sticky→rotate on failure |
| Health probes | `apps/worker` (calls gateway/admin) | TCP+auth+latency, state machine |

## 5. Database ERD

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ ROLE_ASSIGNMENT : has
    USER ||--o{ API_KEY : owns
    USER ||--o{ TRAFFIC_WALLET : owns
    USER ||--o{ PROXY_CREDENTIAL : owns
    USER ||--o{ CDK_REDEMPTION : redeems
    USER ||--o{ CONVERSATION : owns
    USER ||--o{ LOGIN_HISTORY : has
    USER ||--o{ REFERRAL : "refers (as referrer)"
    USER ||--o{ REFERRAL : "referred (as referee)"
    USER ||--o{ AUDIT_LOG : "performs"

    TRAFFIC_WALLET ||--o{ TRAFFIC_LEDGER : "credited/debited"
    TRAFFIC_WALLET ||--o{ TRAFFIC_USAGE : "hourly aggregates"
    TRAFFIC_WALLET ||--o{ TRAFFIC_SNAPSHOT : "point-in-time"

    CDK_BATCH ||--o{ CDK : generates
    CDK ||--|| CDK_REDEMPTION : "redeemed by (0..1)"
    CDK }o--|| PRODUCT : "grants"

    PRODUCT }o--o| PROXY_PROVIDER : "sourced from"
    PROXY_PROVIDER ||--o{ PROXY_NODE : provides
    PROXY_NODE ||--o{ PROXY_ENDPOINT : exposes
    PROXY_CREDENTIAL }o--|| PROXY_ENDPOINT : "bound to"
    PROXY_CREDENTIAL }o--|| PROXY_NODE : "routes via"

    COUNTRY ||--o{ REGION : has
    REGION ||--o{ PROXY_NODE : hosts

    CONVERSATION ||--o{ MESSAGE : contains
    CONVERSATION }o--|| TELEGRAM_CONFIG : "uses (thread mapping)"

    STORE_CONFIG }o--|| SYSTEM_SETTING : "commerce config"
    ANNOUNCEMENT }o--|| SYSTEM_SETTING : "platform config"
```

### Entity notes
- **`User`** — `id, email (unique), password_hash, name, status, role, referral_code (unique), referred_by, email_verified_at, created_at`
- **`TrafficWallet`** — `user_id, grant_type, remaining_bytes, total_bytes, expires_at` (one row per grant_type per user)
- **`TrafficLedger`** — append-only: `wallet_id, delta_bytes, reason (cdk|referral|admin_adjust|proxy_usage|refund), ref_id, balance_after, created_at`. **Every** balance change writes a row.
- **`CDK`** — `code (unique, ≥96-bit entropy), product_id, grant_value, status (unused|redeemed|expired|disabled), batch_id, max_redeem, redeem_count, expires_at, used_by, used_at`
- **`CDKRedemption`** — `cdk_id (unique → prevents double redeem), user_id, redeemed_at`. Unique constraint on `cdk_id` is the idempotency guarantee.
- **`ProxyNode`** — `id, country_id, region_id, city, host, port, protocol[], type, provider_id, metering_mode, status, health, tags[]`
- **`ProxyCredential`** — `id, user_id, endpoint_id, username, password_hash, traffic_used, traffic_limit, expires_at, status`
- **`ApiKey`** — `id, user_id, name, key_hash, key_prefix, scopes[], last_used_at, active` (plaintext **never** stored)
- **`TelegramConfig`** — `bot_token_encrypted, webhook_secret_encrypted, support_chat_id, support_group_id, welcome_message, enabled` (encrypted via `CONFIG_ENCRYPTION_KEY`)
- **`AuditLog`** — `actor_id, action, target_type, target_id, diff_json, ip, user_agent, created_at` (append-only)

## 6. Traffic metering model (the critical path)

```
                    ┌─────────────────────────────────────────────┐
                    │              Connection arrives              │
                    │   user:pass@gateway.haizhu.net:8080          │
                    └───────────────────┬─────────────────────────┘
                                        ▼
                    ┌─────────────────────────────────────────────┐
                    │  Gateway authenticates credential            │
                    │  (Redis: cred:{id} → {wallet_id, limits})    │
                    └───────────────────┬─────────────────────────┘
                                ok   │  fail → 407
                                    ▼
                    ┌─────────────────────────────────────────────┐
                    │  Quota check: wallet.remaining > 0 ?         │
                    │  (Redis: wallet:{id}:remaining)              │
                    └───────────────────┬─────────────────────────┘
                                yes  │  no → 429 (quota exhausted)
                                    ▼
                    ┌─────────────────────────────────────────────┐
                    │  Forward to upstream node (per meteringMode) │
                    │  - managed_gateway: we proxy, we count bytes│
                    │  - provider_metering: forward + later sync  │
                    │  - unsupported: forward, NO metering badge  │
                    └───────────────────┬─────────────────────────┘
                                        ▼
                    ┌─────────────────────────────────────────────┐
                    │  Count bytes (in/out) in gateway memory     │
                    │  flush every Ns → Redis HINCRBY              │
                    │  counter:cred:{id}:in / :out                │
                    └───────────────────┬─────────────────────────┘
                                        ▼
                    ┌─────────────────────────────────────────────┐
                    │  Worker aggregates counters → Postgres      │
                    │  - TrafficUsage (hourly rows)               │
                    │  - TrafficLedger (debit rows)               │
                    │  - TrafficWallet.remaining -= delta         │
                    │  Reconciliation corrects drift              │
                    └─────────────────────────────────────────────┘
```

**Source of truth:** `TrafficLedger` (Postgres). Counters (Redis) are a fast approximation for real-time UI and quota checks; a reconciliation worker corrects drift periodically. This avoids per-byte DB writes while keeping the ledger authoritative.

**Hard stop:** when `remaining ≤ 0`, the gateway rejects **new** connections immediately. In-flight connections are drained by default (configurable to hard-kill).

## 7. Node health state machine

```
        ┌───────────┐  probe ok   ┌───────────┐
        │  HEALTHY  │ ──────────► │  HEALTHY  │
        └─────┬─────┘             └───────────┘
              │ 1..N failures
              ▼
        ┌───────────┐  recovery   ┌───────────┐
        │ DEGRADED  │ ──────────► │  HEALTHY  │
        └─────┬─────┘             └───────────┘
              │ threshold failures
              ▼
        ┌───────────┐  admin/reactivate  ┌───────────┐
        │  OFFLINE  │ ─────────────────► │  HEALTHY  │
        └─────┬─────┘                     └───────────┘
              │ admin disable
              ▼
        ┌───────────┐
        │  DISABLED │  (never auto-deleted; admin only)
        └───────────┘
```

Worker probes (configurable interval): TCP connect → auth handshake → latency sample → optional upstream HTTP 200 check. Records: `latency_ms, last_check_at, success_rate, failure_count`. Offlined nodes are excluded from new credential issuance but kept in DB.

## 8. Provider adapter abstraction

```ts
// packages/providers/adapter.ts (Stage 5)
export interface ProxyProviderAdapter {
  readonly slug: string;
  authenticate(): Promise<void>;
  listProducts(): Promise<ProviderProduct[]>;
  listCountries(): Promise<ProviderCountry[]>;
  fetchNodes(filter: NodeFilter): Promise<ProviderNode[]>;
  createEndpoint(spec: EndpointSpec): Promise<ProviderEndpoint>;
  getUsage(endpointId: string): Promise<UsageReport | null>; // null = unsupported
  checkHealth(nodeId: string): Promise<HealthReport>;
  revoke(endpointId: string): Promise<void>;
}
```

Concrete adapters live in `packages/providers/{upstream-foo,upstream-bar}.ts`. Business code depends only on the interface, so adding a provider never touches the API or gateway. If `getUsage()` returns `null`, the node is flagged `metering_mode = unsupported` and the console shows the honesty badge.

## 9. API architecture

- **Base path:** `/api/v1`
- **Auth:** session cookie (browser) **or** `Authorization: Bearer hzp_live_…` (API key, programmatic)
- **Format:** JSON; errors use `{ error: { code, message, details? } }`
- **Rate limiting:** Redis token bucket per identity + per IP; auth endpoints stricter (`RATE_LIMIT_AUTH_PER_MIN`)
- **Validation:** Zod schemas in `packages/contracts`, shared with the frontend
- **Versioning:** path-based (`/api/v1`); breaking changes bump version
- **OpenAPI:** generated from the Fastify route schemas → served at `/api/v1/openapi.json` and a Swagger UI at `/api/docs`

### Route groups (full list in `API.md`)
```
auth         /api/v1/auth/{register,login,logout,refresh,forgot,reset}
users        /api/v1/users/me, /api/v1/users/me/password
cdk          /api/v1/cdk/redeem, /api/v1/cdk/history
proxies      /api/v1/proxies, /api/v1/proxies/generate, /api/v1/proxies/{id}
usage        /api/v1/usage, /api/v1/usage/export
countries    /api/v1/countries, /api/v1/countries/{code}/nodes
referrals    /api/v1/referrals, /api/v1/referrals/ledger
api-keys     /api/v1/api-keys (CRUD + rotate)
telegram     /api/v1/telegram/webhook (Telegram → backend)
admin/*      /api/v1/admin/{users,nodes,cdk/batches,shops,traffic,bot,settings}
```

## 10. Telegram support architecture

```
Browser (widget)  ──POST /api/v1/telegram/message──►  Control Plane API
                                                            │
                                                            │ forwards as a
                                                            │ Telegram thread
                                                            ▼
                                                    Telegram Bot API
                                                            │
                                                            ▼
                                                    Support group (chat)
                                                            │ agent replies
                                                            ▼
                                                    Telegram Bot API
                                                            │ webhook
                                                            ▼
                       Browser (SSE/WS)  ◄── Control Plane API ◄── maps thread→conversation
```

- `Conversation` table maps `user_id ↔ telegram_thread_id`.
- Bot token stored encrypted (`TelegramConfig.bot_token_encrypted`); the browser widget only knows the bot's public username (for avatar display), never the token.
- Webhook validated via `X-Telegram-Bot-Api-Secret-Token` == `TELEGRAM_WEBHOOK_SECRET`.
- Realtime push to the browser via SSE (`/api/v1/telegram/stream`) — cheaper than WS for one-way message push.

## 11. Caching & queues

| Store | Use |
|---|---|
| Redis `session:{id}` | Session payload |
| Redis `cred:{id}` | Active credential → wallet_id, limits (gateway hot path) |
| Redis `wallet:{id}:remaining` | Real-time remaining bytes (gateway quota check) |
| Redis `counter:cred:{id}:{in,out}` | Live byte counters (flushed to Postgres by worker) |
| Redis `ratelimit:{bucket}` | Token-bucket rate limit |
| Redis `bot:conv:{user_id}` | Conversation state cache |
| BullMQ | Health checks, traffic aggregation, provider sync, webhook retry, email, telegram outbound |

## 12. Deployment topology

- `docker compose up -d` brings up: `web`, `api`, `worker`, `gateway`, `postgres`, `redis`.
- Each service has a healthcheck, restart policy, and explicit `depends_on` (healthy).
- Secrets via `.env` (dev) / Docker secrets / SSM (prod).
- The gateway exposes `8080` (HTTP proxy), `1080` (SOCKS5), `9090` (metrics).
- Postgres and Redis use named volumes for persistence.

## 13. Cross-cutting concerns

- **Observability:** structured logs (pino), Prometheus metrics from gateway + api, health endpoints.
- **Migrations:** forward-only SQL migrations in `packages/database/migrations`; seed in `packages/database/seed`.
- **Admin bootstrap:** `scripts/create-admin.ts` — prompts for email + password, creates `SUPER_ADMIN`. No hardcoded default admin password.
- **i18n:** English first; the frontend is structured for translation extraction in a later pass.
