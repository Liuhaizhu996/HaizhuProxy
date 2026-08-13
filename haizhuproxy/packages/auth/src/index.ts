// @haizhu/auth — password hashing (argon2id), access/refresh JWT, RBAC guards.
import { hash, verify, Algorithm } from "@node-rs/argon2";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { AppError, ErrorCode } from "@haizhu/shared";
import { UserRole, ADMIN_ROLES, ADMIN_WRITE_ROLES } from "@haizhu/contracts";

const ARGON2_OPTIONS = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
};

/** Hash a plaintext password using argon2id. */
export async function hashPassword(plaintext: string): Promise<string> {
  if (!plaintext) throw new AppError(ErrorCode.ValidationFailed, "Empty password", 400);
  return hash(plaintext, ARGON2_OPTIONS);
}

/** Verify a plaintext password against an argon2id hash. Constant-time inside argon2. */
export async function verifyPassword(plaintext: string, hashStr: string): Promise<boolean> {
  if (!hashStr) return false;
  try {
    return await verify(hashStr, plaintext);
  } catch {
    return false;
  }
}

// ─── JWT ────────────────────────────────────────────────────────────────────

const ENCODER = new TextEncoder();

export interface AccessTokenClaims extends JWTPayload {
  sub: string; // user id
  email: string;
  role: UserRole;
  type: "access";
}

export interface RefreshTokenClaims extends JWTPayload {
  sub: string;
  jti: string; // session id (rotatable)
  type: "refresh";
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export async function signAccessToken(
  claims: { sub: string; email: string; role: UserRole },
  secret: string,
  issuer: string,
  ttlSec: number
): Promise<{ token: string; expiresIn: number }> {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ email: claims.email, role: claims.role, type: "access" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuer(issuer)
    .setIssuedAt(now)
    .setExpirationTime(now + ttlSec)
    .sign(ENCODER.encode(secret));
  return { token, expiresIn: ttlSec };
}

export async function signRefreshToken(
  userId: string,
  sessionId: string,
  secret: string,
  issuer: string,
  ttlDays: number
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ jti: sessionId, type: "refresh" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(issuer)
    .setIssuedAt(now)
    .setExpirationTime(now + ttlDays * 86400)
    .sign(ENCODER.encode(secret));
}

export async function verifyAccessToken(token: string, secret: string, issuer: string): Promise<AccessTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, ENCODER.encode(secret), {
      issuer,
      algorithms: ["HS256"],
    });
    if (payload.type !== "access" || !payload.sub) {
      throw new AppError(ErrorCode.Unauthorized, "Invalid token type", 401);
    }
    return payload as AccessTokenClaims;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(ErrorCode.Unauthorized, "Invalid or expired access token", 401);
  }
}

export async function verifyRefreshToken(token: string, secret: string, issuer: string): Promise<RefreshTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, ENCODER.encode(secret), {
      issuer,
      algorithms: ["HS256"],
    });
    if (payload.type !== "refresh" || !payload.sub || !payload.jti) {
      throw new AppError(ErrorCode.Unauthorized, "Invalid refresh token", 401);
    }
    return payload as RefreshTokenClaims;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(ErrorCode.Unauthorized, "Invalid or expired refresh token", 401);
  }
}

// ─── RBAC ───────────────────────────────────────────────────────────────────

export interface Principal {
  id: string;
  email: string;
  role: UserRole;
  status: "active" | "suspended" | "banned";
  scopes?: string[]; // for API key principals
}

export function requireRole(principal: Principal | null | undefined, ...allowed: UserRole[]): asserts principal is Principal {
  if (!principal) {
    throw new AppError(ErrorCode.Unauthorized, "Authentication required", 401);
  }
  if (principal.status !== "active") {
    throw new AppError(ErrorCode.AccountDisabled, "Account is not active", 403);
  }
  if (!allowed.includes(principal.role)) {
    throw new AppError(ErrorCode.ForbiddenRole, "Insufficient role", 403);
  }
}

export function requireAdmin(principal: Principal | null | undefined): asserts principal is Principal {
  if (!principal) {
    throw new AppError(ErrorCode.Unauthorized, "Authentication required", 401);
  }
  if (principal.status !== "active") {
    throw new AppError(ErrorCode.AccountDisabled, "Account is not active", 403);
  }
  if (!ADMIN_ROLES.has(principal.role)) {
    throw new AppError(ErrorCode.ForbiddenRole, "Admin access required", 403);
  }
}

export function requireAdminWrite(principal: Principal | null | undefined): asserts principal is Principal {
  requireAdmin(principal);
  if (!ADMIN_WRITE_ROLES.has(principal.role)) {
    throw new AppError(ErrorCode.ForbiddenRole, "Write access required", 403, {
      role: principal.role,
    });
  }
}

export function requireScope(principal: Principal | null | undefined, scope: string): asserts principal is Principal {
  if (!principal) {
    throw new AppError(ErrorCode.Unauthorized, "Authentication required", 401);
  }
  if (principal.status !== "active") {
    throw new AppError(ErrorCode.AccountDisabled, "Account is not active", 403);
  }
  if (principal.role === UserRole.SuperAdmin || principal.role === UserRole.Admin) return;
  if (!principal.scopes || !principal.scopes.includes(scope)) {
    throw new AppError(ErrorCode.ForbiddenRole, `Missing scope: ${scope}`, 403);
  }
}

/** Ownership guard — throws IDOR_FORBIDDEN if mismatch. */
export function requireOwnership(principal: Principal, ownerId: string): void {
  if (principal.id === ownerId) return;
  if (ADMIN_ROLES.has(principal.role)) return;
  throw new AppError(ErrorCode.IdorForbidden, "Access denied for this resource", 403);
}
