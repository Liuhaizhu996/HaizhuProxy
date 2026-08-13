// apps/worker/src/health-check.ts — Node health probe + state machine.
//
// State machine (per ARCHITECTURE.md §7):
//   HEALTHY ──(N consecutive failures)──► DEGRADED ──(threshold failures)──► OFFLINE
//   OFFLINE ──(admin reactivate)──► HEALTHY
//   any ──(admin disable)──► DISABLED (never auto-deleted)
//
// Probe: TCP connect → optional auth handshake → latency sample.
import { createConnection } from "node:net";
import { query } from "@haizhu/database";
import { logger } from "./logger.js";

const DEGRADE_THRESHOLD = 2; // 2 consecutive failures → DEGRADED
const OFFLINE_THRESHOLD = 5; // 5 consecutive failures → OFFLINE
const PROBE_TIMEOUT_MS = 3000;

interface ProbeResult {
  ok: boolean;
  latencyMs: number | null;
  reason?: string;
}

async function tcpProbe(host: string, port: number, timeoutMs: number): Promise<ProbeResult> {
  const start = Date.now();
  return new Promise<ProbeResult>((resolve) => {
    const sock = createConnection({ host, port }, () => {
      const latency = Date.now() - start;
      sock.end();
      resolve({ ok: true, latencyMs: latency });
    });
    sock.on("error", (err) => {
      resolve({ ok: false, latencyMs: Date.now() - start, reason: err.message });
    });
    sock.setTimeout(timeoutMs, () => {
      sock.destroy(new Error("probe timeout"));
      resolve({ ok: false, latencyMs: Date.now() - start, reason: "timeout" });
    });
  });
}

export async function runHealthChecks(): Promise<{ probed: number; healthy: number; degraded: number; offline: number }> {
  // Only probe non-disabled nodes
  const res = await query<any>(
    `SELECT id, name, host, port, status, failure_count
       FROM proxy_nodes
      WHERE status IN ('healthy','degraded','offline')
      ORDER BY last_check_at ASC NULLS FIRST
      LIMIT 200`
  );
  let healthy = 0;
  let degraded = 0;
  let offline = 0;
  for (const n of res.rows) {
    const probe = await tcpProbe(n.host, n.port, PROBE_TIMEOUT_MS);
    const newFailureCount = probe.ok ? 0 : (n.failure_count || 0) + 1;
    let newStatus = n.status;
    if (probe.ok) {
      newStatus = "healthy";
      healthy++;
    } else if (newFailureCount >= OFFLINE_THRESHOLD) {
      newStatus = "offline";
      offline++;
    } else if (newFailureCount >= DEGRADE_THRESHOLD) {
      newStatus = "degraded";
      degraded++;
    } else {
      // First failure — keep current status but increment failure_count
      if (n.status === "healthy") healthy++;
      else if (n.status === "degraded") degraded++;
      else offline++;
    }
    const successRate = probe.ok ? 1.0 : Math.max(0, 1 - newFailureCount / 10);
    await query(
      `UPDATE proxy_nodes
          SET latency_ms = $2,
              last_check_at = NOW(),
              failure_count = $3,
              success_rate = $4,
              status = $5
        WHERE id = $1`,
      [n.id, probe.latencyMs, newFailureCount, successRate, newStatus]
    );
    if (!probe.ok) {
      logger.warn({ node: n.name, host: n.host, port: n.port, reason: probe.reason, newStatus }, "node probe failed");
    }
  }
  return { probed: res.rows.length, healthy, degraded, offline };
}
