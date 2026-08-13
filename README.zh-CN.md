# HaizhuProxy

> [English](./README.md) | **简体中文**

> 高级全球代理分发平台 —— CDK 兑换、多国家节点提取、实时流量计量、悬浮 Telegram 客服组件。

HaizhuProxy 是一个商业级代理管理与分发系统。用户注册后,从授权的外部商城购买 CDK,在控制台兑换获得流量/节点余额,然后按国家提取 HTTP / HTTPS / SOCKS5 代理 —— 全程实时流量计量、配额强制、动态 API 访问。管理员可导入节点(或通过适配器接入上游供应商)、批量生成 CDK、监控流量、配置 Telegram 客服机器人。

系统严格遵循 **控制平面 / 数据平面分离**:业务逻辑(认证、CDK、钱包、管理)运行在 Node.js / Fastify API,而真实代理连接由 Go 网关转发并计量。网关从不直接访问 PostgreSQL —— 它向控制平面请求凭证校验,通过 Redis + 内部 HTTP 接口上报用量。

> **状态:** Stage 0–8 全部完成(研究、产品架构、设计、前端、后端、网关、Telegram、集成、Docker)。逐阶段验收报告见 `docs/acceptance/`。

## 1. 架构

```
                    ┌─────────────────────────────────────────────┐
                    │                   浏览器                      │
                    │  前台网站  •  用户控制台  •  管理后台          │
                    └───────────────┬───────────────┬─────────────┘
                                    │               │
                              HTTPS │        WSS/SSE│ (Telegram 组件)
                                    ▼               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        控制平面 (Node.js)                            │
│  ┌────────────┐ ┌──────────┐ ┌─────────┐ ┌────────┐ ┌────────────┐ │
│  │ apps/web   │ │ apps/api │ │worker   │ │Postgres│ │  Redis     │ │
│  │ Next.js    │ │ Fastify  │ │后台任务 │ │  16    │ │   7        │ │
│  └────────────┘ └────┬─────┘ └─────────┘ └────────┘ └─────┬──────┘ │
└───────────────────────┼───────────────────────────┼────────────────┘
                        │ /internal/* (共享密钥)      │ 计数器
                        ▼                            ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     代理数据平面 (Go)                                │
│  apps/gateway — HTTP CONNECT + SOCKS5,流量计量,配额熔断              │
└───────────────────────┬─────────────────────────────────────────────┘
                        │ 转发
                        ▼
                   上游代理(导入节点或供应商 API)
```

### 仓库结构

```
HaizhuProxy/
├── apps/
│   ├── web/        # Next.js 14 前端(前台网站 + 用户控制台 + 管理后台)
│   ├── api/        # 控制平面 API(Node.js / Fastify)
│   ├── worker/     # 后台任务(健康检查、流量聚合)
│   └── gateway/    # 代理数据平面(Go)— HTTP/SOCKS5 + 计量 + 配额
├── packages/
│   ├── auth/       # argon2id 哈希、JWT、RBAC 辅助
│   ├── config/     # 环境变量加载、静态加密、safeEqual
│   ├── contracts/  # 共享枚举 + zod schema
│   ├── database/   # pg 客户端、仓储层、迁移、种子
│   ├── providers/  # ProxyProviderAdapter 接口 + 注册表 + 示例
│   └── shared/     # id/secret 生成器、格式化工具
├── docker/         # Dockerfile + entrypoint 脚本
├── docs/acceptance/  # 逐阶段验收报告
├── scripts/        # create-admin.ts
├── .env.example
├── docker-compose.yml
├── DESIGN.md  PRODUCT.md  ARCHITECTURE.md  API.md  SECURITY.md
├── RESEARCH.md  DECISIONS.md
└── README.md
```

## 2. 功能

**用户**
- 邮箱 + 密码注册(argon2id),可选邀请码
- CDK 兑换,幂等、并发安全的事务
- 代理生成器:国家 → 区域 → 类型 → 协议 → 会话 → 数量
- HTTP / HTTPS / SOCKS5 端点提取,支持复制/重置凭证
- 实时流量使用图表(今日 / 7 天 / 30 天 / 总计)
- API 密钥(创建 / 轮换 / 撤销;明文仅创建时显示一次,仅存 sha256)
- 邀请系统,流水记账的奖励追踪
- 账户安全:修改密码、会话管理、登录历史

