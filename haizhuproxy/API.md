# API.md — HaizhuProxy API Reference (v1)

> 本文档定义 HaizhuProxy Control Plane 的 RESTful API（v1）。所有正式接口前缀 `/api/v1`。
> 鉴权：除显式标注 `Public` 外，均需 `Authorization: Bearer <access_token>` 或 Session Cookie。
> OpenAPI 3.x 规范由 `@fastify/swagger` 自动生成，访问 `/api/docs` 查看 Swagger UI。

---

## 1. 通用约定

### 1.1 请求
- `Content-Type: application/json`（除文件上传 `multipart/form-data`）。
- 所有时间戳 ISO 8601 UTC（如 `2026-08-13T10:00:00Z`）。
- 所有流量字节数为整数（bytes）。
- 分页：`?page=1&pageSize=20`，响应含 `{ items, total, page, pageSize }`。

### 1.2 响应格式
成功：
```json
{ "data": { ... }, "meta": { ... } }
```
错误：
```json
{ "error": { "code": "INVALID_CDK", "message": "CDK not found", "details": { ... } } }
```

### 1.3 状态码
| 码 | 含义                |
| -- | ------------------- |
| 200 | OK                  |
| 201 | Created             |
| 204 | No Content          |
| 400 | Bad Request         |
| 401 | Unauthorized        |
| 403 | Forbidden           |
| 404 | Not Found           |
| 409 | Conflict            |
| 422 | Validation Error    |
| 429 | Too Many Requests   |
| 500 | Internal Error      |

### 1.4 错误码（节选）
`INVALID_CREDENTIALS`、`ACCOUNT_LOCKED`、`INVALID_CDK`、`CDK_REDEEMED`、`CDK_EXPIRED`、`TRAFFIC_INSUFFICIENT`、`NODE_OFFLINE`、`RATE_LIMITED`、`FORBIDDEN_ROLE`、`IDOR_FORBIDDEN`。

---

## 2. Authentication

### 2.1 Register
`POST /auth/register` (Public)
```json
{
  "email": "user@example.com",
  "password": "********",
  "confirmPassword": "********",
  "invitationCode": "HAIZHU-XXXX",
  "recaptchaToken": "..."
}
```
**201**
```json
{ "data": { "userId": "usr_...", "email": "user@example.com", "emailVerificationRequired": false } }
```

### 2.2 Login
`POST /auth/login` (Public)
```json
{ "email": "user@example.com", "password": "********" }
```
**200**（同时 Set-Cookie refresh_token）
```json
{
  "data": {
    "accessToken": "eyJ...",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "user": { "id": "usr_...", "email": "...", "role": "USER", "trafficBalance": 10737418240 }
  }
}
```

### 2.3 Refresh
`POST /auth/refresh` (Cookie)
**200** 返回新 accessToken。

### 2.4 Logout
`POST /auth/logout`
**204** 撤销 refresh token。

### 2.5 Forgot / Reset Password
- `POST /auth/forgot-password` (Public) `{ email }` → 204
- `POST /auth/reset-password` (Public) `{ token, password, confirmPassword }` → 204

### 2.6 Email Verification
- `POST /auth/verify-email` (Public) `{ token }` → 204
- `POST /auth/resend-verification` → 204

### 2.7 Sessions
- `GET /auth/sessions` → 当前用户活跃会话列表
- `DELETE /auth/sessions/{id}` → 远程登出

---

## 3. User Account

- `GET /me` → 当前用户资料
- `PATCH /me` → 更新资料（白名单字段：displayName, avatarUrl）
- `POST /me/change-password` `{ currentPassword, newPassword }`
- `GET /me/login-history` → 登录历史

---

## 4. CDK

### 4.1 Redeem
`POST /cdk/redeem`
```json
{ "code": "HAIZHU-XXXX-XXXX-XXXX" }
```
流程：Verify → Preview → Confirm → Redeem（事务，ADR-010）。
**200**（兑换成功）
```json
{
  "data": {
    "redemptionId": "rdm_...",
    "trafficAdded": 5368709120,
    "productType": "residential",
    "countryScope": ["US", "JP"],
    "protocolScope": ["http", "socks5"],
    "validityDays": 30,
    "maxConcurrency": 50,
    "newBalance": 16106127360
  }
}
```
**409** `CDK_REDEEMED` / **422** `CDK_EXPIRED` / **429** 兑换过频。

