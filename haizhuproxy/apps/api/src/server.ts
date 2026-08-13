// apps/api/src/server.ts — HaizhuProxy Control Plane API server.
import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { loadEnv } from "@haizhu/config";
import { logger } from "./lib/logger.js";
import { handleError, getClientIp } from "./lib/http.js";
import { getRedis } from "./lib/redis.js";
import { registerAuthPlugins } from "./plugins/auth.js";
import { registerAuditPlugin } from "./plugins/audit.js";
import { authRoutes } from "./routes/auth.js";
import { cdkRoutes } from "./routes/cdk.js";
import { proxyRoutes } from "./routes/proxies.js";
import { meRoutes } from "./routes/me.js";
import { usageRoutes } from "./routes/usage.js";
import { referenceRoutes } from "./routes/reference.js";
import { referralRoutes } from "./routes/referrals.js";
import { apiKeyRoutes } from "./routes/api_keys.js";
import { adminUserRoutes } from "./routes/admin_users.js";
import { adminNodeRoutes } from "./routes/admin_nodes.js";
import { adminCdkRoutes } from "./routes/admin_cdk.js";
import { adminSettingsRoutes } from "./routes/admin_settings.js";
import { adminDashboardRoutes } from "./routes/admin_dashboard.js";
import { supportRoutes } from "./routes/support.js";
import { internalRoutes } from "./routes/internal.js";

export async function buildServer(): Promise<FastifyInstance> {
  const env = loadEnv();
  const app = Fastify({
    logger: false, // we use pino directly with redaction
    trustProxy: true,
    bodyLimit: 5 * 1024 * 1024, // 5 MiB for node import
    ajv: {
      customOptions: {
        coerceTypes: true,
        useDefaults: true,
        removeAdditional: true,
      },
    },
  });

  // ─── Plugins ────────────────────────────────────────────────────────────
  await app.register(helmet, {
    contentSecurityPolicy: false, // API only — no scripts
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    noSniff: true,
    frameguard: { action: "deny" },
  });
  await app.register(cookie, { secret: env.SESSION_SECRET });
  await app.register(cors, {
    origin: env.API_CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_API_PER_MIN,
    timeWindow: "1 minute",
    redis: getRedis() as any,
    keyGenerator: (req: any) => {
      const principal = req.principal;
      if (principal) return `rl:user:${principal.id}`;
      return `rl:ip:${getClientIp(req)}`;
    },
    // @fastify/rate-limit types don't expose `skip` in all versions; cast to
    // satisfy tsc while keeping the runtime behavior.
    ...({ skip: (req: any) => req.url.startsWith("/internal/health") || req.url.startsWith("/api/docs") } as object),
  });

  await app.register(swagger, {
    swagger: {
      info: {
        title: "HaizhuProxy Control Plane API",
        description: "RESTful API for HaizhuProxy — premium global proxy distribution platform.",
        version: "1.0.0",
      },
      host: `localhost:${env.API_PORT}`,
      schemes: ["http", "https"],
      consumes: ["application/json"],
      produces: ["application/json"],
      securityDefinitions: {
        bearerAuth: { type: "apiKey", name: "Authorization", in: "header" },
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: "/api/docs" });

  // Custom plugins
  await registerAuthPlugins(app);
  await registerAuditPlugin(app);

  // ─── Error handler ──────────────────────────────────────────────────────
  app.setErrorHandler((err, req, reply) => {
    handleError(err, req, reply);
  });

  // ─── Metrics counter (increment per request) ────────────────────────────
  app.addHook("onResponse", async (req) => {
    if (req.url.startsWith("/internal/")) return;
    try {
      const redis = getRedis();
      await redis.incr("metrics:api_requests_total");
    } catch {
      // best-effort
    }
  });

  // ─── Routes — all under /api/v1 prefix ──────────────────────────────────
  await app.register(async (v1) => {
    await authRoutes(v1);
    await meRoutes(v1);
    await cdkRoutes(v1);
    await proxyRoutes(v1);
    await usageRoutes(v1);
    await referenceRoutes(v1);
    await referralRoutes(v1);
    await apiKeyRoutes(v1);
    await adminUserRoutes(v1);
    await adminNodeRoutes(v1);
    await adminCdkRoutes(v1);
    await adminSettingsRoutes(v1);
    await adminDashboardRoutes(v1);
    await supportRoutes(v1);
  }, { prefix: "/api/v1" });

  // Internal routes (no /api/v1 prefix; protected by shared secret)
  await internalRoutes(app);

  // Root health check
  app.get("/health", async (_req, reply) => reply.code(200).send({ status: "ok" }));

  return app;
}

async function start(): Promise<void> {
  const env = loadEnv();
  const app = await buildServer();
  // Pre-warm Redis
  getRedis();
  try {
    await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
    logger.info({ port: env.API_PORT, env: env.NODE_ENV }, "HaizhuProxy API listening");
  } catch (err) {
    logger.fatal({ err }, "Failed to start server");
    process.exit(1);
  }

  // Graceful shutdown
  const shutdown = async (sig: string) => {
    logger.info({ sig }, "shutting down");
    await app.close();
    const { closeRedis } = await import("./lib/redis.js");
    const { closePool } = await import("@haizhu/database");
    await closeRedis();
    await closePool();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  void start();
}
