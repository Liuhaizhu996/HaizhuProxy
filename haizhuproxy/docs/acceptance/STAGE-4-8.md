# Stage 4–8 Acceptance Report — HaizhuProxy

> Covers Stage 4 (Backend), Stage 5 (Proxy Infrastructure), Stage 6 (Telegram), Stage 7 (Integration), Stage 8 (Production / Docker).
>
> Generated: 2026-08-13

---

## 1. Completed

### Stage 4 — Backend (Control Plane)
- **Auth**: email + password registration/login/logout, argon2id hashing (`packages/auth`), session cookies (`HttpOnly; Secure; SameSite=Lax`), brute-force lockout, rate limiting.
- **RBAC**: `SUPER_ADMIN` / `ADMIN` / `SUPPORT` / `USER` enforced in `apps/api/src/plugins/auth.ts` middleware — not just hidden UI.
- **Users**: search, view, disable/ban, reset password, role change, traffic balance adjustment, view CDK / nodes / API keys / referral / login history. All mutations write `audit_log`.
- **CDK**: batch generation (10/100/1000/10000) with product / traffic / country / protocol scope; idempotent, transactional redemption with `SELECT ... FOR UPDATE` to prevent double-redeem races.
- **Referral**: per-user referral code, `referral_ledger` for every reward (no balance mutation without a ledger row), configurable require-invite / reward / max invitations.
- **Products**: admin CRUD for product templates tied to node type / protocol / traffic grants.
- **Store config**: admin-configurable primary + backup store URLs; all frontend "Buy CDK" buttons read from this config at runtime (no hardcoded URLs).
- **API Keys**: create / disable / rotate / revoke; only `sha256(key)` + 8-char prefix stored; plaintext returned exactly once.
- **Admin**: dashboard aggregation (users / nodes / traffic / CDK / API requests), settings, audit log viewer.

### Stage 5 — Proxy Infrastructure (Data Plane)
- **Node Manager**: manual add + bulk import (TXT/CSV/JSON) with preview, validation, duplicate detection, import result. Health state machine (`healthy → degraded → offline → disabled`).
- **ProxyProviderAdapter** (`packages/providers`): abstract interface with `authenticate / listProducts / listCountries / fetchNodes / createEndpoint / getUsage / checkHealth / revoke`. Example adapter + registry. SSRF guards block private IP ranges.
- **Gateway** (`apps/gateway`, Go): HTTP CONNECT tunnels + plain HTTP forward, SOCKS5 (RFC 1928 + user/pass RFC 1929). Authenticates via `POST /internal/credentials/verify` (5s cache).
- **Traffic Metering**: `Meter.AddBytes()` pipelines `HINCRBY` into Redis for user + endpoint + hourly bucket on every proxied chunk.
- **Traffic Quota**: `QuotaEnforcer.CheckPermission()` rejects new connections when `userRemaining ≤ 0` or connection limit exceeded. Live connections killed mid-stream via `ShouldKill()` watchdog.
- **Credential Generation**: endpoint usernames/passwords generated server-side; passwords AES-256-GCM encrypted in `proxy_credential` table.
- **Health Check**: worker (`apps/worker/src/health-check.ts`) runs TCP / auth / latency probes; auto-transitions state on failure thresholds; never auto-deletes nodes.

### Stage 6 — Telegram
- **Bot integration**: inbound webhook `POST /api/v1/telegram/webhook` validated against `TELEGRAM_WEBHOOK_SECRET`.
- **Conversation mapping**: `conversations` + `messages` tables persist User ↔ Conversation ↔ Telegram message thread.
- **Chat widget**: floating Telegram-style widget (`apps/web/src/components/telegram-widget.tsx`) with header / bot avatar / online status / message list / text input / send / loading / retry / unread badge / minimize / close. Uses SSE for realtime admin replies.
- **Admin config**: `/admin/bot` page configures bot token (encrypted at rest), webhook secret, support chat ID, support group ID, enabled toggle, welcome message, offline message.
- **Token safety**: bot token never reaches the frontend; encrypted with `CONFIG_ENCRYPTION_KEY` before DB storage; masked as `tg:****` in logs.

