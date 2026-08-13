// @haizhu/providers/registry — provider adapter registry.
// Adapters register themselves here; the API/worker looks them up by slug.
import type { ProxyProviderAdapter } from "./adapter.js";

const REGISTRY = new Map<string, (config: { baseUrl: string; credentials: Record<string, unknown>; config?: Record<string, unknown> }) => ProxyProviderAdapter>();

export function registerProviderAdapter(slug: string, factory: (config: { baseUrl: string; credentials: Record<string, unknown>; config?: Record<string, unknown> }) => ProxyProviderAdapter): void {
  REGISTRY.set(slug, factory);
}

export function getProviderAdapter(slug: string, config: { baseUrl: string; credentials: Record<string, unknown>; config?: Record<string, unknown> }): ProxyProviderAdapter {
  const factory = REGISTRY.get(slug);
  if (!factory) throw new Error(`Unknown provider adapter: ${slug}`);
  return factory(config);
}

export function listRegisteredAdapters(): string[] {
  return Array.from(REGISTRY.keys());
}

// Auto-register built-in adapters on import.
import "./upstream-example.js";
