// apps/worker/src/index.ts — HaizhuProxy background worker entry.
import { loadEnv } from "@haizhu/config";
import { logger } from "./logger.js";
import { startScheduler, stopScheduler } from "./jobs.js";

async function main(): Promise<void> {
  loadEnv();
  logger.info("HaizhuProxy worker starting");
  startScheduler();

  const shutdown = (sig: string) => {
    logger.info({ sig }, "shutting down worker");
    stopScheduler();
    setTimeout(() => process.exit(0), 500);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

void main().catch((err) => {
  logger.fatal({ err }, "worker failed to start");
  process.exit(1);
});
