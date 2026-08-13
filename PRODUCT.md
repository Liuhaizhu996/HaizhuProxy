# PRODUCT.md — Product Definition

> What HaizhuProxy is, who it serves, and how the business flows work. This is the source of truth for product scope. Implementation detail lives in `ARCHITECTURE.md`; visual rules in `DESIGN.md`.

## 1. Product positioning

**HaizhuProxy** is a premium global proxy distribution platform. It is **not** a payment processor and **not** a raw IP farm — it is the settlement, distribution, and metering layer between external CDK shops and a multi-country proxy network.

- **Category:** Proxy IP distribution SaaS (CDK redemption + node management + traffic metering).
- **Positioning statement:** _"Global proxy infrastructure, built for scale. Buy a CDK anywhere, redeem it here, route traffic through 195+ countries with real-time metering."_
- **Compliance stance:** Legal network infrastructure for public data collection, SEO, market research, ad verification, testing, automation, cross-region app testing, and enterprise networking. Abuse, fraud, and attack use cases are explicitly prohibited (`SECURITY.md` §8).

## 2. User types & personas

| Persona | Role | Primary job |
|---|---|---|
| Data engineer | `USER` | Scrape public data at scale with rotating residential IPs |
| Growth / SEO lead | `USER` | Track SERPs & competitor ads across regions |
| Indie developer | `USER` | Get a SOCKS5 endpoint in 2 clicks for a side project |
| Reseller / team lead | `USER` | Allocate traffic across sub-credentials, invite teammates |
| Platform operator | `SUPER_ADMIN` / `ADMIN` | Import nodes, generate CDKs, manage shops, monitor traffic |
| Support agent | `SUPPORT` | Answer user questions via the Telegram widget |
| (future) Finance | `FINANCE` | Reconcile CDK batches with shop revenue |
| (future) Node manager | `NODE_MANAGER` | Manage nodes & provider adapters only |

## 3. RBAC permission model

Roles are enforced **server-side** in the Control Plane API. Hiding a frontend button is **not** authorization.

| Role | Scope |
|---|---|
| `USER` | Own account, own credentials, own CDK redemptions, own referrals, own API keys |
| `SUPPORT` | `USER` + read user accounts + send Telegram replies (no balance changes) |
| `NODE_MANAGER` | `USER` + manage nodes & provider adapters (no user/balance changes) |
| `FINANCE` | `USER` + CDK batches + shop config + read traffic ledgers |
| `ADMIN` | Everything except destroying the platform |
| `SUPER_ADMIN` | Everything, including role assignment & system settings |

Every privileged action emits an `AuditLog` entry (actor, action, target, diff, ip, ts).

## 4. Product structure (proxy inventory)

```
ProductType (catalog)
├── Residential Proxy        — rotating real-ISP IPs, billed by traffic ($/GB)
├── Static ISP               — dedicated ISP IPs, billed by IP ($/IP/day)
├── Datacenter Proxy         — DC IPs, billed by traffic or IP
├── Rotating Proxy           — high-rotation pool, billed by traffic
├── Dedicated Proxy          — exclusive IP, billed by IP + time
└── Traffic Package          — top-up grant, protocol-agnostic
```

Each `Product` has a `grantType` ∈ {`traffic`, `ip`, `port_days`, `bandwidth`} and a `grantValue`. CDKs reference a Product, so a redeemed CDK credits the user's wallet with the right kind of balance.

## 5. User journey — the closed loop

```
1. Visit HaizhuProxy → land on marketing site
2. Register (/register) — optional invitation code binds referrer
3. Console redirects to authorized external shop (admin-configured URL)
4. Purchase CDK at the external shop
5. Return to HaizhuProxy → /dashboard/redeem → paste CDK
6. CDK redemption (transactional, idempotent) credits TrafficWallet
7. /dashboard/nodes or /dashboard/generator → pick country/type/protocol
8. Extract credentials (user:pass@host:port) or hit the dynamic API
9. Traffic routes: Client → Gateway → Node → Internet
10. Gateway meters bytes, decrements wallet, enforces quota
11. Wallet exhausted → new connections hard-stopped
12. Repeat 3–11; invite friends at /dashboard/invite for bonus traffic
```

## 6. Core business flows

