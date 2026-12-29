import "server-only";
import {
  createGuardedModelProvider,
  readModelEnv,
  readModelProviderConfig,
  sanitizeModelErrorMessage,
  type ModelProviderConfig,
} from "./provider";
import { ModelNotConfiguredError } from "./errors";
import {
  listProviderProfiles,
  normaliseProviderBaseUrl,
  publicProviderHealth,
  selectProviderCandidates,
  type ProviderHealthSnapshot,
  type ProviderProfileInput,
  type PublicProviderHealth,
} from "../provider-catalog";
import type {
  CortexProvider,
  CortexProviderRequest,
  CortexProviderResult,
} from "../core";

/**
 * Model-agnostic endpoint registry.
 *
 * Independent providers are declared through environment variables and all
 * use the existing bounded OpenAI-compatible adapter. Requests select a
 * configured endpoint by capability and priority, then fall back only when a
 * provider fails before emitting any streamed content. Keys stay server-side
 * and are never included in status or error output.
 */

interface Endpoint {
  profile: ProviderProfileInput;
  provider: CortexProvider;
  model: string;
}

interface RegistryProcessState {
  health: Map<string, ProviderHealthSnapshot>;
}

const globalRegistry = globalThis as typeof globalThis & {
  __cortexProviderHealth?: RegistryProcessState;
};
const processRegistry: RegistryProcessState = (globalRegistry.__cortexProviderHealth ??= {
  health: new Map<string, ProviderHealthSnapshot>(),
});

function nowIso(): string {
  return new Date().toISOString();
}

function markSuccess(id: string): void {
  const current = processRegistry.health.get(id);
  processRegistry.health.set(id, {
    ...current,
    state: "READY",
    lastSuccessAt: nowIso(),
    requestCount: (current?.requestCount ?? 0) + 1,
  });
}

function markFailure(id: string, message: string, wasRequest: boolean): void {
  const current = processRegistry.health.get(id);
  processRegistry.health.set(id, {
    ...current,
    state: "ERROR",
    lastFailureAt: nowIso(),
    lastError: sanitizeModelErrorMessage(message),
    requestCount: (current?.requestCount ?? 0) + (wasRequest ? 1 : 0),
    failureCount: (current?.failureCount ?? 0) + 1,
  });
}

function extraEndpointConfig(profile: ProviderProfileInput): ModelProviderConfig | null {
  if (profile.role === "primary") return readModelProviderConfig();
  if (!profile.apiKey || !profile.model || !profile.baseUrl || profile.invalid.length) {
    return null;
  }
  const url = normaliseProviderBaseUrl(profile.baseUrl);
  if (!url.valid) return null;
  return {
    apiKey: profile.apiKey,
    model: profile.model,
    baseUrl: url.baseUrl,
    timeoutMs: 60_000,
    maxTokens: 4_000,
    temperature: 0.4,
  };
}

/**
 * Returns sanitized provider health and capability descriptors for Settings.
 * This never makes a billable request and never returns credential values.
 */
export function getProviderRegistryStatus(
  env: Record<string, string | undefined> = process.env,
): {
  mode: "model-agnostic-registry";
  configuredProviders: number;
  totalProviders: number;
  profiles: PublicProviderHealth[];
  routing: {
    order: "priority";
    capabilityAware: true;
    fallbackBeforeStreamContent: true;
    retriesPerEndpoint: 1;
    timeoutMs: number;
    cooldown: "none";
  };
} {
  const profiles = listProviderProfiles(env).map((profile) =>
    publicProviderHealth(profile, processRegistry.health.get(profile.id)),
  );
  return {
    mode: "model-agnostic-registry",
    configuredProviders: profiles.filter((profile) => profile.configured).length,
    totalProviders: profiles.length,
    profiles,
    routing: {
      order: "priority",
      capabilityAware: true,
      fallbackBeforeStreamContent: true,
      retriesPerEndpoint: 1,
      timeoutMs: 60_000,
      cooldown: "none",
    },
  };
}