### 4.2 Redemption History
- `GET /cdk/redemptions` → 当前用户兑换记录

---

## 5. Proxies & Endpoints

### 5.1 List
`GET /proxies?page=1&pageSize=20&status=active`
```json
{
  "data": {
    "items": [
      {
        "id": "ep_...",
        "country": "US",
        "region": "NY",
        "host": "gw.haizhuproxy.io",
        "port": 8000,
        "protocol": "socks5",
        "username": "usr_abc",
        "trafficUsed": 104857600,
        "trafficLimit": 5368709120,
        "expiration": "2026-09-13T00:00:00Z",
        "status": "active"
      }
    ],
    "total": 1, "page": 1, "pageSize": 20
  }
}
```

### 5.2 Generate
`POST /proxies/generate`
```json
{
  "country": "US",
  "region": "NY",
  "proxyType": "residential",
  "protocol": "socks5",
  "sessionType": "sticky",
  "quantity": 5,
  "trafficBytes": 1073741824
}
```
**201**
```json
{ "data": { "endpoints": [ { "id":"ep_...", "host":"...", "port":8000, "username":"...", "password":"..." } ] } }
```
> 注：密码仅此一次返回，后续通过 `Regenerate Credentials` 重置。

### 5.3 Endpoint Operations
- `GET /proxies/{id}`
- `DELETE /proxies/{id}` → 撤销
- `POST /proxies/{id}/regenerate-credentials` → 生成新用户名/密码
- `GET /proxies/{id}/usage` → 该端点用量

---

## 6. Usage & Traffic

- `GET /usage?range=today|7d|30d|total` → 汇总 + 时序
```json
{
  "data": {
    "summary": { "upload": 1048576, "download": 10485760, "total": 11534336, "connections": 12, "requests": 340 },
    "series": [ { "ts":"2026-08-13T00:00:00Z", "bytes": 1048576 } ]
  }
}
```
- `GET /usage/breakdown?groupBy=country|protocol|endpoint`

---

## 7. Reference Data

- `GET /countries` → 国家+节点数+协议
- `GET /products` → 产品类型与规格
- `GET /regions?country=US`

---

## 8. API Keys

- `GET /api-keys` → 列表（无明文）
- `POST /api-keys` `{ name, scope: ["read:proxies","generate:proxies"] }` → **201** 返回明文一次
```json
{ "data": { "id":"key_...", "key":"hpk_<32字节>", "prefix":"hpk_abcde", "createdAt":"..." } }
```
- `POST /api-keys/{id}/disable`
- `POST /api-keys/{id}/rotate` → 返回新明文
- `DELETE /api-keys/{id}` → revoke

---

## 9. Referral

- `GET /referrals/me` → 我的邀请码 + 统计
```json
{
  "data": {
    "code": "HAIZHU-XXXX",
    "url": "https://haizhuproxy.io/register?ref=HAIZHU-XXXX",
    "invitedCount": 12,
    "registeredCount": 9,
    "rewardTrafficBytes": 5368709120,
    "rewardCreditCents": 0
  }
}
```
- `GET /referrals/history` → 邀请流水

---

## 10. Store Config (Public)
`GET /config/store` (Public)
```json
{ "data": { "enabled": true, "buttonText": "Buy CDK", "primaryUrl": "https://shop.example.com", "backupUrl": "https://shop2.example.com" } }
```

---

## 11. Telegram Support
- `POST /support/conversations` → 开启会话
- `GET /support/conversations/{id}/messages?after={msgId}` → 拉取消息
- `POST /support/conversations/{id}/messages` `{ text }` → 发送
- `GET /support/stream` (SSE) → 实时消息推送
- `POST /telegram/webhook` (Internal, secret 校验) → Bot 回调入口

---

## 12. Admin — Users
> 角色：`SUPER_ADMIN`、`ADMIN`（部分接口 `SUPPORT` 只读）

