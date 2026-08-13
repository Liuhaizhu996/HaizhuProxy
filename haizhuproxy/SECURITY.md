# SECURITY.md — HaizhuProxy Security Policy

> 本文档定义 HaizhuProxy 的安全架构、威胁模型、防护措施与漏洞披露流程。所有贡献者必须遵守。
> 适用范围：Control Plane (Fastify)、Proxy Data Plane (Go Gateway)、Web (Next.js)、Worker、Telegram Bot、Docker 部署。

---

## 1. 安全原则

1. **纵深防御**：网络、应用、数据、密钥多层独立防护。
2. **最小权限**：组件、用户、服务账号仅授予完成任务所需的最小权限。
3. **默认安全**：所有功能默认开启安全配置，关闭需显式声明并记录。
4. **不信任输入**：所有外部输入（用户、Provider、Telegram、Webhook）一律校验与转义。
5. **可审计**：关键操作写 Audit Log，不可篡改、不可删除（仅追加）。
6. **密钥分离**：密钥永不进入源码、永不返回前端、永不写入日志。

---

## 2. 威胁模型与防护

### 2.1 SQL Injection

- **威胁**：未参数化查询拼接用户输入。
- **防护**：
  - 全部使用参数化查询 / ORM Prepared Statement，禁止字符串拼接 SQL。
  - 输入校验使用 JSON Schema（Fastify route schema）或 zod。
  - 最小化 DB 账号权限：应用账号无 `DROP`、`SUPERUSER`。
- **验证**：CI 运行 sqlmap 扫描（Staging），单元测试覆盖边界字符。

### 2.2 XSS (Cross-Site Scripting)

- **威胁**：用户内容（用户名、Telegram 消息、公告）注入脚本。
- **防护**：
  - React 默认转义，禁止使用 `dangerouslySetInnerHTML`，必要时经 DOMPurify。
  - Telegram 消息在前端以纯文本渲染，Markdown 轻解析白名单（粗体/斜体/链接，禁 raw HTML）。
  - CSP Header：`default-src 'self'; script-src 'self'; connect-src 'self' <gateway>; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'`。
- **验证**：Lighthouse / OWASP ZAP 扫描。

### 2.3 CSRF (Cross-Site Request Forgery)

- **威胁**：恶意站点借助 Cookie 发起跨站请求。
- **防护**：
  - 认证 Cookie：`HttpOnly; Secure; SameSite=Lax`（管理后台用 `SameSite=Strict`）。
  - 状态变更接口要求自定义 Header（`X-Requested-With`）或双重提交 Token。
  - Origin/Referer 校验。
- **验证**：测试跨站请求被拒。

### 2.4 SSRF (Server-Side Request Forgery)

- **威胁**：Provider Adapter / 节点导入 / Webhook 回调被诱导访问内网。
- **防护**：
  - Provider Adapter 出站请求禁止访问私网段（10/8、172.16/12、192.168/16、127/8、169.254/16、::1、fc00::/7）。
  - 节点 Host 解析后校验 IP 非私网（除非显式标记 internal）。
  - Webhook 回调 URL 仅允许配置在白名单的主机。
- **验证**：单测覆盖私网拦截。

### 2.5 Brute Force / Credential Stuffing

- **威胁**：登录、CDK 兑换、API Key 路径被暴力穷举。
- **防护**：
  - 登录：按 IP + 账号双重限流（如 IP 10 次/分钟，账号 5 次/分钟）。
  - 连续失败 5 次锁定账号 15 分钟，并发邮件告警。
  - CDK 兑换：按用户限流（如 10 次/分钟），错误格式不计入业务但计入风控。
  - 全局 Rate Limit 由 Redis（`@fastify/rate-limit` + Redis store）。
- **验证**：压测脚本模拟暴力破解。

### 2.6 Credential Leakage (密码 / 凭证)

- **威胁**：密码、代理凭证、CDK 明文泄露。
- **防护**：
  - 密码 Argon2id 哈希（ADR-008）。
  - 代理凭证 `proxy_credential` 表中 password 字段 AES-256-GCM 加密，主密钥 `ENCRYPTION_KEY` 环境变量。
  - 日志脱敏：密码、Token、Key、CDK 一律 mask（仅保留前 2 / 后 2 字符）。
  - "Copy Password" 等前端操作不写入 console / 日志。

### 2.7 API Key Leakage

- **威胁**：API Key 库泄露或前端可枚举。
- **防护**（ADR-015）：
  - 仅存 `sha256(key)` 与前 8 位明文。
  - 列表接口不返回完整 Key。
  - 创建响应一次性返回明文，之后 404。
  - 支持 rotate / revoke。
  - Key 前缀 `hpk_` 便于 GitHub Secret Scanning 识别。

### 2.8 Telegram Token Leakage

- **威胁**：Bot Token 经前端或日志泄露。
- **防护**（ADR-012）：
  - Token 加密存 `telegram_config`，前端无任何接口可读取。
  - 日志中 Token 替换为 `tg:****`。
  - Webhook URL 含随机 secret，校验失败 401。
  - `.env.example` 仅占位符 `YOUR_TELEGRAM_BOT_TOKEN`。

### 2.9 Broken Access Control / IDOR

- **威胁**：用户越权访问他人资源（如 `/api/v1/proxies/{id}` 改他人代理）。
- **防护**：
  - RBAC 中间件校验角色（ADR-009）。
  - 资源所有权校验：所有 `/{id}` 接口先校验 `resource.userId === req.user.id`（或管理员）。
  - 列表接口强制按 `userId` 过滤，不接受客户端传入的 `userId` 参数。
  - 批量接口禁止 mass assignment：DTO 白名单字段。