class ProviderRegistry implements CortexProvider {
  readonly name = "CORTEX provider registry";
  private readonly endpoints: Endpoint[];

  constructor(endpoints: Endpoint[]) {
    this.endpoints = endpoints;
  }

  private candidates(request: CortexProviderRequest, requiresStreaming: boolean): Endpoint[] {
    const publicProfiles = this.endpoints.map((endpoint) => ({
      id: endpoint.profile.id,
      label: endpoint.profile.label,
      provider: endpoint.profile.provider,
      model: endpoint.model,
      baseUrlHost: null,
      configured: true,
      priority: endpoint.profile.priority,
      tiers: endpoint.profile.tiers,
      capabilities: endpoint.profile.capabilities,
      missing: [],
      invalid: [],
      warnings: [],
      role: endpoint.profile.role,
      requiredEnv: [],
      optionalEnv: [],
    }));
    const selectedIds = new Set(
      selectProviderCandidates(publicProfiles, {
        requiresTools: Boolean(request.tools?.length),
        requiresStreaming,
      }).map((profile) => profile.id),
    );
    return this.endpoints.filter((endpoint) => selectedIds.has(endpoint.profile.id));
  }

  async complete(request: CortexProviderRequest): Promise<CortexProviderResult> {
    const candidates = this.candidates(request, false);
    if (!candidates.length) {
      throw new Error("No configured model provider supports this request.");
    }
    let lastError: unknown = null;
    for (const endpoint of candidates) {
      try {
        const result = await endpoint.provider.complete({
          ...request,
          model: request.model || endpoint.model,
        });
        markSuccess(endpoint.profile.id);
        return result;
      } catch (error) {
        lastError = error;
        markFailure(
          endpoint.profile.id,
          error instanceof Error ? error.message : String(error),
          true,
        );
      }
    }
    throw lastError instanceof Error ? lastError : new Error("All configured model providers failed.");
  }

  async stream(
    request: CortexProviderRequest,
    onDelta: (delta: string) => void,
  ): Promise<CortexProviderResult> {
    const candidates = this.candidates(request, true);
    if (!candidates.length) {
      throw new Error("No configured model provider supports streaming for this request.");
    }
    let lastError: unknown = null;
    for (const endpoint of candidates) {
      let emitted = false;
      try {
        if (!endpoint.provider.stream) {
          throw new Error(`Model provider ${endpoint.profile.label} does not support streaming.`);
        }
        const result = await endpoint.provider.stream(
          { ...request, model: request.model || endpoint.model },
          (delta) => {
            emitted = true;
            onDelta(delta);
          },
        );
        markSuccess(endpoint.profile.id);
        return result;
      } catch (error) {
        lastError = error;
        markFailure(
          endpoint.profile.id,
          error instanceof Error ? error.message : String(error),
          true,
        );
        // A partially emitted stream cannot be safely replayed on another model.
        if (emitted) throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("All configured model providers failed.");
  }
}

/**
 * Builds the shared provider registry. Additional configured providers are
 * ordered by priority and act as fallbacks to the primary Openbase endpoint.
 */
export function createProviderRegistry(
  env: Record<string, string | undefined> = process.env,
): CortexProvider {
  const modelEnv = readModelEnv();
  if (!modelEnv.configured) {
    throw new ModelNotConfiguredError(modelEnv.missing, modelEnv.invalid, modelEnv.warnings);
  }

  const endpoints: Endpoint[] = [];
  for (const profile of listProviderProfiles(env)) {
    const config = extraEndpointConfig(profile);
    if (!config) continue;
    endpoints.push({
      profile,
      provider: createGuardedModelProvider(config),
      model: config.model,
    });
  }

  if (!endpoints.length) {
    throw new ModelNotConfiguredError(modelEnv.missing, modelEnv.invalid, modelEnv.warnings);
  }
  return new ProviderRegistry(endpoints);
}
