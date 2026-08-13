# HaizhuProxy

> Premium global proxy distribution platform — CDK redemption, multi-country node extraction, real-time traffic metering, and a floating Telegram support widget.

HaizhuProxy is a commercial-grade proxy management and distribution system. Users register, purchase a CDK from an authorized external shop, redeem it in their console for traffic/node balance, then extract HTTP / HTTPS / SOCKS5 proxies by country — with live traffic metering, quota enforcement, and dynamic API access. Admins import nodes (or wire upstream providers via adapters), generate CDK batches, monitor traffic, and configure the Telegram support bot.

The system enforces a strict **Control Plane / Data Plane split**: business logic (auth, CDK, wallet, admin) runs in a Node.js / Fastify API, while actual proxy connections are forwarded and metered by a Go gateway. The gateway never touches PostgreSQL — it consults the Control Plane for credential verification and reports usage via Redis + an internal HTTP API.

> **Status:** Stages 0–8 complete (research, product architecture, design, frontend, backend, gateway, Telegram, integration, Docker). See `docs/acceptance/` for per-stage acceptance reports.

## 1. Architecture

```
                    ┌─────────────────────────────────────────────┐
                    │                   Browser                    │
                    │  Public site  •  User console  •  Admin      │
                    └───────────────┬───────────────┬─────────────┘
                                    │               │
                              HTTPS │        WSS/SSE│ (Telegram widget)
                                    ▼               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        Control Plane (Node.js)                       │
│  ┌────────────┐ ┌──────────┐ ┌─────────┐ ┌────────┐ ┌────────────┐ │
│  │ apps/web   │ │ apps/api │ │worker   │ │Postgres│ │  Redis     │ │
│  │ Next.js    │ │ Fastify  │ │jobs     │ │  16    │ │   7        │ │
│  └────────────┘ └────┬─────┘ └─────────┘ └────────┘ └─────┬──────┘ │
└───────────────────────┼───────────────────────────────────┼────────┘
                        │ /internal/* (shared secret)        │ counters
                        ▼                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     Proxy Data Plane (Go)                            │
│  apps/gateway — HTTP CONNECT + SOCKS5, traffic metering, quota kill  │
└───────────────────────┬─────────────────────────────────────────────┘
                        │ forward
                        ▼
                   Upstream proxies (imported nodes or Provider API)
```

### Repository layout

```
HaizhuProxy/
├── apps/
│   ├── web/        # Next.js 14 frontend (public site + user console + admin)
│   ├── api/        # Control Plane API (Node.js / Fastify)
│   ├── worker/     # Background jobs (health checks, traffic aggregation)
│   └── gateway/    # Proxy Data Plane (Go) — HTTP/SOCKS5 + metering + quota
├── packages/
│   ├── auth/       # argon2id hashing, JWT, RBAC helpers
│   ├── config/     # env loading, encryption-at-rest, safeEqual
│   ├── contracts/  # shared enums + zod schemas
│   ├── database/   # pg client, repositories, migrations, seed
│   ├── providers/  # ProxyProviderAdapter interface + registry + example
│   └── shared/     # id/secret generators, formatters
├── docker/         # Dockerfiles + entrypoint scripts
├── docs/acceptance/  # per-stage acceptance reports
├── scripts/        # create-admin.ts
├── .env.example
├── docker-compose.yml
├── DESIGN.md  PRODUCT.md  ARCHITECTURE.md  API.md  SECURITY.md
├── RESEARCH.md  DECISIONS.md
└── README.md
```

## 2. Features

**Users**
- Email + password registration (argon2id), optional invite code
- CDK redemption with idempotent, race-safe transactions
- Proxy generator: country → region → type → protocol → session → quantity
- HTTP / HTTPS / SOCKS5 endpoint extraction with copy/regenerate credentials
- Live traffic usage charts (today / 7d / 30d / total)
- API keys (create / rotate / revoke; plaintext shown once, only sha256 stored)
- Referral program with ledger-backed reward tracking
- Account security: password change, session management, login history