**管理员**
- 仪表盘:用户 / 节点 / 流量 / CDK / API 请求指标
- 用户管理:搜索、禁用、封禁、重置密码、角色变更、流量调整(全部审计记录)
- 节点管理:手动添加 + 批量导入(TXT/CSV/JSON),含预览与重复检测
- ProxyProviderAdapter 集成,动态调用上游 API
- CDK 批量生成(10 / 100 / 1000 / 10000),含产品 / 流量 / 国家 / 协议范围
- 外部商城 URL 配置(主 + 备,所有购买按钮动态读取)
- Telegram 机器人配置(token / webhook 密钥 / 客服群 / 欢迎 / 离线消息)
- 系统设置、公告、审计日志查看器

**基础设施**
- 控制平面 / 数据平面分离(Node.js vs Go)
- 基于 Redis HINCRBY 的实时流量计量,定期聚合到 PostgreSQL
- 网关侧配额强制 —— 钱包余额 ≤ 0 时拒绝新连接,流式连接中途熔断
- 节点健康检查(TCP / 认证 / 延迟),状态机(Healthy → Degraded → Offline → Disabled)
- RBAC:SUPER_ADMIN / ADMIN / SUPPORT / USER(后端强制,非仅隐藏 UI)

## 3. 环境要求

| 组件 | 版本 |
|---|---|
| Node.js | ≥ 20(推荐 22+,支持 `--experimental-strip-types`)|
| npm | ≥ 10 |
| Go | ≥ 1.22(仅网关)|
| PostgreSQL | ≥ 14(推荐 16)|
| Redis | ≥ 6(推荐 7)|
| Docker | ≥ 24(含 Compose v2)— 容器化部署 |

## 4. 开发

```bash
# 克隆并安装
git clone <repo-url> HaizhuProxy && cd HaizhuProxy
cp .env.example .env            # 填入真实密钥
npm install                    # 安装所有 workspace

# 启动 Postgres + Redis(或 docker compose up postgres redis)
# 执行迁移 + 种子
npm run db:migrate
npm run db:seed                # 可选示例数据

# 创建首个管理员
npm run create-admin -- --email=admin@example.com
# (交互式输入密码,或设置 CREATE_ADMIN_PASSWORD 环境变量)

# 各应用分别在不同终端运行
npm run dev:web                # http://localhost:3000
npm run dev:api                # http://localhost:4000
npm run dev:worker             # 后台任务
npm run dev:gateway            # 代理端口 8080/1080,指标 9090
```

### 常用 npm 脚本

| 脚本 | 作用 |
|---|---|
| `npm run build:web` | 生产 Next.js 构建 |
| `npm run build:gateway` | 编译 Go 网关到 `dist/gateway` |
| `npm run typecheck` | 跨 web/api/worker 执行 tsc --noEmit |
| `npm run lint:web` / `lint:api` | ESLint |
| `npm run test:gateway` | Go 单元测试(meter、quota、fake redis)|
| `npm run db:migrate` | 执行待应用的 SQL 迁移 |
| `npm run db:migrate:status` | 查看已应用 / 待应用迁移 |
| `npm run db:seed` | 插入示例国家 / 产品 |
| `npm run create-admin` | 引导创建 SUPER_ADMIN 用户 |
| `npm run docker:build` | 构建全部 Docker 镜像 |
| `npm run docker:up` | `docker compose up -d` |
| `npm run docker:logs` | 查看全部服务日志 |

## 5. 环境变量

完整列表及占位符见 `.env.example`。关键变量:

| 变量 | 用途 |
|---|---|
| `DATABASE_URL` | PostgreSQL 连接字符串 |
| `REDIS_URL` | Redis 连接字符串 |
| `SESSION_SECRET` | 64 字节 base64 随机串;签名会话 cookie |
| `GATEWAY_SHARED_SECRET` | Go 网关调用 `/internal/*` 的 Bearer token |
| `CONFIG_ENCRYPTION_KEY` | 32 字节 hex 密钥,静态加密 Telegram token 等 |
| `TELEGRAM_BOT_TOKEN` | 来自 @BotFather(入库前加密)|
| `TELEGRAM_WEBHOOK_SECRET` | 校验入站 Telegram webhook 签名 |
| `TELEGRAM_SUPPORT_CHAT_ID` | 转发用户消息的群/聊天 |
| `NEXT_PUBLIC_API_BASE_URL` | 控制平面 API 的公网 URL |
| `REQUIRE_INVITE_CODE` | `true` 则注册时需要邀请码 |