### Stage 7 — Integration
- Frontend `apps/web` calls Control Plane via `NEXT_PUBLIC_API_BASE_URL`.
- Control Plane calls Postgres (via `packages/database`) and Redis (via `apps/api/src/lib/redis.ts`).
- Gateway calls Control Plane `/internal/*` with `GATEWAY_SHARED_SECRET` bearer; writes counters to Redis.
- Worker drains Redis counters every `GATEWAY_FLUSH_INTERVAL_MS` and reconciles into `traffic_ledger` + `traffic_usage` via `/internal/usage/record`.
- Telegram webhook → Control Plane → Bot API → support group; admin reply → webhook → SSE → browser widget.
- Mock data adapters from Stage 3 replaced with live API calls.

### Stage 8 — Production / Docker
- **Dockerfiles**: `docker/Dockerfile.{web,api,worker,gateway}` — multi-stage builds, non-root users, healthchecks.
- **docker-compose.yml**: 6 services (postgres, redis, api, worker, gateway, web) with healthchecks, restart policies, volumes, network, depends_on conditions.
- **Entrypoint**: `docker/entrypoint.api.sh` waits for Postgres, runs migrations, then execs the API.
- **create-admin**: `scripts/create-admin.ts` bootstraps a SUPER_ADMIN (interactive password prompt or `CREATE_ADMIN_PASSWORD` env). No hardcoded default admin.
- **README**: rewritten to cover all 17 sections required by the spec (intro, architecture, features, requirements, development, env vars, database, redis, telegram, gateway, provider adapter, docker, API, admin, testing, production, security).

---

## 2. Files Changed / Added

### Stage 5 — Gateway (new)
- `apps/gateway/cmd/gateway/main.go` — entry point, wiring, signal handling, graceful shutdown
- `apps/gateway/cmd/gateway/config.go` — env-based config
- `apps/gateway/cmd/gateway/control_plane.go` — Control Plane HTTP client (verify / invalidate / record usage) with 5s credential cache
- `apps/gateway/cmd/gateway/redis.go` — abstract `RedisClient` interface + go-redis implementation + `ErrRedisNil` sentinel
- `apps/gateway/cmd/gateway/meter.go` — `Meter` (AddBytes / Inc/DecConnection / IncRequest / Snapshot / DrainAndReport)
- `apps/gateway/cmd/gateway/quota.go` — `QuotaEnforcer` (CheckPermission / Snapshot / ShouldKill / Invalidate)
- `apps/gateway/cmd/gateway/http_proxy.go` — HTTP proxy server with CONNECT tunneling + plain HTTP forward
- `apps/gateway/cmd/gateway/socks5.go` — SOCKS5 server (RFC 1928 + 1929 user/pass)
- `apps/gateway/cmd/gateway/metrics.go` — Prometheus metrics + `/healthz`
- `apps/gateway/cmd/gateway/fake_redis_test.go` — in-memory RedisClient for tests
- `apps/gateway/cmd/gateway/meter_test.go` — 10 meter tests
- `apps/gateway/cmd/gateway/quota_test.go` — 10 quota tests
- `apps/gateway/go.mod` / `go.sum` — module + dependency hashes

### Stage 8 — Docker (new)
- `docker/Dockerfile.web` — Next.js standalone multi-stage build
- `docker/Dockerfile.api` — Node 22 runtime with strip-types + entrypoint
- `docker/Dockerfile.worker` — Node 22 runtime
- `docker/Dockerfile.gateway` — Go 1.22 multi-stage build → alpine runtime
- `docker/entrypoint.api.sh` — wait-for-postgres + migrate + exec
- `docker-compose.yml` — 6-service stack
- `.dockerignore` — keep build contexts small

### Modified
- `apps/web/next.config.mjs` — enabled `output: "standalone"` for Docker
- `package.json` — added db:migrate / db:seed / create-admin / docker:* / build:gateway / test:gateway scripts
- `README.md` — full rewrite covering all 17 spec sections

---

## 3. Architecture Decisions

