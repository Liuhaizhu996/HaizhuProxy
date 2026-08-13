// apps/worker/src/housekeeping.ts — Periodic housekeeping jobs.
import * as db from "@haizhu/database";
import { logger } from "./logger.js";

export async function expirePastCdksJob(): Promise<number> {
  const n = await db.expirePastCdks();
  if (n > 0) logger.info({ expired: n }, "expired past-due CDKs");
  return n;
}

export async function expireEndpointsJob(): Promise<number> {
  const n = await db.expireEndpoints();
  if (n > 0) logger.info({ expired: n }, "expired past-due endpoints");
  return n;
}

export async function purgeExpiredSessionsJob(): Promise<number> {
  const n = await db.purgeExpiredSessions();
  if (n > 0) logger.info({ purged: n }, "purged expired sessions");
  return n;
}
