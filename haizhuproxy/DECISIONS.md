# DECISIONS.md — HaizhuProxy Engineering Decisions

> 本文件记录 HaizhuProxy 项目开发过程中做出的关键工程决策及其理由。每条决策遵循 **ADR (Architecture Decision Record)** 风格：背景 → 决策 → 理由 → 影响。
> 所有决策均为可逆，重大变更须在此追加新记录并在 ARCHITECTURE.md 同步更新。

---

## 决策索引

| 编号     | 主题                               | 状态   |
| -------- | ---------------------------------- | ------ |
| ADR-001  | Monorepo + npm workspaces          | 已采纳 |
| ADR-002  | 前端采用 Next.js App Router        | 已采纳 |
| ADR-003  | Control Plane / Data Plane 分离    | 已采纳 |
| ADR-004  | Control Plane 使用 Fastify         | 已采纳 |
| ADR-005  | Proxy Gateway 使用 Go              | 已采纳 |
| ADR-006  | PostgreSQL 作为主数据库            | 已采纳 |
| ADR-007  | Redis 用于会话/计数器/限流/队列     | 已采纳 |
| ADR-008  | 密码哈希使用 Argon2id              | 已采纳 |
| ADR-009  | RBAC 而非 ABAC                     | 已采纳 |
| ADR-010  | CDK 兑换使用数据库事务 + 行锁      | 已采纳 |
| ADR-011  | 流量计量双层模型（Redis + PG）     | 已采纳 |
| ADR-012  | Telegram Token 仅存后端并加密      | 已采纳 |
| ADR-013  | 商城 URL 后台动态配置              | 已采纳 |
| ADR-014  | Provider Adapter 抽象              | 已采纳 |
| ADR-015  | API Key 仅哈希存储，明文仅显示一次 | 已采纳 |
| ADR-016  | 设计令牌驱动主题（CSS Variables）  | 已采纳 |
| ADR-017  | shadcn/ui + Radix 而非自研组件     | 已采纳 |
| ADR-018  | 前端 Stage 3 使用 Mock Data Layer  | 已采纳 |
| ADR-019  | 节点健康状态机而非布尔状态         | 已采纳 |
| ADR-020  | 不集成支付，外部商城跳转           | 已采纳 |

---

## ADR-001 — Monorepo + npm workspaces

- **背景**：项目包含 web / api / worker / gateway 四个应用以及多个共享包（ui、database、auth、contracts、providers、config、shared）。需要决定代码组织方式。
- **决策**：采用 Monorepo 结构，使用 npm workspaces（非 Turborepo / Nx / pnpm）。
- **理由**：
  - Node.js 原生支持 workspaces，无需额外构建编排工具，降低上手成本。
  - 共享包（contracts、shared、providers）可被多应用直接引用，避免重复发布。
  - 团队规模小，Monorepo 便于跨应用重构与一致性维护。
  - 未来若需要并行构建/缓存，可平滑迁移至 Turborepo（保持 workspaces 协议）。
- **影响**：
  - 根 `package.json` 声明 `workspaces: ["apps/*", "packages/*"]`。
  - 应用间引用使用 workspace 协议（`"@haizhu/contracts": "*"`）。
  - CI 须在根目录执行 `npm install` 以安装并链接所有 workspace。

---

## ADR-002 — 前端采用 Next.js App Router

- **背景**：前台官网、用户 Console、Admin 三套界面共享同一视觉语言但信息密度不同。需要 SSR/SEO 支持。
- **决策**：使用 Next.js 14+ App Router，TypeScript + Tailwind CSS + shadcn/ui。
- **理由**：
  - App Router 的 Route Groups (`(auth)`、`(marketing)`、`dashboard`、`admin`) 天然匹配三套界面的布局隔离需求。
  - Server Components 适合官网与文档的 SEO 场景；Client Components 用于 Dashboard 等交互密集页。
  - shadcn/ui 提供可拥有的（owned）组件源码，便于深度定制 HaizhuProxy Design Language。
- **影响**：
  - 路由结构：`/` (marketing) → `/dashboard/*` (user) → `/admin/*` (admin)。
  - 需注意 `'use client'` 边界，避免 Server Component 中误用浏览器 API。
  - 静态导出（`output: 'export'`）不适用，因后续需要 API Routes / Server Actions。

---

## ADR-003 — Control Plane / Data Plane 分离

- **背景**：代理连接是高并发、长连接、字节流密集型工作负载，与业务管理（用户/CDK/订单）的资源模型截然不同。若混入同一进程会相互拖累。
- **决策**：明确分离两平面：
  - **Control Plane**（Node.js / Fastify）：用户、鉴权、CDK、订单、节点元数据、Provider API、Admin、Referral、Telegram、API Keys。
  - **Proxy Data Plane**（Go gateway）：真实代理连接、鉴权、节点路由、流量计量、配额执行、连接限制、会话、故障转移。