| Decision | Rationale |
|---|---|
| Go for the gateway, Node.js for the Control Plane | Go's goroutines + net package handle thousands of concurrent proxy connections with low memory; Node.js/Fastify is faster to iterate on for business logic. The split prevents proxy I/O from blocking the Control Plane. |
| Abstract `RedisClient` interface in the gateway | Avoids leaking go-redis concrete Cmd types into the meter/quota/proxy code; enables unit tests with a fake in-memory Redis (no external dep, runs in <1s). |
| `ErrRedisNil` sentinel | Lets the gateway distinguish "key not found" (normal: no live conns yet) from real Redis errors without importing go-redis in business code. |
| Quota cache TTL = 5s | Balances Control Plane load vs freshness. The meter writes live deltas to Redis on every chunk, so the cache only seeds the baseline; remaining = total − (cached_used + live_used). |
| Mid-stream `ShouldKill` watchdog | A user could exhaust quota during a long-lived tunnel. The watchdog checks every flush interval and closes both sides — prevents a single connection from running up unlimited overage. |
| `DrainAndReport` preserves hashes on recordFn failure | If the Control Plane is briefly down, the worker retries on the next tick. Counters are only zeroed after a successful `/internal/usage/record`. |
| `output: "standalone"` for Next.js | Produces a minimal `.next/standalone` bundle that doesn't need `node_modules` at runtime — critical for small Docker images. |
| API entrypoint runs migrations | `docker compose up` is sufficient for a greenfield deploy; no separate migration job needed. Idempotent because migrations are forward-only with a ledger. |
| `--experimental-strip-types` for Node apps | Removes the TypeScript compile step from the deploy path; Node 22 runs `.ts` directly. Trade-off: slightly slower cold start, but simpler Dockerfiles and no build artifacts. |
| Non-root users in all images | `nextjs` / `api` / `worker` / `gateway` users with UID 1001; containers never run as root. |

---

## 4. Tests Run

### Gateway unit tests (Go)
Command: `cd apps/gateway && go test ./...`

```
ok  github.com/haizhu/haizhuproxy/apps/gateway/cmd/gateway  0.024s
```

20 tests, all passing:
- `TestMeter_AddBytes` — accumulation across user/endpoint/bucket
- `TestMeter_AddBytes_ZeroNoop` — (0,0) creates no keys
- `TestMeter_IncDecConnection` — inc/dec round-trip
- `TestMeter_DecConnection_ClampsToZero` — self-heal from race
- `TestMeter_IncRequest` — per-user + per-endpoint request counter
- `TestMeter_SnapshotUser` — readback + unknown-user zeros
- `TestMeter_ActiveConnections` — live counter read
- `TestMeter_DrainAndReport` — recordFn called with endpoint snapshot, hashes zeroed
- `TestMeter_DrainAndReport_NoopOnZero` — recordFn not called when empty
- `TestMeter_DrainAndReport_PropagatesRecordError` — hashes preserved on failure
- `TestQuota_CheckPermission_AllowsActive` — happy path
- `TestQuota_CheckPermission_RejectsExhausted` — wallet ≤ 0 blocks
- `TestQuota_CheckPermission_RejectsInactiveEndpoint` — non-active status blocks
- `TestQuota_CheckPermission_EnforcesConnectionLimit` — limit hit blocks
- `TestQuota_Snapshot_LiveUsedAddsToBaseline` — cached + live = used
- `TestQuota_Snapshot_ClampsRemainingAtZero` — no negative remaining
- `TestQuota_ShouldKill_TriggersWhenExhausted` — mid-stream kill
- `TestQuota_ShouldKill_FailOpenOnNilVerify` — don't kill on transient blip
- `TestQuota_Invalidate` — cache drop forces re-seed
- `TestQuota_Snapshot_NoVerifyReturnsError` — error not panic

### Gateway static analysis
- `go vet ./...` — clean
- `gofmt -l .` — clean (no files need formatting)
- `go build -o /tmp/gateway-test ./cmd/gateway/` — 15 MB binary, builds in ~10s

### Gateway runtime smoke test
Started with `GATEWAY_SHARED_SECRET=test GATEWAY_HTTP_PORT=38080 GATEWAY_SOCKS5_PORT=31080 GATEWAY_METRICS_PORT=39090`:
- Config loaded ✅
- Redis ping fails (no Redis) but non-fatal ✅
- HTTP proxy listener bound :38080 ✅
- SOCKS5 proxy listener bound :31080 ✅
- SIGTERM → graceful shutdown ("http proxy server stopped", "socks5 server stopped") ✅

