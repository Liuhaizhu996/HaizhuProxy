// apps/api/src/lib/logger.ts — structured logging (pino).
import pino from "pino";
import { loadEnv } from "@haizhu/config";

const env = loadEnv();

export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "haizhuproxy-api", env: env.APP_ENV },
  redact: {
    paths: [
      "password",
      "newPassword",
      "currentPassword",
      "confirmPassword",
      "refreshToken",
      "accessToken",
      "authorization",
      "*.botToken",
      "*.webhookSecret",
      "bot_token_enc",
      "webhook_secret_enc",
      "password_enc",
      "upstream_password_enc",
      "key_hash",
      "refresh_token_hash",
    ],
    censor: "[REDACTED]",
  },
  transport:
    env.NODE_ENV === "development"
      ? { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:standard" } }
      : undefined,
});