- **验证**：自动化越权测试（用 A 用户 Token 访问 B 用户资源须 403/404）。

### 2.10 Mass Assignment

- **威胁**：客户端传入额外字段（如 `role`、`traffic_balance`）越权修改。
- **防护**：
  - 所有写接口使用 DTO + zod / JSON Schema 严格校验，未声明字段拒绝。
  - 管理员接口与用户接口 DTO 分离（如用户改资料不可改 role）。

### 2.11 Rate Limit

- **策略**：
  | 端点类别          | 限流                      |
  | ----------------- | ------------------------- |
  | `/auth/login`     | IP 10/min, 账号 5/min     |
  | `/auth/register`  | IP 5/hour                 |
  | `/cdk/redeem`     | 用户 10/min               |
  | `/api-keys`       | 用户 20/min               |
  | `/admin/*`        | 用户 60/min               |
  | 公共读接口        | IP 120/min                |
- 失败响应 `429` + `Retry-After`。

### 2.12 Audit Logging

- **范围**：登录、改密、改角色、改余额、CDK 生成/兑换、节点导入/删除、API Key 操作、Telegram 配置变更、商城配置变更、用户封禁/解禁。
- **字段**：`actor_user_id`、`actor_role`、`action`、`target_type`、`target_id`、`ip`、`user_agent`、`metadata(jsonb)`、`created_at`。
- **存储**：仅追加，无 UPDATE/DELETE 权限；保留 ≥ 180 天；导出归档。

### 2.13 Secret Management

- **环境变量**：`.env` 不入版本库（`.gitignore`），`.env.example` 仅占位符。
- **主密钥**：`ENCRYPTION_KEY`（32 字节 base64），用于加密 Telegram Token、代理密码等。丢失即数据不可解密。
- **轮换**：支持 `ENCRYPTION_KEY` 双密钥轮换期（新密钥加密、旧密钥解密）。
- **生产**：推荐通过 Docker Secret / Vault 注入，而非明文 env。

---

## 3. 认证与会话

- **注册**：邮箱+密码+（可选）邀请码；邮箱验证可配置（默认可选）。
- **密码**：≥8 位含字母+数字；Argon2id 哈希。
- **会话**：JWT（Access，15min）+ Refresh Token（HttpOnly Cookie，7 天，可撤销）。
- **Cookie**：`HttpOnly; Secure; SameSite=Lax`；管理后台 `SameSite=Strict`。
- **登出**：Refresh Token 加入 Redis 黑名单至过期。
- **设备管理**：`session` 表记录 IP / UA / 最后活跃，用户可远程登出。

---

## 4. 代理数据平面安全

- **Gateway 鉴权**：用户连接代理须带 `Username:Password`，Gateway 校验 `proxy_credential`（哈希比对）。
- **配额强制**：连接前检查 Redis `gw:quota:{userId}.remaining > 0`，否则拒绝。
- **凭据生成**：`Regenerate Credentials` 撤销旧凭据，生成新随机串。
- **流量隔离**：Gateway 不向 Control Plane 透传用户请求内容，仅上报字节数与连接元数据。

---

## 5. 合规与滥用控制

- **定位**：合法网络基础设施服务（数据采集、SEO、市场调研、广告验证、自动化测试、企业组网）。
- **禁止用途**：黑产、攻击、欺诈、绕过风控、凭证攻击、非授权访问（AUP 明示）。
- **滥用检测 Hook**：
  - 单用户短时超大流量阈值告警。
  - 同一 CDK 异常多地兑换尝试。
  - 节点频繁鉴权失败（疑似凭证爆破）。
- **处置**：`Suspend User`、`Suspend Endpoint`、`Disable CDK`，均记 Audit Log。
- **Abuse Report**：提供 `abuse@haizhuproxy` 邮箱与 `/abuse` 表单。

---

## 6. 依赖与供应链

- **锁定**：`package-lock.json` / `go.sum` 入库，CI 校验一致性。
- **审计**：`npm audit` / `govulncheck` 每周扫描，高危 48h 内修复。
- **来源**：仅官方 registry，禁用 `postinstall` 脚本除非审查。
- **镜像**：基础镜像使用官方 `node:20-alpine` / `golang:1.22-alpine`，定期重建。

---

## 7. 部署安全

- **容器**：非 root 用户运行，只读文件系统（除日志/缓存卷），`--cap-drop ALL`。
- **网络**：内部服务（api/worker/gateway/postgres/redis）位于私有 network，仅 web 暴露 80/443。
- **TLS**：网关层终止 TLS（Caddy/Traefik），内部通信 http。
- **Healthcheck**：所有容器配置 healthcheck，异常自动重启。
- **密钥注入**：docker-compose 使用 `env_file: .env`，生产用 secrets。

---

## 8. 漏洞披露流程

- **报告渠道**：`security@haizhuproxy`，PGP 公钥见 `/security pubkey`。
- **响应 SLA**：24h 内确认，7 天内评估，30 天内修复或缓解。
- **范围**：生产部署的 HaizhuProxy 实例；不含第三方依赖本身（转交上游）。
- **奖励**：致谢榜（暂无现金奖励）。

---

## 9. 安全检查清单（每 Stage 验收）

- [ ] 无硬编码 Secret（grep 扫描）
- [ ] `.env` 不在版本库
- [ ] 所有写接口有 RBAC + 所有权校验
- [ ] 所有外部输入有 schema 校验
- [ ] 密码/Token/Key 在日志中脱敏
- [ ] Rate Limit 已配置
- [ ] Audit Log 覆盖关键操作
- [ ] HTTPS 强制，HSTS 开启
- [ ] 容器非 root 运行
- [ ] 依赖无高危漏洞

---

> 最后更新：Stage 1（初版，随 Stage 4+ 实现细化）
