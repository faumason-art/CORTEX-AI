/**
 * Provider-independent endpoint routing.
 *
 * Browser-safe core used by the server provider registry. It selects configured
 * endpoints by capability and priority, dispatches requests through the shared
 * model-provider contract, and falls back only before streamed content is
 * emitted. Credentials never enter this module.
 */
import type {
  CortexProvider,
  CortexProviderRequest,
  CortexProviderResult,
} from "./core";
import {
  selectProviderCandidates,
  type ProviderProfileInput,
} from "./provider-catalog";

export interface RoutedEndpoint {
  profile: ProviderProfileInput;
  provider: CortexProvider;
  model: string;
}

export interface ProviderRoutingHooks {
  onSuccess?: (providerId: string) => void;
  onFailure?: (providerId: string, message: string, wasRequest: boolean) => void;
}

/**
 * Additional endpoints must receive their own configured model. The primary
 * endpoint honours an explicit router model override (fast/deep/verify) and
 * otherwise uses its configured default.
 */
export function modelForEndpoint(
  endpoint: RoutedEndpoint,
  request: CortexProviderRequest,
): string {
  if (endpoint.profile.role === "primary") {
    return request.model || endpoint.model;
  }
  return endpoint.model;
}

export class ProviderRouter implements CortexProvider {
  readonly name = "CORTEX provider registry";
  private readonly endpoints: RoutedEndpoint[];
  private readonly hooks: ProviderRoutingHooks;

  constructor(endpoints: RoutedEndpoint[], hooks: ProviderRoutingHooks = {}) {
    this.endpoints = endpoints;
    this.hooks = hooks;
  }

  private candidates(request: CortexProviderRequest, requiresStreaming: boolean): RoutedEndpoint[] {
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

  private failure(endpoint: RoutedEndpoint, error: unknown): void {
    this.hooks.onFailure?.(
      endpoint.profile.id,
      error instanceof Error ? error.message : String(error),
      true,
    );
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
          model: modelForEndpoint(endpoint, request),
        });
        this.hooks.onSuccess?.(endpoint.profile.id);
        return result;
      } catch (error) {
        lastError = error;
        this.failure(endpoint, error);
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
          { ...request, model: modelForEndpoint(endpoint, request) },
          (delta) => {
            emitted = true;
            onDelta(delta);
          },
        );
        this.hooks.onSuccess?.(endpoint.profile.id);
        return result;
      } catch (error) {
        lastError = error;
        this.failure(endpoint, error);
        // A partially emitted stream cannot be safely replayed on another model.
        if (emitted) throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("All configured model providers failed.");
  }
}