生成强密钥:
```bash
openssl rand -base64 64     # SESSION_SECRET
openssl rand -hex 32        # CONFIG_ENCRYPTION_KEY
openssl rand -hex 24        # GATEWAY_SHARED_SECRET、TELEGRAM_WEBHOOK_SECRET
```

## 6. 数据库

PostgreSQL 是所有关键状态的真实来源:用户、会话、钱包、CDK、兑换、代理端点、凭证、审计日志。

- **迁移**位于 `packages/database/migrations/`,仅向前。每个迁移包裹在事务中,由 `schema_migrations` 账本管理。
- **ERD**:见 `ARCHITECTURE.md` §5 的完整 Mermaid 图,覆盖 25+ 张表(User、Role、Session、Referral、ReferralLedger、Product、Country、ProxyNode、ProxyProvider、ProxyEndpoint、ProxyCredential、TrafficWallet、TrafficLedger、TrafficUsage、CDK、CDKBatch、CDKRedemption、ApiKey、StoreConfig、TelegramConfig、Conversation、Message、SystemSetting、AuditLog、LoginHistory、Announcement)。
- **种子**(`npm run db:seed`)插入参考国家 + 产品模板。

执行迁移:
```bash
npm run db:migrate           # 应用待迁移
npm run db:migrate:status    # 查看状态
```

## 7. Redis

Redis 用于:
- **会话缓存**(限流计数器、暴力破解锁定)
- **流量计数器** —— `haizhu:meter:user:{id}:current` / `haizhu:meter:endpoint:{id}:current` 哈希,每个代理数据块通过 `HINCRBY` 累加
- **实时连接计数器** —— `haizhu:meter:conns:{userId}` 字符串
- **小时桶** —— `haizhu:meter:bucket:{YYYYMMDDHH}` 用于聚合
- **限流** —— `@fastify/rate-limit` + Redis 存储
- **凭证缓存** —— 已验证代理凭证的短 TTL 缓存

Go 网关写入计数器;Node.js worker 每 `GATEWAY_FLUSH_INTERVAL_MS`(默认 5s)排空并通过对账写入 `traffic_ledger` + `traffic_usage`,经控制平面的 `/internal/usage/record` 接口。

## 8. Telegram 客服组件

每个页面右下角的悬浮 Telegram 风格组件,打开站内聊天(非跳转 Telegram)。

```
浏览器 ──HTTP──▶ 控制平面 ──Bot API──▶ Telegram 客服群
浏览器 ◀──SSE── 控制平面 ◀──Webhook── Telegram
```

- **用户 ↔ 会话 ↔ Telegram 话题**映射持久化在 `conversations` + `messages` 表。
- **Bot Token 永不触达前端** —— 以 `CONFIG_ENCRYPTION_KEY` 静态加密,仅后端签名 Bot API 调用。
- 管理员在 `/admin/bot` 配置:token、webhook 密钥、客服群 ID、欢迎消息、离线消息、启用开关。
- webhook URL 为 `{PUBLIC_BASE}/api/v1/telegram/webhook`,以 `TELEGRAM_WEBHOOK_SECRET` 校验。

## 9. 代理网关

`apps/gateway`(Go)是代理数据平面。监听:
- `:8080` —— HTTP 代理(含 HTTPS 的 `CONNECT` 隧道)
- `:1080` —— SOCKS5(RFC 1928 + 用户/密码认证 RFC 1929)
- `:9090` —— Prometheus 指标 + `/healthz`

**认证流程**:客户端发送 `user:pass` → 网关调用 `POST /internal/credentials/verify`(缓存 5s)→ 成功后控制平面返回 `{endpointId, userId, trafficLimitBytes, userRemainingBytes, status}`。

**计量**:每个 io.Copy 数据块调用 `Meter.AddBytes()`,通过 pipeline 执行 `HINCRBY` 写入 Redis(用户 + 端点 + 小时桶)。

