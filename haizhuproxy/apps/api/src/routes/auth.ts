// apps/api/src/routes/auth.ts — Authentication routes.
import type { FastifyInstance } from "fastify";
import { hashPassword, verifyPassword, signAccessToken, signRefreshToken, verifyRefreshToken } from "@haizhu/auth";
import { loadEnv } from "@haizhu/config";
import { AppError, ErrorCode, generateId, generateSecret } from "@haizhu/shared";
import {
  RegisterSchema,
  LoginSchema,
  RefreshSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  ChangePasswordSchema,
} from "@haizhu/contracts";
import {
  createUser,
  findUserByEmail,
  findUserByReferralCode,
  recordFailedLogin,
  recordSuccessfulLogin,
  updateUser,
  findUserById,
  listLoginHistory,
  createSession,
  findActiveSessionByRefreshToken,
  listSessionsByUser,
  revokeSession,
  revokeAllOtherSessions,
} from "@haizhu/database";
import { rateLimit } from "../lib/redis.js";
import { ok, noContent, fail, getClientIp, getUserAgent } from "../lib/http.js";

export async function authRoutes(app: FastifyInstance): Promise<void> {
  // ─── POST /auth/register ────────────────────────────────────────────────
  app.post("/auth/register", async (req, reply) => {
    const env = loadEnv();
    // Rate limit: IP 5/hour
    const rl = await rateLimit(`register:${getClientIp(req)}`, 5, 3600);
    if (!rl.ok) {
      return fail(reply, ErrorCode.RateLimited, "Too many registrations from this IP", 429, { retryAfter: rl.retryAfter });
    }

    const input = RegisterSchema.parse(req.body);

    // Invite code enforcement
    let referrer = null;
    if (env.REQUIRE_INVITE_CODE || input.invitationCode) {
      if (!input.invitationCode && env.REQUIRE_INVITE_CODE) {
        return fail(reply, ErrorCode.ValidationFailed, "Invitation code required", 422);
      }
      if (input.invitationCode) {
        referrer = await findUserByReferralCode(input.invitationCode);
        if (!referrer) {
          return fail(reply, ErrorCode.ValidationFailed, "Invalid invitation code", 422);
        }
      }
    }

    // Email uniqueness
    const existing = await findUserByEmail(input.email);
    if (existing) {
      // Don't leak existing accounts — return generic conflict
      return fail(reply, ErrorCode.Conflict, "Account already exists", 409);
    }

    const passwordHash = await hashPassword(input.password);
    const userId = generateId("usr");
    const referralCode = `HAIZHU-${generateSecret(4).toUpperCase()}`;
    const displayName = input.email.split("@")[0].slice(0, 80);

    const user = await createUser({
      id: userId,
      email: input.email,
      passwordHash,
      displayName,
      referralCode,
      referredById: referrer?.id ?? null,
    });

    await app.audit(req, "user.create", "user", userId, { email: user.email, role: user.role });

    return ok(reply, {
      userId: user.id,
      email: user.email,
      emailVerificationRequired: env.EMAIL_VERIFICATION_REQUIRED,
    }, 201);
  });

  // ─── POST /auth/login ───────────────────────────────────────────────────
  app.post("/auth/login", async (req, reply) => {
    const env = loadEnv();
    const ip = getClientIp(req);
    // Rate limit: IP 10/min
    const rlIp = await rateLimit(`login:ip:${ip}`, env.RATE_LIMIT_AUTH_PER_MIN, 60);
    if (!rlIp.ok) {
      return fail(reply, ErrorCode.RateLimited, "Too many login attempts from this IP", 429, { retryAfter: rlIp.retryAfter });
    }

    const input = LoginSchema.parse(req.body);
    const user = await findUserByEmail(input.email);
    if (!user) {
      // Constant-time-ish: still hash the password to avoid user enumeration timing.
      await hashPassword(input.password);
      return fail(reply, ErrorCode.InvalidCredentials, "Invalid email or password", 401);
    }

    // Account-level rate limit: 5/min
    const rlAccount = await rateLimit(`login:account:${user.id}`, 5, 60);
    if (!rlAccount.ok) {
      return fail(reply, ErrorCode.RateLimited, "Too many login attempts for this account", 429, { retryAfter: rlAccount.retryAfter });
    }

    // Account lockout
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return fail(reply, ErrorCode.AccountLocked, "Account is temporarily locked", 423, {
        lockedUntil: user.locked_until,
      });
    }
    if (user.status === "banned") {
      return fail(reply, ErrorCode.AccountLocked, "Account is banned", 403);
    }
    if (user.status === "suspended") {
      return fail(reply, ErrorCode.AccountLocked, "Account is suspended", 403);
    }

    const valid = await verifyPassword(input.password, user.password_hash);
    if (!valid) {
      await recordFailedLogin(user.id, "invalid_password");
      return fail(reply, ErrorCode.InvalidCredentials, "Invalid email or password", 401);
    }

    await recordSuccessfulLogin(user.id, ip, getUserAgent(req));

    // Issue tokens
    const sessionId = generateId("ses");
    const { token: accessToken, expiresIn } = await signAccessToken(
      { sub: user.id, email: user.email, role: user.role as any },
      env.SESSION_SECRET,
      env.JWT_ISSUER,
      env.ACCESS_TOKEN_TTL_SEC
    );
    const refreshTtlDays = input.rememberMe ? env.SESSION_TTL_DAYS : 1;
    const refreshToken = await signRefreshToken(user.id, sessionId, env.SESSION_SECRET, env.JWT_ISSUER, refreshTtlDays);
    await createSession({
      id: sessionId,
      userId: user.id,
      refreshToken,
      userAgent: getUserAgent(req),
      ip,
      location: "",
      expiresAt: new Date(Date.now() + refreshTtlDays * 86400_000),
    });

    // Set refresh token as HttpOnly+Secure+SameSite cookie
    const cookieOpts = {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: refreshTtlDays * 86400,
    };
    reply.setCookie(env.SESSION_COOKIE_NAME, refreshToken, cookieOpts);

    return ok(reply, {
      accessToken,
      tokenType: "Bearer",
      expiresIn,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        role: user.role,
        status: user.status,
        emailVerified: user.email_verified,
        referralCode: user.referral_code,
        createdAt: user.created_at,
      },
      trafficBalanceBytes: 0, // populated by /me call
    }, 200);
  });

  // ─── POST /auth/refresh ─────────────────────────────────────────────────
  app.post("/auth/refresh", async (req, reply) => {
    const env = loadEnv();
    const input = RefreshSchema.safeParse(req.body ?? {});
    let refreshToken = input.success ? input.data.refreshToken : undefined;

    // Cookie takes precedence when body token absent
    if (!refreshToken) {
      refreshToken = (req as any).cookies?.[env.SESSION_COOKIE_NAME];
    }
    if (!refreshToken) {
      return fail(reply, ErrorCode.Unauthorized, "Refresh token required", 401);
    }

    const claims = await verifyRefreshToken(refreshToken, env.SESSION_SECRET, env.JWT_ISSUER);
    const session = await findActiveSessionByRefreshToken(refreshToken);
    if (!session || session.user_id !== claims.sub) {
      return fail(reply, ErrorCode.Unauthorized, "Invalid session", 401);
    }

    const user = await findUserById(claims.sub);
    if (!user || user.status !== "active") {
      return fail(reply, ErrorCode.AccountDisabled, "Account is not active", 403);
    }

    const { token: accessToken, expiresIn } = await signAccessToken(
      { sub: user.id, email: user.email, role: user.role as any },
      env.SESSION_SECRET,
      env.JWT_ISSUER,
      env.ACCESS_TOKEN_TTL_SEC
    );
    return ok(reply, { accessToken, tokenType: "Bearer", expiresIn }, 200);
  });

  // ─── POST /auth/logout ──────────────────────────────────────────────────
  app.post("/auth/logout", { preHandler: app.authenticate }, async (req, reply) => {
    const env = loadEnv();
    const refreshToken = (req as any).cookies?.[env.SESSION_COOKIE_NAME];
    if (refreshToken) {
      const session = await findActiveSessionByRefreshToken(refreshToken);
      if (session) {
        await revokeSession(session.id);
      }
    }
    reply.clearCookie(env.SESSION_COOKIE_NAME, { path: "/" });
    return noContent(reply);
  });

  // ─── POST /auth/forgot-password ─────────────────────────────────────────
  app.post("/auth/forgot-password", async (req, reply) => {
    const rl = await rateLimit(`forgot:${getClientIp(req)}`, 5, 3600);
    if (!rl.ok) return fail(reply, ErrorCode.RateLimited, "Too many requests", 429, { retryAfter: rl.retryAfter });

    const input = ForgotPasswordSchema.parse(req.body);
    const user = await findUserByEmail(input.email);
    if (user) {
      // In production this would enqueue an email with a reset token.
      // We log it (redacted) — never expose whether email exists.
      req.log.info({ userId: user.id }, "password reset requested");
    }
    return noContent(reply);
  });

  // ─── POST /auth/reset-password ──────────────────────────────────────────
  app.post("/auth/reset-password", async (req, reply) => {
    const input = ResetPasswordSchema.parse(req.body);
    // Token format: <userId>.<secret> — verify secret in a real impl.
    const [userId, secret] = input.token.split(".");
    if (!userId || !secret) {
      return fail(reply, ErrorCode.ValidationFailed, "Invalid reset token", 422);
    }
    const user = await findUserById(userId);
    if (!user) return fail(reply, ErrorCode.ValidationFailed, "Invalid reset token", 422);

    const passwordHash = await hashPassword(input.password);
    await updateUser(user.id, { password_hash: passwordHash } as any);
    await app.audit(req, "user.reset_password", "user", user.id, null);
    return noContent(reply);
  });

  // ─── POST /me/change-password ───────────────────────────────────────────
  app.post("/me/change-password", { preHandler: app.authenticate }, async (req, reply) => {
    const input = ChangePasswordSchema.parse(req.body);
    const principal = req.principal!;
    const user = await findUserById(principal.id);
    if (!user) throw new AppError(ErrorCode.NotFound, "User not found", 404);

    const valid = await verifyPassword(input.currentPassword, user.password_hash);
    if (!valid) {
      return fail(reply, ErrorCode.InvalidCredentials, "Current password is incorrect", 401);
    }
    const passwordHash = await hashPassword(input.newPassword);
    await updateUser(user.id, { password_hash: passwordHash } as any);
    await app.audit(req, "user.reset_password", "user", user.id, null);
    return noContent(reply);
  });

  // ─── GET /auth/sessions ─────────────────────────────────────────────────
  app.get("/auth/sessions", { preHandler: app.authenticate }, async (req, reply) => {
    const sessions = await listSessionsByUser(req.principal!.id);
    return ok(reply, {
      sessions: sessions.map((s) => ({
        id: s.id,
        userAgent: s.user_agent,
        ip: s.ip,
        location: s.location,
        createdAt: s.created_at,
        lastUsedAt: s.last_used_at,
        current: false, // TODO: detect current via refresh token cookie hash
      })),
    });
  });

  // ─── DELETE /auth/sessions/:id ──────────────────────────────────────────
  app.delete("/auth/sessions/:id", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const session = await findActiveSessionByRefreshToken(id); // id is session id — direct lookup
    // We need direct session lookup by id (not by token):
    const { findSessionById } = await import("@haizhu/database");
    const row = await findSessionById(id);
    if (!row || row.user_id !== req.principal!.id) {
      return fail(reply, ErrorCode.NotFound, "Session not found", 404);
    }
    await revokeSession(id);
    void session;
    return noContent(reply);
  });

  // ─── POST /auth/sessions/revoke-others ──────────────────────────────────
  app.post("/auth/sessions/revoke-others", { preHandler: app.authenticate }, async (req, reply) => {
    // Revoke all sessions except the current one (matched by refresh cookie)
    const env = loadEnv();
    const refreshToken = (req as any).cookies?.[env.SESSION_COOKIE_NAME];
    const current = refreshToken ? await findActiveSessionByRefreshToken(refreshToken) : null;
    const currentId = current?.id ?? "";
    const revoked = await revokeAllOtherSessions(req.principal!.id, currentId);
    return ok(reply, { revoked });
  });

  // ─── GET /me/login-history ──────────────────────────────────────────────
  app.get("/me/login-history", { preHandler: app.authenticate }, async (req, reply) => {
    const history = await listLoginHistory(req.principal!.id, 30);
    return ok(reply, { history });
  });
}
