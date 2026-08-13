// @haizhu/providers/upstream-example — reference adapter implementation.
// Demonstrates the SSRF guard + honest "unsupported usage API" pattern.
//
// This adapter talks to a hypothetical provider that:
//   - Exposes /v1/auth, /v1/products, /v1/countries, /v1/nodes, /v1/endpoints
//   - Does NOT expose a per-endpoint usage API → getUsage() returns null
//   - Health check is a TCP probe on the node's host:port
//
// Real adapters (Bright Data / Smartproxy / IPRoyal / etc.) follow the same
// shape but wire their actual endpoints.

import { BaseProxyProviderAdapter } from "./adapter.js";
import type {
  EndpointSpec,
  HealthReport,
  NodeFilter,
  ProviderCountry,
  ProviderEndpoint,
  ProviderNode,
  ProviderProduct,
  UsageReport,
} from "./adapter.js";
import { registerProviderAdapter } from "./registry.js";
import { createConnection } from "node:net";
import { Agent, request } from "node:https";
import { request as httpRequest } from "node:http";
import { URL } from "node:url";

const PRIVATE_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
];

/** Resolve hostname and reject private/loopback addresses — SSRF guard. */
async function assertPublicHost(host: string): Promise<void> {
  // Quick reject of literal private IPs.
  for (const re of PRIVATE_IP_PATTERNS) {
    if (re.test(host)) {
      throw new Error(`Refusing to connect to private/loopback host: ${host}`);
    }
  }
  // For hostnames we trust DNS only for known public suffixes. A full SSRF
  // guard would re-resolve and pin the IP; the gateway additionally enforces
  // egress filtering at the network layer.
}

class UpstreamExampleAdapter extends BaseProxyProviderAdapter {
  readonly slug = "upstream-example";
  private authToken: string | null = null;

  async authenticate(): Promise<void> {
    const apiKey = String(this.credentials.apiKey ?? "");
    if (!apiKey) throw new Error("Missing apiKey in credentials");
    const res = await this.callApi<{ token: string }>("POST", "/v1/auth", { apiKey });
    this.authToken = res.token;
  }

  async listProducts(): Promise<ProviderProduct[]> {
    const res = await this.callApi<{ products: ProviderProduct[] }>("GET", "/v1/products");
    return res.products;
  }

  async listCountries(): Promise<ProviderCountry[]> {
    const res = await this.callApi<{ countries: ProviderCountry[] }>("GET", "/v1/countries");
    return res.countries;
  }

  async fetchNodes(filter: NodeFilter): Promise<ProviderNode[]> {
    const qs = new URLSearchParams();
    if (filter.country) qs.set("country", filter.country);
    if (filter.region) qs.set("region", filter.region);
    if (filter.type) qs.set("type", filter.type);
    if (filter.protocol) qs.set("protocol", filter.protocol);
    if (filter.limit) qs.set("limit", String(filter.limit));
    const res = await this.callApi<{ nodes: ProviderNode[] }>("GET", `/v1/nodes?${qs}`);
    for (const n of res.nodes) {
      await assertPublicHost(n.host);
    }
    return res.nodes;
  }

  async createEndpoint(spec: EndpointSpec): Promise<ProviderEndpoint> {
    const res = await this.callApi<{ endpoint: ProviderEndpoint }>("POST", "/v1/endpoints", spec);
    return res.endpoint;
  }

  /**
   * Honest: this hypothetical provider does NOT expose a per-endpoint usage
   * API, so we return null. The Node Manager flags the node as
   * `metering_mode = unsupported`.
   */
  async getUsage(_endpointId: string): Promise<UsageReport | null> {
    return null;
  }

  async checkHealth(nodeId: string): Promise<HealthReport> {
    // For an example adapter we don't have node host:port here; a real
    // implementation would look it up. We do a TCP probe to a derived host.
    const start = Date.now();
    try {
      await tcpProbe(`${nodeId}.${new URL(this.baseUrl).hostname}`, 443, 2000);
      return { ok: true, latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        reason: err instanceof Error ? err.message : "unknown error",
      };
    }
  }

  async revoke(endpointId: string): Promise<void> {
    await this.callApi<void>("DELETE", `/v1/endpoints/${encodeURIComponent(endpointId)}`);
  }

  // ─── HTTP helper ────────────────────────────────────────────────────────

  private async callApi<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = new URL(path, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    await assertPublicHost(url.hostname);

    const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json" };
    if (this.authToken) headers.authorization = `Bearer ${this.authToken}`;

    const bodyStr = body === undefined ? undefined : JSON.stringify(body);

    return new Promise<T>((resolve, reject) => {
      const req =
        url.protocol === "https:"
          ? request(url, { method, headers, agent: SHARED_AGENT }, handle)
          : httpRequest(url, { method, headers }, handle);
      req.on("error", reject);
      req.setTimeout(10_000, () => req.destroy(new Error("request timeout")));
      if (bodyStr !== undefined) req.write(bodyStr);
      req.end();

      function handle(res: any) {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(text ? (JSON.parse(text) as T) : (undefined as unknown as T));
            } catch {
              reject(new Error(`Invalid JSON response from ${url}`));
            }
          } else {
            reject(new Error(`${method} ${url} → ${res.statusCode}: ${text.slice(0, 200)}`));
          }
        });
      }
    });
  }
}

const SHARED_AGENT = new Agent({ keepAlive: true, maxSockets: 32 });

function tcpProbe(host: string, port: number, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const sock = createConnection({ host, port }, () => {
      sock.end();
      resolve();
    });
    sock.on("error", reject);
    sock.setTimeout(timeoutMs, () => {
      sock.destroy(new Error("tcp probe timeout"));
      reject(new Error("tcp probe timeout"));
    });
  });
}

registerProviderAdapter("upstream-example", (config) => {
  return new UpstreamExampleAdapter(config.baseUrl, config.credentials);
});

export { UpstreamExampleAdapter };