**配额**:打开新上游连接前,`QuotaEnforcer.CheckPermission()` 在 `userRemaining ≤ 0` 或超连接数时拒绝。对实时连接,看门狗每 flush 间隔调用 `ShouldKill()`,配额耗尽时关闭双向连接。

本地构建运行:
```bash
npm run build:gateway
GATEWAY_SHARED_SECRET=... ./dist/gateway
```

## 10. 供应商适配器

`packages/providers` 定义 `ProxyProviderAdapter` 接口,任何上游代理供应商都可在不触碰业务代码的前提下集成:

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

在 `packages/providers/src/registry.ts` 注册新供应商。管理 UI 通过控制平面调用;适配器按 `SECURITY.md` §2.4 强制 SSRF 防护(禁止私有 IP 段)。

对第三方直连节点(`IP:PORT:USER:PASS`)网关无法计量流量的情况,管理员标记节点为 `Traffic Metering Unsupported`,仪表盘如实显示"用量不可用",而非虚构数字。

## 11. Docker 部署

最快启动完整栈的方式。下方脚本自动生成全部密钥、写入 `.env`、构建 6 个服务、等待 API 健康(迁移通过 entrypoint 自动执行)、并引导首个管理员。

### 11.1 一键部署

```bash
# ─── 1. 进入项目根目录 ─────────────────────────────────────────
cd HaizhuProxy

# ─── 2. 生成含随机密钥的 .env ──────────────────────────────────
SESSION_SECRET=$(openssl rand -base64 64 | tr -d '\n') && \
GATEWAY_SHARED_SECRET=$(openssl rand -hex 32) && \
CONFIG_ENCRYPTION_KEY=$(openssl rand -hex 32) && \
POSTGRES_PASSWORD=$(openssl rand -hex 16) && \
TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 16) && \
cat > .env <<EOF
NODE_ENV=production
APP_ENV=production
LOG_LEVEL=info

# PostgreSQL
POSTGRES_USER=haizhu
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
POSTGRES_DB=haizhuproxy
DATABASE_URL=postgresql://haizhu:$POSTGRES_PASSWORD@postgres:5432/haizhuproxy
DATABASE_POOL_MAX=20

# Redis
REDIS_URL=redis://redis:6379/0
REDIS_PREFIX=haizhu:

# 认证
SESSION_SECRET=$SESSION_SECRET
JWT_ISSUER=haizhuproxy
SESSION_COOKIE_NAME=hzp_session
SESSION_TTL_DAYS=7
PASSWORD_HASH=argon2id

# Web
WEB_PORT=3000
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
NEXT_PUBLIC_WEB_BASE_URL=http://localhost:3000

# API
API_PORT=4000
API_BASE_URL=http://localhost:4000
API_CORS_ORIGINS=http://localhost:3000

# 网关
GATEWAY_HTTP_PORT=8080
GATEWAY_SOCKS5_PORT=1080
GATEWAY_METRICS_PORT=9090
GATEWAY_API_BASE_URL=http://api:4000
GATEWAY_SHARED_SECRET=$GATEWAY_SHARED_SECRET
GATEWAY_MAX_CONNS_PER_USER=100
GATEWAY_FLUSH_INTERVAL_MS=5000

# 加密
CONFIG_ENCRYPTION_KEY=$CONFIG_ENCRYPTION_KEY

# Telegram(可选 —— 部署后在管理后台 → Bot 配置)
TELEGRAM_BOT_TOKEN=
TELEGRAM_WEBHOOK_SECRET=$TELEGRAM_WEBHOOK_SECRET
TELEGRAM_SUPPORT_CHAT_ID=
TELEGRAM_WEBHOOK_PUBLIC_URL=

# 限流
RATE_LIMIT_AUTH_PER_MIN=10
RATE_LIMIT_API_PER_MIN=600

# 功能开关
REQUIRE_INVITE_CODE=false
EMAIL_VERIFICATION_REQUIRED=false
EOF
echo "✓ .env 已生成(含随机密钥)"

# ─── 3. 构建 + 启动全部服务(后台)──────────────────────────────
docker compose up -d --build

# ─── 4. 等待 API 就绪(迁移自动执行)───────────────────────────
echo "等待 API 就绪..."
for i in $(seq 1 60); do
  if curl -sf http://localhost:4000/internal/health >/dev/null 2>&1; then
    echo "✓ API 已就绪"; break
  fi
  [ $i -eq 60 ] && { echo "✗ API 启动超时 —— 查看: docker compose logs api"; exit 1; }
  sleep 2
done

# ─── 5. 创建首个超级管理员 ─────────────────────────────────────
# 运行前修改下方邮箱和密码。
docker compose exec -T api node --experimental-strip-types scripts/create-admin.ts \
  --email=admin@haizhu.io \
  --password=ChangeMe_Strong_Pass_2026

echo ""
echo "✓ HaizhuProxy 部署完成 —— 打开 http://localhost:3000"
```