- **理由**：
  - Go 在并发 I/O 与内存效率上优于 Node.js，适合承载大量 SOCKS5/HTTP 代理连接。
  - 业务逻辑变更频率高，Node.js 生态迭代快；网关逻辑稳定，Go 二进制部署简单。
  - 解耦后可独立扩缩容：Control Plane 横向扩展无状态 API，Gateway 按地理区域部署。
- **影响**：
  - Gateway 通过 Redis 读取用户配额快照，定期回写流量计数，避免每次连接都查 PG。
  - Control Plane 不得直接处理代理流量；Gateway 不得直接写业务库（除流量聚合外）。
  - 两者通过 Redis（实时状态）+ PostgreSQL（持久化）+ 内部 gRPC/HTTP（管理指令）通信。

---

## ADR-004 — Control Plane 使用 Fastify

- **背景**：Control Plane API 需要一个高性能、类型安全的 Node.js 框架。候选：NestJS、Fastify、Express。
- **决策**：采用 Fastify + TypeScript，搭配 `@fastify/*` 生态插件。
- **理由**：
  - Fastify 性能优于 Express， schema 验证（JSON Schema）内建，适合强类型 API。
  - 相比 NestJS 的重度 DI/装饰器模型，Fastify 更轻量，模块边界更清晰，避免"God Service"。
  - 项目规模中等，Fastify 的插件式架构足以支撑模块化（auth、cdk、proxy、admin 等独立 plugin）。
- **影响**：
  - 路由统一前缀 `/api/v1`。
  - 使用 `@fastify/swagger` + `@fastify/swagger-ui` 生成 OpenAPI 文档。
  - 鉴权、RBAC、限流、审计日志以 plugin 形式挂载。

---

## ADR-005 — Proxy Gateway 使用 Go

- **背景**：Gateway 需同时支持 HTTP/HTTPS/CONNECT 隧道与 SOCKS5，承载高并发长连接并精确计量字节。
- **决策**：Gateway 使用 Go 实现，独立部署。
- **理由**：
  - Go goroutine 模型适合海量并发连接，内存占用低。
  - 标准库 `net` 与成熟代理库（如 `elazarl/goproxy`、`armon/go-socks5`）可直接复用。
  - 编译为单二进制，容器镜像小，部署/回滚简单。
  - 字节级计量在 Go 中可通过 `io.TeeReader` / 包装 `Conn` 精确实现。
- **影响**：
  - Gateway 不依赖 Node.js 生态，CI 需增加 Go 构建阶段。
  - Gateway ↔ Control Plane 通过 Redis 共享会话与配额快照，避免跨语言 RPC 复杂度（首期）。
  - 后续若需管理指令（如强制下线用户），可引入 gRPC。

---

## ADR-006 — PostgreSQL 作为主数据库

- **背景**：数据模型关系复杂（用户-钱包-账本-CDK-兑换-节点-凭证-使用量），需要事务与外键约束。
- **决策**：使用 PostgreSQL 16+ 作为主数据库。
- **理由**：
  - 强事务保证 CDK 兑换、流量扣减、邀请奖励的幂等与一致性。
  - JSONB 字段适合存储 Provider 配置、节点 Tags、审计上下文等半结构化数据。
  - 行级锁（`SELECT ... FOR UPDATE`）支撑 CDK 并发兑换安全。
  - 成熟生态：迁移（drizzle-kit / prisma）、备份、读写分离。
- **影响**：
  - 迁移工具待定（候选 Drizzle ORM，轻量且类型安全；不选 Prisma 因运行时较重）。
  - 部署需提供 PG 实例（docker-compose 内置）。

---

## ADR-007 — Redis 用于会话/计数器/限流/队列

- **背景**：高并发场景下 PG 不适合承担实时计数与限流。
- **决策**：Redis 承担：会话存储、流量实时计数器、Rate Limit、队列（BullMQ）、缓存、Gateway 状态。
- **理由**：
  - `INCRBY` + `EXPIRE` 原子操作天然适合流量计数与限流。
  - BullMQ 提供可靠队列，用于节点健康检查、流量聚合、Provider 同步、Webhook 重试、邮件、Telegram 推送、分析。
  - Pub/Sub 用于 Telegram 消息实时下发至前端 SSE 通道。
- **影响**：
  - 计数器需定期（如每 30s）聚合写入 PG `traffic_ledger`，避免数据丢失。
  - Gateway 与 API 共享 Redis 命名空间，须约定 key 前缀避免冲突（如 `gw:quota:{userId}`）。

