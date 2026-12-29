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
  type ProviderHealthSnapshot,
  type ProviderProfileInput,
  type PublicProviderHealth,
} from "../provider-catalog";
import { ProviderRouter, type RoutedEndpoint } from "../provider-routing";
import type { CortexProvider } from "../core";

/**
 * Model-agnostic endpoint registry.
 *
 * Independent providers are declared through environment variables and all
 * use the existing bounded OpenAI-compatible adapter. Requests select a
 * configured endpoint by capability and priority, then fall back only when a
 * provider fails before emitting any streamed content. Keys stay server-side
 * and are never included in status or error output.
 */

function endpointProviderConfig(
  profile: ProviderProfileInput,
  env: Record<string, string | undefined>,
): ModelProviderConfig | null {
  if (profile.role === "primary") {
    return readModelProviderConfig(env);
  }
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

/**
 * Builds the shared provider registry. Configured endpoints are ordered by
 * priority, so any additional provider can run even when Openbase is unset.
 */
export function createProviderRegistry(
  env: Record<string, string | undefined> = process.env,
): CortexProvider {
  const modelEnv = readModelEnv(env);
  const endpoints: RoutedEndpoint[] = [];

  for (const profile of listProviderProfiles(env)) {
    const config = endpointProviderConfig(profile, env);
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

  return new ProviderRouter(endpoints, {
    onSuccess: markSuccess,
    onFailure: markFailure,
  });
}
