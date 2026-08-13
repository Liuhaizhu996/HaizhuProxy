// apps/worker/src/jobs.ts — Recurring background jobs.
import { runHealthChecks } from "./health-check.js";
import { aggregateTrafficCounters } from "./traffic-agg.js";
import { expirePastCdksJob, expireEndpointsJob, purgeExpiredSessionsJob } from "./housekeeping.js";
import { logger } from "./logger.js";

interface JobDef {
  name: string;
  intervalMs: number;
  fn: () => Promise<unknown>;
}

const JOBS: JobDef[] = [
  { name: "health-check", intervalMs: 60_000, fn: runHealthChecks },
  { name: "traffic-aggregate", intervalMs: 30_000, fn: aggregateTrafficCounters },
  { name: "housekeeping:expire-cdk", intervalMs: 5 * 60_000, fn: expirePastCdksJob },
  { name: "housekeeping:expire-endpoints", intervalMs: 5 * 60_000, fn: expireEndpointsJob },
  { name: "housekeeping:purge-sessions", intervalMs: 60 * 60_000, fn: purgeExpiredSessionsJob },
];

const timers: NodeJS.Timeout[] = [];

export function startScheduler(): void {
  for (const job of JOBS) {
    // Run once immediately (in background) then schedule
    void runJob(job);
    const timer = setInterval(() => void runJob(job), job.intervalMs);
    timers.push(timer);
    logger.info({ job: job.name, intervalMs: job.intervalMs }, "scheduled job");
  }
}

export function stopScheduler(): void {
  for (const t of timers) clearInterval(t);
  timers.length = 0;
}

async function runJob(job: JobDef): Promise<void> {
  const start = Date.now();
  try {
    const result = await job.fn();
    logger.debug({ job: job.name, ms: Date.now() - start, result }, "job completed");
  } catch (err) {
    logger.error({ job: job.name, err, ms: Date.now() - start }, "job failed");
  }
}