---

## ADR-008 — 密码哈希使用 Argon2id

- **背景**：密码存储必须抗暴力破解与彩虹表。
- **决策**：使用 Argon2id（`node-argon2`），参数：`memoryCost=19456 (19 MiB)`, `timeCost=2`, `parallelism=1`。
- **理由**：
  - Argon2 是 PHC 优胜算法，id 版本兼顾抗 GPU 与侧信道。
  - OWASP 2023 推荐参数，兼顾安全与性能。
  - 严禁 MD5/SHA1/明文。
- **影响**：
  - 注册/改密路径需调用 argon2.hash；登录路径 argon2.verify。
  - 密码策略：最少 8 位，含字母+数字（可配置强度）。

---

## ADR-009 — RBAC 而非 ABAC

- **背景**：权限模型需在简单与灵活间权衡。
- **决策**：采用 RBAC（基于角色），角色：`SUPER_ADMIN`、`ADMIN`、`SUPPORT`、`USER`；预留 `FINANCE`、`NODE_MANAGER`、`READ_ONLY`。
- **理由**：
  - 当前业务场景角色边界清晰，RBAC 足够。
  - ABAC 引入策略引擎（如 OPA）成本高，过度设计。
  - 资源级访问控制（如用户只能看自己的代理）通过"所有权校验"在 Service 层实现，不必上升为 ABAC。
- **影响**：
  - 权限**必须在后端验证**，前端隐藏按钮仅为 UX。
  - 中间件 `requireRole(...)` 挂载于 Fastify 路由级。

---

## ADR-010 — CDK 兑换使用数据库事务 + 行锁

- **背景**：CDK 可能被并发兑换，须保证幂等与防重。
- **决策**：兑换流程在单个 PG 事务内：
  1. `SELECT ... FOR UPDATE` 锁定 CDK 行；
  2. 校验状态（`UNUSED`）、有效期、`max_redeem`；
  3. 更新 CDK 状态为 `REDEEMED`，写入 `cdk_redemption`；
  4. 增加用户 `traffic_wallet` 余额，写 `traffic_ledger`；
  5. 写 `audit_log`；
  6. 提交。
- **理由**：
  - 行锁 + 事务是并发安全的最直接方案，无需分布式锁。
  - 审计与账本同事务，保证可追溯。
- **影响**：
  - 兑换接口需捕获唯一约束冲突（`cdk_redemption(cdk_id, user_id)`）作为幂等返回。

---

## ADR-011 — 流量计量双层模型（Redis + PG）

- **背景**：Gateway 每个连接的字节计数频繁，写 PG 会成为瓶颈。
- **决策**：
  - **实时层（Redis）**：Gateway 用 `INCRBY gw:bytes:{userId}:{YYYYMMDD}` 累计上行/下行，TTL 7 天。
  - **配额快照（Redis）**：`gw:quota:{userId}` = `{total, used, remaining}`，Gateway 连接前检查 `remaining > 0`。
  - **持久层（PG）**：Worker 每 30s 将 Redis 计数聚合写入 `traffic_usage`（按小时粒度）与 `traffic_ledger`（扣减流水）。
- **理由**：
  - Redis 计数 O(1)，不影响代理吞吐。
  - PG 持久化用于报表与对账，容忍 30s 窗口误差。
  - 配额耗尽时 Gateway 立即拒绝新连接（Data Plane 强制执行），而非依赖 Control Plane。
- **影响**：
  - 故障恢复：Redis 计数丢失时，以 PG `traffic_usage` 为准重建快照。
  - 第三方直连节点若无 Usage API，标记 `metering_unsupported`，不虚构数据。

---

## ADR-012 — Telegram Bot Token 仅存后端并加密

- **背景**：Bot Token 泄露可被冒充客服或窃取对话。
- **决策**：
  - Token、Webhook Secret 仅存 `telegram_config` 表，使用 AES-256-GCM 加密（主密钥来自环境变量 `ENCRYPTION_KEY`）。
  - 前端**绝不**接收 Token，仅通过后端代理收发消息。
  - 前端 Widget 通过 SSE/WebSocket 接收回复，认证基于用户 session。
- **理由**：彻底杜绝 Token 经前端泄露路径。
- **影响**：
  - 后端维护 `user_id ↔ conversation_id ↔ telegram_message_thread` 映射表 `conversation`。
  - Webhook 校验 secret，防伪造。

---

## ADR-013 — 商城 URL 后台动态配置

- **背景**：平台暂不集成支付，引导用户跳转外部商城购买 CDK。
- **决策**：商城地址存 `store_config` 表（primary_url、backup_url、enabled、button_text），前端所有"购买"按钮通过 `/api/v1/config/store` 动态获取。
- **理由**：
  - 禁止硬编码 URL 到前端源码，便于运营更换商城。
  - 支持主备商城与禁用开关。