**Admins**
- Dashboard with users / nodes / traffic / CDK / API request metrics
- User management: search, disable, ban, reset password, role change, traffic adjustment (all audit-logged)
- Node management: manual add + bulk import (TXT/CSV/JSON) with preview & duplicate detection
- ProxyProviderAdapter integration for dynamic upstream API calls
- CDK batch generation (10 / 100 / 1000 / 10000) with product / traffic / country / protocol scope
- External store URL configuration (primary + backup, dynamic on all buy buttons)
- Telegram bot configuration (token / webhook secret / support chat / welcome / offline message)
- System settings, announcements, audit log viewer

**Infrastructure**
- Control Plane / Data Plane separation (Node.js vs Go)
- Real-time traffic metering via Redis HINCRBY, periodic aggregation to PostgreSQL
- Quota enforcement at the gateway — new connections rejected when wallet ≤ 0, live connections killed mid-stream
- Node health checks (TCP / auth / latency) with state machine (Healthy → Degraded → Offline → Disabled)
- RBAC: SUPER_ADMIN / ADMIN / SUPPORT / USER (backend-enforced, not just hidden UI)

## 3. Requirements

| Component | Version |
|---|---|
| Node.js | ≥ 20 (22+ recommended for `--experimental-strip-types`) |
| npm | ≥ 10 |
| Go | ≥ 1.22 (gateway only) |
| PostgreSQL | ≥ 14 (16 recommended) |
| Redis | ≥ 6 (7 recommended) |
| Docker | ≥ 24 (with Compose v2) — for containerized deployment |

## 4. Development

```bash
# Clone and install
git clone <repo-url> HaizhuProxy && cd HaizhuProxy
cp .env.example .env            # fill in real secrets
npm install                    # installs all workspaces

# Start Postgres + Redis (or use docker compose up postgres redis)
# Apply migrations + seed
npm run db:migrate
npm run db:seed                # optional sample data

# Create the first admin
npm run create-admin -- --email=admin@example.com
# (prompts for password, or set CREATE_ADMIN_PASSWORD env)

# Run each app in its own terminal
npm run dev:web                # http://localhost:3000
npm run dev:api                # http://localhost:4000
npm run dev:worker             # background jobs
npm run dev:gateway            # proxy ports 8080/1080, metrics 9090
```

### Useful npm scripts

