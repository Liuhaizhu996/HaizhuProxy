// @haizhu/providers/adapter — ProxyProviderAdapter interface.
// Any new upstream provider implements this interface; business code depends
// only on the abstraction, never on concrete adapters.

import type { NodeProtocol, NodeType } from "@haizhu/contracts";

export interface ProviderProduct {
  id: string;
  name: string;
  type: NodeType;
  trafficBytes: number | null;
  durationDays: number | null;
  countries: string[];
  protocols: NodeProtocol[];
  priceCents: number;
  unit: "GB" | "IP" | "Port" | "Day";
}

export interface ProviderCountry {
  code: string;
  name: string;
  regions: string[];
  nodeCount: number;
}

export interface NodeFilter {
  country?: string;
  region?: string;
  type?: NodeType;
  protocol?: NodeProtocol;
  limit?: number;
}

export interface ProviderNode {
  id: string;
  host: string;
  port: number;
  protocol: NodeProtocol;
  type: NodeType;
  country: string;
  region?: string;
  city?: string;
  upstreamUsername?: string;
  upstreamPassword?: string;
  /** Optional explicit metering hint — null means unknown / unsupported. */
  supportsUsageApi: boolean;
}

export interface EndpointSpec {
  country: string;
  region?: string;
  type: NodeType;
  protocol: NodeProtocol;
  sessionType: "rotating" | "sticky" | "static";
  trafficBytes: number;
  durationDays?: number;
}

export interface ProviderEndpoint {
  id: string;
  host: string;
  port: number;
  username: string;
  password: string;
  protocol: NodeProtocol;
  expiresAt: string | null;
}

export interface UsageReport {
  uploadBytes: number;
  downloadBytes: number;
  totalBytes: number;
  connections: number;
  asOf: string;
}

export interface HealthReport {
  ok: boolean;
  latencyMs: number;
  reason?: string;
}

/**
 * Pluggable adapter for upstream proxy providers.
 * Future providers only need to implement this — no business code changes.
 */
export interface ProxyProviderAdapter {
  readonly slug: string;
  /** Validate credentials / obtain auth token. Throws on failure. */
  authenticate(): Promise<void>;
  listProducts(): Promise<ProviderProduct[]>;
  listCountries(): Promise<ProviderCountry[]>;
  fetchNodes(filter: NodeFilter): Promise<ProviderNode[]>;
  createEndpoint(spec: EndpointSpec): Promise<ProviderEndpoint>;
  /**
   * Returns null when the provider exposes no reliable Usage API.
   * The Node Manager then flags the node as `metering_mode = unsupported`
   * and the console shows the honesty badge.
   */
  getUsage(endpointId: string): Promise<UsageReport | null>;
  checkHealth(nodeId: string): Promise<HealthReport>;
  revoke(endpointId: string): Promise<void>;
}

export abstract class BaseProxyProviderAdapter implements ProxyProviderAdapter {
  abstract readonly slug: string;
  constructor(
    protected readonly baseUrl: string,
    protected readonly credentials: Record<string, unknown>
  ) {}
  abstract authenticate(): Promise<void>;
  abstract listProducts(): Promise<ProviderProduct[]>;
  abstract listCountries(): Promise<ProviderCountry[]>;
  abstract fetchNodes(filter: NodeFilter): Promise<ProviderNode[]>;
  abstract createEndpoint(spec: EndpointSpec): Promise<ProviderEndpoint>;
  abstract getUsage(endpointId: string): Promise<UsageReport | null>;
  abstract checkHealth(nodeId: string): Promise<HealthReport>;
  abstract revoke(endpointId: string): Promise<void>;
}