- **影响**：前端须处理商城禁用时的按钮状态（Disabled + Tooltip）。

---

## ADR-014 — Provider Adapter 抽象

- **背景**：第三方代理 Provider API 各异，若散落业务代码将难以扩展。
- **决策**：定义统一接口 `ProxyProviderAdapter`（authenticate / listProducts / listCountries / fetchNodes / createEndpoint / getUsage / checkHealth / revoke），每个 Provider 实现该接口，注册到 `providerRegistry`。
- **理由**：开闭原则，新增 Provider 只加文件不改业务逻辑。
- **影响**：`packages/providers` 作为独立 workspace 包。

---

## ADR-015 — API Key 仅哈希存储，明文仅显示一次

- **背景**：API Key 类似密码，泄露即失守。
- **决策**：
  - 创建时生成 `hpk_<32 字节 base64url>`，库中仅存 `sha256(key)` 与前 8 位明文（用于识别）。
  - 明文仅创建响应中返回一次，之后不可查看。
  - 支持 disable / rotate（生成新 Key 并 revoke 旧的）/ revoke。
- **理由**：参考 GitHub PAT / Stripe API Key 行业实践。
- **影响**：UI 须强提示"请立即保存，关闭后无法再次查看"。

---

## ADR-016 — 设计令牌驱动主题（CSS Variables）

- **背景**：HaizhuProxy 采用 Obsidian/Deep Navy 暗色主背景，需统一且可维护的设计令牌。
- **决策**：DESIGN.md 定义 token，通过 Tailwind CSS variables（`--background`、`--foreground`、`--accent` 等）+ `tailwind.config.ts` 映射实现，支持 `prefers-color-scheme` 与手动切换。
- **理由**：
  - CSS Variables 运行时可切换，无需重新构建。
  - 与 shadcn/ui 主题协议兼容。
- **影响**：所有颜色禁止硬编码 hex，必须引用 token 类名（如 `bg-background`、`text-accent`）。

---

## ADR-017 — shadcn/ui + Radix 而非自研组件

- **背景**：需要可访问性（a11y）达标的无障碍组件（Dialog、Dropdown、Tooltip 等）。
- **决策**：采用 shadcn/ui（基于 Radix UI）+ Tailwind，组件源码内联到 `components/ui/`。
- **理由**：
  - Radix 处理键盘导航、焦点陷阱、ARIA，免去自研 a11y 成本。
  - 源码可控，便于贴合 HaizhuProxy Design Language。
- **影响**：组件升级靠手动同步，需定期检查 Radix 版本。

---

## ADR-018 — 前端 Stage 3 使用 Mock Data Layer

- **背景**：Stage 3 要求前端完整验收，但后端尚未实现。
- **决策**：前端通过 `lib/data.ts` 提供 Mock 数据与异步函数（返回 Promise），模拟 API 行为。Stage 7 集成时替换为真实 fetch。
- **理由**：
  - 前端可独立完成 UI/交互/状态/响应式验收。
  - Mock 层契约对齐未来 API，降低集成成本。
- **影响**：
  - Mock 函数签名须与 `packages/contracts` 中定义的 API 类型一致。
  - 须显式模拟 loading/error/empty 状态，避免验收遗漏。

---

## ADR-019 — 节点健康状态机而非布尔状态

- **背景**：节点健康非二元，需表达降级、离线、禁用。
- **决策**：状态机 `HEALTHY → DEGRADED → OFFLINE → DISABLED`，基于连续失败次数与手动操作转换。
- **理由**：
  - 状态机便于 Worker 自动判定与 Admin 手动干预共存。
  - 不自动删除节点，保留历史与可恢复性。
- **影响**：`proxy_node.status` 枚举；Worker 周期任务驱动状态转换。

---

## ADR-020 — 不集成支付，外部商城跳转

- **背景**：支付合规与风控复杂，首期不承担。
- **决策**：平台不内置支付，通过外部商城购买 CDK 后回站兑换。
- **理由**：降低合规风险与开发成本，CDK 已是价值载体。
- **影响**：未来若接入支付，新增 `payment` 模块即可，不影响现有架构。

---

## 决策变更流程

1. 新决策以新 ADR 编号追加，**不修改**已存在 ADR 正文。
2. 若推翻旧决策，旧 ADR 标记为 `已废弃`，新 ADR 引用旧编号并说明替代理由。
3. 同步更新 ARCHITECTURE.md 与 README.md 中受影响章节。
4. 重大决策须经 Stage 验收报告记录。

---

> 最后更新：Stage 1