| Script | What it does |
|---|---|
| `npm run build:web` | Production Next.js build |
| `npm run build:gateway` | Compile Go gateway to `dist/gateway` |
| `npm run typecheck` | tsc --noEmit across web/api/worker |
| `npm run lint:web` / `lint:api` | ESLint |
| `npm run test:gateway` | Go unit tests (meter, quota, fake redis) |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run db:migrate:status` | Show applied / pending migrations |
| `npm run db:seed` | Insert sample countries / products |
| `npm run create-admin` | Bootstrap a SUPER_ADMIN user |
| `npm run docker:build` | Build all Docker images |
| `npm run docker:up` | `docker compose up -d` |
| `npm run docker:logs` | Tail all service logs |

## 5. Environment variables

See `.env.example` for the full list with placeholders. Critical ones:

| Var | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `SESSION_SECRET` | 64-byte base64 random; signs session cookies |
| `GATEWAY_SHARED_SECRET` | Bearer token the Go gateway uses to call `/internal/*` |
| `CONFIG_ENCRYPTION_KEY` | 32-byte hex key for encrypting Telegram token etc. at rest |
| `TELEGRAM_BOT_TOKEN` | From @BotFather (encrypted before DB storage) |
| `TELEGRAM_WEBHOOK_SECRET` | Validates inbound Telegram webhook signatures |
| `TELEGRAM_SUPPORT_CHAT_ID` | Group/chat where user messages are forwarded |
| `NEXT_PUBLIC_API_BASE_URL` | Public URL of the Control Plane API |
| `REQUIRE_INVITE_CODE` | `true` to require a referral on registration |

Generate strong secrets:
```bash
openssl rand -base64 64     # SESSION_SECRET
openssl rand -hex 32        # CONFIG_ENCRYPTION_KEY
openssl rand -hex 24        # GATEWAY_SHARED_SECRET, TELEGRAM_WEBHOOK_SECRET
```

## 6. Database

PostgreSQL is the source of truth for all correctness-critical state: users, sessions, wallets, CDK, redemptions, proxy endpoints, credentials, audit logs.

- **Migrations** live in `packages/database/migrations/` and are forward-only. Each is wrapped in a transaction with a `schema_migrations` ledger.
- **ERD**: see `ARCHITECTURE.md` §5 for the full Mermaid diagram covering 25+ tables (User, Role, Session, Referral, ReferralLedger, Product, Country, ProxyNode, ProxyProvider, ProxyEndpoint, ProxyCredential, TrafficWallet, TrafficLedger, TrafficUsage, CDK, CDKBatch, CDKRedemption, ApiKey, StoreConfig, TelegramConfig, Conversation, Message, SystemSetting, AuditLog, LoginHistory, Announcement).
- **Seed** (`npm run db:seed`) inserts reference countries + product templates.

Run migrations:
```bash
npm run db:migrate           # apply pending
npm run db:migrate:status    # show status
```

## 7. Redis

Redis is used for:
- **Session cache** (rate-limit counters, brute-force lockouts)
- **Traffic counters** — `haizhu:meter:user:{id}:current` / `haizhu:meter:endpoint:{id}:current` hashes, incremented via `HINCRBY` on every proxied chunk
- **Live connection counters** — `haizhu:meter:conns:{userId}` string
- **Hourly buckets** — `haizhu:meter:bucket:{YYYYMMDDHH}` for aggregation
- **Rate limiting** — `@fastify/rate-limit` with Redis store
- **Credential cache** — short-TTL cache of verified proxy credentials

The Go gateway writes counters; the Node.js worker drains them every `GATEWAY_FLUSH_INTERVAL_MS` (default 5s) and reconciles into `traffic_ledger` + `traffic_usage` via the Control Plane's `/internal/usage/record` endpoint.

## 8. Telegram support widget

A floating Telegram-style widget on every page opens an in-site chat (not a redirect to Telegram).

```
Browser ──HTTP──▶ Control Plane ──Bot API──▶ Telegram Support Group
Browser ◀──SSE── Control Plane ◀──Webhook── Telegram
```

- **User ↔ Conversation ↔ Telegram thread** mapping is persisted in the `conversations` + `messages` tables.
- The **Bot Token never reaches the frontend** — it's encrypted at rest with `CONFIG_ENCRYPTION_KEY` and only the backend signs Bot API calls.
- Admins configure the bot under `/admin/bot`: token, webhook secret, support chat ID, welcome message, offline message, enabled toggle.
- The webhook URL is `{PUBLIC_BASE}/api/v1/telegram/webhook` and is validated against `TELEGRAM_WEBHOOK_SECRET`.

## 9. Proxy gateway

`apps/gateway` (Go) is the Proxy Data Plane. It listens on:
- `:8080` — HTTP proxy (with `CONNECT` for HTTPS tunnels)
- `:1080` — SOCKS5 (RFC 1928 + user/pass auth RFC 1929)
- `:9090` — Prometheus metrics + `/healthz`

**Auth flow**: client sends `user:pass` → gateway calls `POST /internal/credentials/verify` (cached 5s) → on success, the Control Plane returns `{endpointId, userId, trafficLimitBytes, userRemainingBytes, status}`.

**Metering**: every io.Copy chunk calls `Meter.AddBytes()` which pipelines `HINCRBY` into Redis for user + endpoint + hourly bucket.

**Quota**: before opening a new upstream connection, `QuotaEnforcer.CheckPermission()` rejects if `userRemaining ≤ 0` or connection limit exceeded. For live connections, a watchdog calls `ShouldKill()` every flush interval and closes both sides when quota is exhausted.

Build & run locally:
```bash
npm run build:gateway
GATEWAY_SHARED_SECRET=... ./dist/gateway
```

## 10. Provider adapter

`packages/providers` defines the `ProxyProviderAdapter` interface so any upstream proxy vendor can be integrated without touching business code:

```ts
abstract class ProxyProviderAdapter {
  authenticate(): Promise<void>
  listProducts(): Promise<ProviderProduct[]>
  listCountries(): Promise<ProviderCountry[]>
  fetchNodes(filter): Promise<ProviderNode[]>
  createEndpoint(opts): Promise<ProviderEndpoint>
  getUsage(endpointId): Promise<ProviderUsage>
  checkHealth(nodeId): Promise<HealthStatus>
  revoke(endpointId): Promise<void>
}
```

Register a new provider in `packages/providers/src/registry.ts`. The admin UI calls these via the Control Plane; adapters enforce SSRF guards (no private IP ranges) per `SECURITY.md` §2.4.

For third-party direct-connect nodes (`IP:PORT:USER:PASS`) where the gateway cannot meter traffic, the admin marks the node `Traffic Metering Unsupported` and the dashboard honestly shows "usage unavailable" rather than fabricating numbers.

## 11. Docker deployment

The fastest path to a running stack:

```bash
cp .env.example .env
# Edit .env — set real DATABASE_PASSWORD, SESSION_SECRET,
# GATEWAY_SHARED_SECRET, CONFIG_ENCRYPTION_KEY at minimum.

docker compose up -d            # builds + starts all 6 services
docker compose logs -f api      # tail API logs

# Bootstrap the first admin (one-time):
docker compose exec api node --experimental-strip-types scripts/create-admin.ts \
  --email=admin@example.com
```

Services exposed on the host:

| Port | Service |
|---|---|
| 3000 | web (Next.js) |
| 4000 | api (Fastify Control Plane) |
| 8080 | gateway HTTP proxy |
| 1080 | gateway SOCKS5 proxy |
| 9090 | gateway Prometheus metrics |
| 5432 | postgres (omit from prod by editing compose) |
| 6379 | redis (omit from prod by editing compose) |

The API container's entrypoint (`docker/entrypoint.api.sh`) waits for Postgres, runs migrations, then starts the server — so `docker compose up` is sufficient for a greenfield deploy.

Healthchecks are configured on postgres, redis, api, gateway, and web; restart policy is `unless-stopped` everywhere.

## 12. API

All public endpoints are under `/api/v1`. The Control Plane also exposes internal endpoints under `/internal/*` (gateway-only, bearer-auth with `GATEWAY_SHARED_SECRET`).

- **OpenAPI / Swagger UI**: `http://localhost:4000/docs` (via `@fastify/swagger`)
- **Full reference**: `API.md`

Key endpoints:

```
POST /api/v1/auth/register        POST /api/v1/auth/login
POST /api/v1/cdk/redeem           GET  /api/v1/proxies
POST /api/v1/proxies/generate     GET  /api/v1/usage
GET  /api/v1/countries            GET  /api/v1/referrals
GET  /api/v1/api-keys             POST /api/v1/api-keys
GET  /api/v1/admin/users          GET  /api/v1/admin/nodes
POST /api/v1/admin/nodes/import   POST /api/v1/admin/cdk/batches
GET  /api/v1/admin/dashboard      PATCH /api/v1/admin/settings
```

## 13. Admin

The admin console is at `/admin` and is protected by RBAC (`SUPER_ADMIN`, `ADMIN`, `SUPPORT`). The first admin is created via `npm run create-admin` (or `docker compose exec api ...`). Subsequent admins are promoted from the user management screen.

**All admin mutations write to `audit_log`** with actor, action, target, before/after diff, and IP. Critical actions (role change, traffic adjustment, password reset, CDK generation) are highlighted in the audit log viewer.

## 14. Testing

| Layer | Command | Coverage |
|---|---|---|
| Gateway unit (Go) | `npm run test:gateway` | meter, quota, fake redis — 20 tests |
| Web typecheck | `npm run typecheck:web` | tsc --noEmit |
| API typecheck | `npm run typecheck:api` | tsc --noEmit |
| Web lint | `npm run lint:web` | next lint |
| Web build | `npm run build:web` | next build |

The Go gateway tests use an in-memory fake Redis implementation (`fake_redis_test.go`) so they run in <1s without any external dependencies. They cover:
- `AddBytes` accumulation (user + endpoint + bucket)
- Connection counter inc/dec with clamp-to-zero
- Request counter
- Snapshot reads
- `DrainAndReport` happy path / no-op on zero / error propagation (hashes preserved for retry)
- `CheckPermission` allow / reject exhausted / reject inactive / connection limit
- `Snapshot` live-used adds to baseline / clamps remaining at zero
- `ShouldKill` triggers when exhausted / fails open on nil verify
- `Invalidate` cache drop

## 15. Production checklist

- [ ] Set all `CHANGE_ME` placeholders in `.env` to strong random values
- [ ] Use a managed Postgres with daily backups; restrict app user to no `SUPERUSER`
- [ ] Use managed Redis with `maxmemory-policy allkeys-lru`
- [ ] Terminate TLS at a reverse proxy (Caddy / nginx / Cloudflare) in front of web + api
- [ ] Set `API_CORS_ORIGINS` to the exact public web origin(s)
- [ ] Rotate `GATEWAY_SHARED_SECRET` and `CONFIG_ENCRYPTION_KEY` periodically (rotation requires re-encrypting Telegram config)
- [ ] Run `npm run create-admin` once, then disable the script's access in prod
- [ ] Enable Prometheus scraping of `gateway:9090/metrics`
- [ ] Configure the Telegram webhook: `POST https://api.telegram.org/bot<TOKEN>/setWebhook?url={PUBLIC}/api/v1/telegram/webhook&secret_token={WEBHOOK_SECRET}`
- [ ] Set up log shipping (pino → Loki / CloudWatch)
- [ ] Review `SECURITY.md` and run the audit log + rate-limit smoke tests

## 16. Security

See `SECURITY.md` for the full threat model. Highlights:

- **Passwords**: argon2id (never MD5/SHA1, never plaintext)
- **Cookies**: `HttpOnly; Secure; SameSite=Lax` (Strict on admin)
- **CSRF**: SameSite + custom header + Origin/Referer check
- **SSRF**: Provider adapters block private IP ranges (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, ::1, fc00::/7)
- **API keys**: only `sha256(key)` + first-8-chars prefix stored; plaintext shown once at creation
- **Telegram token**: AES-256-GCM encrypted at rest, never sent to frontend, masked in logs
- **RBAC**: enforced in backend middleware, not just hidden UI buttons
- **IDOR**: all `/{id}` routes verify `resource.userId === req.user.id`
- **Rate limiting**: per-IP and per-account on auth; Redis-backed
- **Audit log**: append-only, covers all admin mutations + sensitive user actions
- **Secrets**: `.env.example` has placeholders only; no real secrets in source

## Documentation index

- `RESEARCH.md` — competitor & open-source analysis
- `PRODUCT.md` — product positioning, user journeys, business flows
- `ARCHITECTURE.md` — system architecture, Control/Data Plane split, ERD, API design
- `DESIGN.md` — design system, tokens, components, motion
- `DECISIONS.md` — engineering decisions & rationale
- `SECURITY.md` — threat model & security controls
- `API.md` — API contract reference
- `docs/acceptance/STAGE-*.md` — per-stage acceptance reports

## License

Proprietary. See `LICENSE` (to be added).