### 11.2 部署后访问入口

| 入口 | URL | 用途 |
|---|---|---|
| 前台网站 | http://localhost:3000 | 首页、产品、定价、文档 |
| 用户控制台 | http://localhost:3000/dashboard | 仪表盘、CDK 兑换、代理生成器、用量 |
| 管理后台 | http://localhost:3000/admin | 用户、节点、CDK、流量、设置(RBAC)|
| API 文档 | http://localhost:4000/docs | Swagger / OpenAPI UI |
| HTTP 代理 | localhost:8080 | HTTP/HTTPS 代理(用户:密码 认证)|
| SOCKS5 代理 | localhost:1080 | SOCKS5 代理(用户:密码 认证)|
| Prometheus 指标 | http://localhost:9090/metrics | 网关指标 |
| Postgres | localhost:5432 | 数据库(生产环境编辑 compose 移除)|
| Redis | localhost:6379 | 缓存/计数器(生产环境编辑 compose 移除)|

### 11.3 常用运维命令

```bash
docker compose ps                   # 服务状态
docker compose logs -f              # 查看全部日志
docker compose logs -f api          # 查看单个服务日志
docker compose restart api          # 重启单个服务
docker compose down                 # 停止全部(保留数据卷)
docker compose down -v              # 停止 + 清空数据卷(危险)
docker compose up -d --build        # 代码变更后重新构建
```

### 11.4 说明

- **无需手动跑迁移** —— `docker/entrypoint.api.sh` 等待 Postgres 就绪后执行仅向前迁移,再启动 API。`docker compose up` 足以完成全新部署。
- **数据持久化** —— PostgreSQL 和 Redis 数据存于命名 Docker 卷(`postgres_data`、`redis_data`)。`docker compose down`(不带 `-v`)保留数据。
- **Telegram 客服** —— 部署后在 `/admin/bot` 配置机器人(token、客服群 ID)。token 以 AES-256-GCM 静态加密;无需重启。
- **首次构建**耗时几分钟(Go 网关、Next.js、Node API 各自多阶段构建)。后续构建使用 Docker 层缓存。
- **健康检查**配置于 postgres、redis、api、gateway、web;重启策略全部为 `unless-stopped`。

### 11.5 手动 .env 最小部署

如偏好手写 `.env`:

```bash
cp .env.example .env
# 编辑 .env —— 至少设置:
#   POSTGRES_PASSWORD、SESSION_SECRET、GATEWAY_SHARED_SECRET、
#   CONFIG_ENCRYPTION_KEY  (用: openssl rand -hex 32)

docker compose up -d --build

docker compose exec -T api node --experimental-strip-types scripts/create-admin.ts \
  --email=admin@haizhu.io --password=ChangeMe_Strong_Pass_2026
```

## 12. API

所有公开接口在 `/api/v1` 下。控制平面另在 `/internal/*` 暴露内部接口(仅网关,Bearer 认证 `GATEWAY_SHARED_SECRET`)。

- **OpenAPI / Swagger UI**:`http://localhost:4000/docs`(via `@fastify/swagger`)
- **完整参考**:`API.md`

核心接口:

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

## 13. 管理后台

管理控制台位于 `/admin`,由 RBAC 保护(`SUPER_ADMIN`、`ADMIN`、`SUPPORT`)。首个管理员通过 `npm run create-admin`(或 `docker compose exec api ...`)创建。后续管理员在用户管理界面提升角色。

**所有管理员变更操作写入 `audit_log`**,含操作者、动作、目标、前后差异、IP。关键操作(角色变更、流量调整、密码重置、CDK 生成)在审计日志查看器中高亮。

