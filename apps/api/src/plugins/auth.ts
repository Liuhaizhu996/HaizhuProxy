// apps/api/src/plugins/auth.ts — Fastify auth plugins: session cookie + bearer access token + api key.
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { verifyAccessToken, type Principal } from "@haizhu/auth";
import { loadEnv } from "@haizhu/config";
import { AppError, ErrorCode } from "@haizhu/shared";
import { findUserById, findApiKeyByPlaintext, touchApiKeyLastUsed } from "@haizhu/database";
import { getRedis } from "../lib/redis.js";
import type { UserRole } from "@haizhu/contracts";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authenticateApiKey: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authenticateOptional: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    principal?: Principal;
  }
}

const AUTH_BEARER_RE = /^Bearer\s+(.+)$/i;

async function extractFromCookie(req: FastifyRequest): Promise<string | null> {
  const env = loadEnv();
  const raw = (req as any).cookies?.[env.SESSION_COOKIE_NAME];
  if (typeof raw === "string" && raw.length > 0) return raw;
  return null;
}

function extractFromAuthorization(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  if (typeof h !== "string") return null;
  const m = AUTH_BEARER_RE.exec(h);
  return m ? m[1] : null;
}

async function loadPrincipalFromAccessToken(token: string): Promise<Principal> {
  const env = loadEnv();
  const claims = await verifyAccessToken(token, env.SESSION_SECRET, env.JWT_ISSUER);
  const user = await findUserById(claims.sub);
  if (!user) throw new AppError(ErrorCode.Unauthorized, "User not found", 401);
  if (user.status !== "active") throw new AppError(ErrorCode.AccountDisabled, "Account is not active", 403);
  return {
    id: user.id,
    email: user.email,
    role: user.role as UserRole,
    status: user.status,
  };
}

async function loadPrincipalFromApiKey(plaintext: string): Promise<Principal> {
  const row = await findApiKeyByPlaintext(plaintext);
  if (!row) throw new AppError(ErrorCode.Unauthorized, "Invalid API key", 401);
  const user = await findUserById(row.user_id);
  if (!user) throw new AppError(ErrorCode.Unauthorized, "User not found", 401);
  if (user.status !== "active") throw new AppError(ErrorCode.AccountDisabled, "Account is not active", 403);
  // Touch last_used_at asynchronously (fire-and-forget), with a Redis throttle
  // to avoid hammering the DB on every request.
  void touchLastUsedThrottled(row.id);
  return {
    id: user.id,
    email: user.email,
    role: user.role as UserRole,
    status: user.status,
    scopes: row.scopes,
  };
}

async function touchLastUsedThrottled(keyId: string): Promise<void> {
  const redis = getRedis();
  const key = `apikey:touch:${keyId}`;
  const set = await redis.set(key, "1", "EX", 60, "NX");
  if (set === "OK") {
    await touchApiKeyLastUsed(keyId);
  }
}

export async function registerAuthPlugins(app: FastifyInstance): Promise<void> {
  // Authenticate via cookie OR bearer access token.
  app.decorate("authenticate", async (req: FastifyRequest, _reply: FastifyReply) => {
    const token = (await extractFromCookie(req)) ?? extractFromAuthorization(req);
    if (!token) throw new AppError(ErrorCode.Unauthorized, "Authentication required", 401);
    req.principal = await loadPrincipalFromAccessToken(token);
  });

  // Authenticate via Authorization: Bearer hzp_... (API key)
  app.decorate("authenticateApiKey", async (req: FastifyRequest, _reply: FastifyReply) => {
    const token = extractFromAuthorization(req);
    if (!token) throw new AppError(ErrorCode.Unauthorized, "API key required", 401);
    req.principal = await loadPrincipalFromApiKey(token);
  });

  // Try cookie/bearer, fall back to API key, or leave principal undefined.
  app.decorate("authenticateOptional", async (req: FastifyRequest, _reply: FastifyReply) => {
    const token = (await extractFromCookie(req)) ?? extractFromAuthorization(req);
    if (token) {
      try {
        req.principal = await loadPrincipalFromAccessToken(token);
        return;
      } catch {
        // fall through to API key
      }
    }
    const apiKey = extractFromAuthorization(req);
    if (apiKey && apiKey.startsWith("hpk_")) {
      try {
        req.principal = await loadPrincipalFromApiKey(apiKey);
      } catch {
        // leave undefined
      }
    }
  });
}