- `GET /admin/users?search=&role=&status=&page=`
- `GET /admin/users/{id}`
- `PATCH /admin/users/{id}` → 改 role / status
- `POST /admin/users/{id}/reset-password` → 触发重置邮件
- `POST /admin/users/{id}/adjust-traffic` `{ deltaBytes, reason }` → 写 traffic_ledger
- `GET /admin/users/{id}/cdk`
- `GET /admin/users/{id}/nodes`
- `GET /admin/users/{id}/api-keys`
- `GET /admin/users/{id}/referrals`
- `GET /admin/users/{id}/login-history`
- `GET /admin/users/{id}/audit`

---

## 13. Admin — Nodes
- `GET /admin/nodes?country=&status=&provider=`
- `POST /admin/nodes` → 手动添加
- `PATCH /admin/nodes/{id}`
- `DELETE /admin/nodes/{id}` (软删除)
- `POST /admin/nodes/import` (multipart) → TXT/CSV/JSON 自动识别，返回 preview
```json
{ "data": { "previewId":"imp_...", "total":100, "valid":98, "duplicates":2, "invalid":0 } }
```
- `POST /admin/nodes/import/{previewId}/confirm` → 确认导入
- `GET /admin/nodes/{id}/health` → 健康历史

---

## 14. Admin — CDK Batches
- `GET /admin/cdk/batches`
- `POST /admin/cdk/batches`
```json
{
  "count": 1000,
  "product": "residential",
  "trafficBytes": 5368709120,
  "countryScope": ["US","JP"],
  "proxyType": "residential",
  "protocolScope": ["http","socks5"],
  "validityDays": 30,
  "maxRedeem": 1,
  "note": "2026Q3 promo"
}
```
**201**
```json
{ "data": { "batchId":"btch_...", "codes":["HAIZHU-...", "..."], "count": 1000 } }
```
- `GET /admin/cdk?batch=&status=&page=`
- `PATCH /admin/cdk/{id}` → disable / enable
- `GET /admin/cdk/export?batch=` → CSV 下载

---

## 15. Admin — Providers
- `GET /admin/providers`
- `POST /admin/providers` `{ name, type, credentials(encrypted), config }`
- `POST /admin/providers/{id}/test` → 调用 adapter.checkHealth
- `POST /admin/providers/{id}/sync` → 拉取节点
- `DELETE /admin/providers/{id}`

---

## 16. Admin — Store / Telegram / Settings
- `GET/PUT /admin/settings/store`
- `GET/PUT /admin/settings/telegram`（含 enabled, botToken(encrypted), webhookSecret, supportChatId, welcomeMessage, offlineMessage）
- `GET/PUT /admin/settings/system`（注册是否需邀请码、邀请奖励等）
- `GET/POST /admin/announcements`

---

## 17. Admin — Dashboard & Audit
- `GET /admin/dashboard` → 统计聚合
- `GET /admin/audit?actor=&action=&from=&to=&page=`
- `GET /admin/alerts`

---

## 18. Webhook Events（对外可选）
若启用，平台可向用户配置的 URL 推送事件：
- `traffic.threshold`（用量达 80%/95%/100%）
- `cdk.redeemed`
- `endpoint.expired`
- `user.suspended`

签名：`X-Haizhu-Signature: t=<ts>,v1=<hmac-sha256>`

---

## 19. 速率限制
见 SECURITY.md §2.11。超限返回：
```json
{ "error": { "code":"RATE_LIMITED", "message":"Too many requests", "retryAfter": 60 } }
```

---

## 20. 版本策略
- 路径版本 `/api/v1`，向后兼容变更不增版本。
- 破坏性变更引入 `/api/v2`，v1 至少维护 12 个月。
- 弃用接口响应头 `Deprecation: true` + `Sunset: <date>`。

---

## 21. OpenAPI 生成
- 运行时：`@fastify/swagger` 聚合所有 route schema 生成 `/api/doc/json`。
- UI：`/api/docs`（仅 admin 可访问生产）。
- CI：导出 JSON 提交至 `docs/openapi.json`，便于前端契约对齐。

---

> 最后更新：Stage 1（接口契约定义；Stage 4 起随实现细化字段与示例）
