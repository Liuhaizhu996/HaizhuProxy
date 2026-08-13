// apps/api/src/lib/http.ts — Fastify HTTP helpers (response envelopes + error mapping).
import type { FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { AppError, ErrorCode } from "@haizhu/shared";
import { logger } from "./logger.js";

export function ok<T>(reply: FastifyReply, data: T, status = 200): FastifyReply {
  return reply.code(status).send({ data });
}

export function paginated<T>(reply: FastifyReply, items: T[], total: number, page: number, pageSize: number): FastifyReply {
  return reply.code(200).send({ data: { items, total, page, pageSize } });
}

export function noContent(reply: FastifyReply): FastifyReply {
  return reply.code(204).send();
}

export function fail(reply: FastifyReply, code: string, message: string, status: number, details?: Record<string, unknown>): FastifyReply {
  return reply.code(status).send({ error: { code, message, details } });
}

/**
 * Central error handler. Maps AppError → JSON:API error envelope.
 * Zod errors → 422 with field details.
 * Unknown errors → 500 (logged).
 */
export function handleError(err: unknown, req: FastifyRequest, reply: FastifyReply): void {
  if (err instanceof ZodError) {
    fail(reply, ErrorCode.ValidationFailed, "Validation failed", 422, {
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
    return;
  }
  if (err instanceof AppError) {
    fail(reply, err.code, err.message, err.httpStatus, err.details);
    return;
  }
  // Database errors with code 23505 → conflict
  if (err && typeof err === "object" && "code" in err && (err as any).code === "23505") {
    fail(reply, ErrorCode.Conflict, "Resource already exists", 409);
    return;
  }
  logger.error({ err, url: req.url, method: req.method }, "Unhandled error");
  fail(reply, ErrorCode.Internal, "Internal server error", 500);
}

export function getClientIp(req: FastifyRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.ip;
}

export function getUserAgent(req: FastifyRequest): string {
  const ua = req.headers["user-agent"];
  return typeof ua === "string" ? ua.slice(0, 512) : "";
}