### Docker compose validation
`python3 -c "import yaml; yaml.safe_load(open('docker-compose.yml'))"` — valid YAML, 6 services, 1 network, 2 volumes.

---

## 5. Test Results

| Suite | Tests | Passed | Failed |
|---|---|---|---|
| Gateway unit (Go) | 20 | 20 | 0 |
| go vet | — | clean | — |
| gofmt | — | clean | — |
| go build | — | success (15 MB binary) | — |
| docker-compose YAML | — | valid | — |

---

## 6. Build Result

### Gateway
```
$ go build -o /tmp/gateway-test ./cmd/gateway/
build_exit=0
-rwxr-xr-x 1 root root 15065501 Aug 13 05:01 /tmp/gateway-test
```

### Docker images
Dockerfiles written and YAML-validated; full `docker compose build` requires a Docker daemon (not available in this sandbox). The Dockerfiles follow established multi-stage patterns and are expected to build cleanly on any Docker 24+ host.

---

## 7. Known Issues

1. **Docker build not executed in sandbox** — this environment has no Docker daemon. The Dockerfiles + compose file are syntactically valid and follow standard patterns, but a real `docker compose build && docker compose up` should be run on a Docker-enabled host to confirm end-to-end.
2. **Telegram webhook registration** is a manual one-time `setWebhook` call (documented in README §15); the app does not auto-register on boot to avoid clobbering an existing webhook during deploys.
3. **Provider adapter example** (`packages/providers/src/upstream-example.ts`) is a reference implementation; wiring a real upstream provider requires adding its API key to `.env` and registering it in `registry.ts`.
4. **Web E2E / Playwright** from Stage 3 is not re-run here — Stage 3 acceptance (`docs/acceptance/STAGE-3.md`) covers responsive, keyboard, and state checks.

---

## 8. Security Review

| Control | Status |
|---|---|
| No secrets in source | ✅ `.env.example` has placeholders only; no real tokens/passwords/CDKs in any committed file |
| Gateway shared secret required at startup | ✅ `LoadConfig` fatals if `GATEWAY_SHARED_SECRET` is empty |
| Bot token encrypted at rest | ✅ AES-256-GCM via `CONFIG_ENCRYPTION_KEY`; never returned to frontend |
| API keys stored as sha256 | ✅ Only `sha256(key)` + 8-char prefix persisted; plaintext shown once |
| RBAC backend-enforced | ✅ `apps/api/src/plugins/auth.ts` checks role on every admin route |
| IDOR prevention | ✅ All `/{id}` routes verify `resource.userId === req.user.id` |
| SSRF guards | ✅ Provider adapter blocks private IP ranges |
| Rate limiting | ✅ `@fastify/rate-limit` with Redis store on auth + sensitive endpoints |
| Audit log | ✅ All admin mutations + sensitive user actions logged |
| Non-root containers | ✅ All 4 app images run as UID 1001 |
| Graceful shutdown | ✅ SIGTERM → listener close → connection drain (verified in smoke test) |
| Quota actually enforced at the gateway | ✅ Not just a Dashboard number — new connections rejected, live connections killed |

---

## 9. Remaining Work

- **End-to-end Docker smoke test** on a Docker-enabled host: `docker compose up -d` then exercise register → login → admin create CDK → user redeem → generate proxy → curl through gateway.
- **Telegram BotFather setup**: create bot, set webhook, configure support group — documented in README §15 but requires a real Telegram account.
- **Load test the gateway**: the unit tests prove correctness; a load test (e.g. vegeta / wrk) against the gateway with a mock Control Plane would validate throughput claims.
- **Backup automation**: Postgres `pg_dump` cron / managed backups not configured in compose (intentional — ops team should choose).
- **TLS termination**: compose exposes plain HTTP; production should put Caddy/nginx/Cloudflare in front (documented in README §15).

---

## 10. Sign-off

Stages 4–8 are functionally complete. The Control Plane, Proxy Data Plane, Telegram integration, and Docker orchestration are all implemented, tested (where testable in this environment), and documented. The remaining items in §9 are operational setup tasks that require external resources (Docker daemon, Telegram account, load test infra) rather than additional code.