### 6.1 CDK flow (redemption)
```
Admin generates batch → CDK rows (status=unused, batch, expiresAt)
User submits code → API:
  BEGIN TX
    SELECT cdk ... FOR UPDATE              -- row lock, prevents race
    IF status != unused → 409 conflict
    IF expiresAt < now → mark expired, 410
    INSERT CDKRedemption(cdkId, userId)
    UPDATE cdk SET status='redeemed', usedBy, usedAt
    CREDIT TrafficWallet (grantType, grantValue)  -- via TrafficLedger
    IF referrer exists AND first redemption → credit referrer (ReferralLedger)
  COMMIT
```
**Guarantees:** idempotent (unique constraint on `CDKRedemption(cdkId)`), concurrency-safe (`FOR UPDATE`), audited, ledger-backed (never mutate balance without a ledger row).

### 6.2 Invitation flow
```
User A shares referral code → User B registers with ?ref=CODE
On B's first successful CDK redemption:
  - Credit B's wallet (welcome bonus, configurable)
  - Credit A's wallet (referrer reward, configurable)
  - Write ReferralLedger rows for both
  - Mark Referral.converted=true, convertedAt
```
Configurable via `SystemSetting`: `referral.require_invite_code`, `referral.reward_traffic_bytes`, `referral.reward_credit`, `referral.max_invitations`, `referral.enabled`.

### 6.3 Node redemption / endpoint generation
```
User selects country, type, protocol, session mode, quantity
→ Control Plane issues ProxyCredential (username, password, endpoint)
→ Credential binds to a node (or pool) + wallet + expiry
→ User connects via:
   - Managed Gateway:  user:pass@gateway.haizhu:8080  (we meter)
   - Direct node:       user:pass@node.host:port        (see §6.5)
```

### 6.4 Traffic lifecycle (the critical loop)
```
connection open → Gateway authenticates credential →
  check wallet.remaining > 0 (else 401/429) →
  forward to node → count bytes (in/out) →
  HINCRBY Redis counter (real-time, sub-second) →
  periodically flush to TrafficUsage + TrafficSnapshot (Postgres) →
  decrement wallet.remaining via TrafficLedger →
  if remaining ≤ 0 → reject all new connections (existing drain or hard-stop per config)
```
Counters are **not** the source of truth — the `TrafficLedger` is. Counters are a fast approximation; reconciliation jobs correct drift.

### 6.5 Provider / metering modes (honesty model)
Every node carries a `meteringMode`:
- **`managed_gateway`** — user connects to HaizhuProxy Gateway; we authenticate, forward, meter, enforce. **Recommended.** Full accuracy.
- **`provider_metering`** — user connects to the third-party node directly, but the upstream provider exposes a Usage API; we sync via the `ProxyProviderAdapter` on a schedule. Accuracy = provider's accuracy, lagged.
- **`unsupported`** — direct-connect third-party with no Usage API. HaizhuProxy **cannot** meter. The console shows a `Traffic Metering Unsupported` badge and **does not** display fabricated stats. Quota enforcement is not possible for these nodes; this is documented to the user.

### 6.6 API call flow (dynamic API)
```
Client holds API key (hzp_live_…) →
  GET /api/v1/proxies/generate?country=US&protocol=SOCKS5 →
  API verifies key (hashed in DB; plaintext shown ONCE at creation) →
  API checks rate limit + wallet balance →
  returns credential + endpoint →
  subsequent proxy traffic metered as §6.4
```

### 6.7 Telegram support flow
```
User clicks floating widget → message →
  Backend creates/resumes Conversation(user) →
  Backend forwards to Telegram support group as a thread →
  Support agent replies in Telegram →
  Telegram webhook → Backend maps thread→conversation →
  Backend pushes message to browser via SSE/WebSocket →
  Widget renders message, increments unread badge
```
Bot token never reaches the browser. Webhook signature validated by `TELEGRAM_WEBHOOK_SECRET`.

## 7. User vs Admin capability matrix

| Capability | USER | SUPPORT | NODE_MANAGER | FINANCE | ADMIN | SUPER_ADMIN |
|---|---|---|---|---|---|---|
| Register / login / manage own account | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Redeem CDK | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Generate proxy / use API | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| View own traffic / referrals / keys | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| View other users' accounts | ❌ | read | ❌ | ❌ | ✅ | ✅ |
| Send Telegram replies | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ |
| Adjust user traffic balance | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Ban / suspend / reset password | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Import / manage nodes | ❌ | ❌ | ✅ | ❌ | ✅ | ✅ |
| Configure provider adapters | ❌ | ❌ | ✅ | ❌ | ✅ | ✅ |
| Generate CDK batches | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Configure shops | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Configure Telegram bot | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Assign roles / system settings | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

## 8. Out of scope (this release)

- In-platform payment processing (we use external shops + CDK)
- Mobile native apps (web is responsive)
- A custom proxy protocol SDK (standard HTTP/SOCKS only)
- Real-time kernel-level packet inspection

These may be revisited; they are explicitly deferred, not silently missing.