## 14. 测试

| 层级 | 命令 | 覆盖范围 |
|---|---|---|
| 网关单元(Go)| `npm run test:gateway` | meter、quota、fake redis —— 20 个测试 |
| Web 类型检查 | `npm run typecheck:web` | tsc --noEmit |
| API 类型检查 | `npm run typecheck:api` | tsc --noEmit |
| Web lint | `npm run lint:web` | next lint |
| Web 构建 | `npm run build:web` | next build |

Go 网关测试使用内存 fake Redis 实现(`fake_redis_test.go`),无外部依赖,1 秒内运行。覆盖:
- `AddBytes` 累加(用户 + 端点 + 桶)
- 连接计数器 inc/dec(下限钳制为 0)
- 请求计数器
- 快照读取
- `DrainAndReport` 正常路径 / 零值跳过 / 错误传播(哈希保留以重试)
- `CheckPermission` 允许 / 拒绝耗尽 / 拒绝非活跃 / 连接数限制
- `Snapshot` 实时用量叠加基线 / 剩余钳制为 0
- `ShouldKill` 耗尽触发 / nil verify 时失败放行
- `Invalidate` 缓存失效

## 15. 生产清单

- [ ] 将 `.env` 中所有 `CHANGE_ME` 占位符替换为强随机值
- [ ] 使用托管 Postgres,每日备份;应用用户限制为非 `SUPERUSER`
- [ ] 使用托管 Redis,`maxmemory-policy allkeys-lru`
- [ ] 在 web + api 前置反向代理(Caddy / nginx / Cloudflare)终止 TLS
- [ ] 将 `API_CORS_ORIGINS` 设为精确的公网 web 源
- [ ] 定期轮换 `GATEWAY_SHARED_SECRET` 和 `CONFIG_ENCRYPTION_KEY`(轮换需重新加密 Telegram 配置)
- [ ] 运行一次 `npm run create-admin`,随后在生产环境禁用该脚本访问
- [ ] 启用 Prometheus 抓取 `gateway:9090/metrics`
- [ ] 配置 Telegram webhook:`POST https://api.telegram.org/bot<TOKEN>/setWebhook?url={PUBLIC}/api/v1/telegram/webhook&secret_token={WEBHOOK_SECRET}`
- [ ] 设置日志收集(pino → Loki / CloudWatch)
- [ ] 审阅 `SECURITY.md` 并运行审计日志 + 限流冒烟测试

## 16. 安全

完整威胁模型见 `SECURITY.md`。要点:

- **密码**:argon2id(绝不用 MD5/SHA1,绝不明文)
- **Cookie**:`HttpOnly; Secure; SameSite=Lax`(管理后台用 Strict)
- **CSRF**:SameSite + 自定义 header + Origin/Referer 校验
- **SSRF**:供应商适配器屏蔽私有 IP 段(10/8、172.16/12、192.168/16、127/8、169.254/16、::1、fc00::/7)
- **API 密钥**:仅存 `sha256(key)` + 前 8 字符前缀;明文仅创建时显示一次
- **Telegram token**:AES-256-GCM 静态加密,永不发往前端,日志中脱敏
- **RBAC**:后端中间件强制,非仅隐藏 UI 按钮
- **IDOR**:所有 `/{id}` 路由校验 `resource.userId === req.user.id`
- **限流**:认证接口按 IP 和账户;Redis 支撑
- **审计日志**:仅追加,覆盖所有管理员变更 + 敏感用户操作
- **密钥**:`.env.example` 仅含占位符;源码无真实密钥

## 文档索引

- `RESEARCH.md` —— 竞品与开源方案分析
- `PRODUCT.md` —— 产品定位、用户旅程、业务流程
- `ARCHITECTURE.md` —— 系统架构、控制/数据平面分离、ERD、API 设计
- `DESIGN.md` —— 设计系统、tokens、组件、动效
- `DECISIONS.md` —— 工程决策与理由
- `SECURITY.md` —— 威胁模型与安全控制
- `API.md` —— API 契约参考
- `docs/acceptance/STAGE-*.md` —— 逐阶段验收报告

## 许可证

专有。见 `LICENSE`(待添加)。
