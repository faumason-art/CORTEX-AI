/**
 * Provider-independent model endpoint catalog.
 *
 * Browser-safe pure helpers only. Secret values passed in an environment map
 * are never included in returned descriptors, error text or public status.
 */

export type ProviderCapability =
  | "chat"
  | "streaming"
  | "tools"
  | "structured-outputs"
  | "reasoning";

export type ProviderState = "READY" | "UNCONFIGURED" | "ERROR" | "DISABLED";

export interface ProviderProfileInput {
  id: string;
  label: string;
  provider: string;
  apiKey: string;
  model: string;
  baseUrl: string;
  priority: number;
  tiers: string[];
  capabilities: ProviderCapability[];
  invalid: string[];
  warnings: string[];
  missing: string[];
  role: "primary" | "additional";
}

export interface PublicProviderProfile {
  id: string;
  label: string;
  provider: string;
  model: string | null;
  baseUrlHost: string | null;
  configured: boolean;
  priority: number;
  tiers: string[];
  capabilities: ProviderCapability[];
  missing: string[];
  invalid: string[];
  warnings: string[];
  role: "primary" | "additional";
  requiredEnv: string[];
  optionalEnv: string[];
}

export interface ProviderHealthSnapshot {
  state?: "READY" | "ERROR";
  lastSuccessAt?: string;
  lastFailureAt?: string;
  lastError?: string;
  requestCount?: number;
  failureCount?: number;
}

export interface PublicProviderHealth extends PublicProviderProfile {
  state: ProviderState;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
  requestCount: number;
  failureCount: number;
}

const OPENAI_COMPATIBLE_DEFAULTS: Record<string, { baseUrl: string; label: string }> = {
  OPENAI: { baseUrl: "https://api.openai.com/v1", label: "OpenAI" },
  OPENROUTER: { baseUrl: "https://openrouter.ai/api/v1", label: "OpenRouter" },
  GROQ: { baseUrl: "https://api.groq.com/openai/v1", label: "Groq" },
  MISTRAL: { baseUrl: "https://api.mistral.ai/v1", label: "Mistral AI" },
  TOGETHER: { baseUrl: "https://api.together.xyz/v1", label: "Together AI" },
  DEEPSEEK: { baseUrl: "https://api.deepseek.com/v1", label: "DeepSeek" },
  XAI: { baseUrl: "https://api.x.ai/v1", label: "xAI" },
};

const ALL_CAPABILITIES: ProviderCapability[] = [
  "chat",
  "streaming",
  "tools",
  "structured-outputs",
  "reasoning",
];

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

export function normaliseProviderBaseUrl(
  raw: string,
): { valid: boolean; baseUrl: string; host: string | null; issue?: string } {
  const candidate = raw.trim();
  if (!candidate) {
    return { valid: false, baseUrl: "", host: null, issue: "A provider base URL is required." };
  }
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      return {
        valid: false,
        baseUrl: "",
        host: null,
        issue: "Provider base URL must be HTTPS with no credentials, query string or fragment.",
      };
    }
    return {
      valid: true,
      baseUrl: `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`,
      host: parsed.host,
    };
  } catch {
    return { valid: false, baseUrl: "", host: null, issue: "Provider base URL is invalid." };
  }
}

function parsePriority(raw: string | undefined, fallback: number): number {
  const value = Number(clean(raw));
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1000, Math.floor(value)));
}

function parseTiers(raw: string | undefined): string[] {
  const allowed = new Set(["fast", "balanced", "deep", "verify"]);
  const declared = clean(raw)
    .split(/[,\s]+/)
    .map((item) => item.toLowerCase())
    .filter((item) => allowed.has(item));
  return declared.length ? Array.from(new Set(declared)) : ["balanced"];
}

function parseCapabilities(raw: string | undefined): ProviderCapability[] {
  if (!clean(raw)) return [...ALL_CAPABILITIES];
  const allowed = new Set<string>(ALL_CAPABILITIES);
  const declared = clean(raw)
    .split(/[,\s]+/)
    .map((item) => item.toLowerCase())
    .filter((item): item is ProviderCapability => allowed.has(item));
  return declared.length ? Array.from(new Set(declared)) : ["chat"];
}

/**
 * Lists the primary provider (existing OPENBASE_* / CORTEX_MODEL_* contract)
 * and any additional OpenAI-compatible endpoints declared with:
 *
 *   CORTEX_PROVIDER_<ID>_API_KEY
 *   CORTEX_PROVIDER_<ID>_MODEL_NAME
 *   CORTEX_PROVIDER_<ID>_BASE_URL (optional for known providers)
 *   CORTEX_PROVIDER_<ID>_LABEL, _PRIORITY, _TIERS, _CAPABILITIES, _DISABLED
 *
 * Values are read from the supplied environment map and never returned.
 */
export function listProviderProfiles(
  env: Record<string, string | undefined>,
): ProviderProfileInput[] {
  const profiles: ProviderProfileInput[] = [];

  const openbaseKey = clean(env.OPENBASE_API_KEY);
  const cortexKey = clean(env.CORTEX_MODEL_API_KEY);
  const primaryKey = cortexKey || openbaseKey;
  const cortexModel = clean(env.CORTEX_MODEL_NAME);
  const openbaseModel = clean(env.OPENBASE_MODEL_NAME) || clean(env.OPENBASE_MODEL);
  const primaryModel = cortexModel || openbaseModel || (openbaseKey ? "openai/gpt-5.6-luna" : "");
  const explicitBaseUrl = clean(env.CORTEX_MODEL_BASE_URL);
  const openbaseBaseUrl = clean(env.OPENBASE_BASE_URL);
  const primaryBase =
    explicitBaseUrl ||
    openbaseBaseUrl ||
    (openbaseKey && !cortexKey ? "https://api.openbase.ai/v1" : "https://api.openai.com/v1");
  const primaryProvider =
    clean(env.CORTEX_MODEL_PROVIDER) ||
    (explicitBaseUrl || cortexKey ? "OpenAI-compatible" : "Openbase");
  const primaryUrl = normaliseProviderBaseUrl(primaryBase);
  const primaryMissing: string[] = [];
  if (!primaryKey) primaryMissing.push("OPENBASE_API_KEY");
  if (!primaryModel && primaryKey) primaryMissing.push("OPENBASE_MODEL_NAME");
  const primaryInvalid: string[] = [];
  const primaryWarnings: string[] = [];
  if (!primaryUrl.valid) {
    primaryInvalid.push("CORTEX_MODEL_BASE_URL");
    if (primaryUrl.issue) primaryWarnings.push(primaryUrl.issue);
  }

  profiles.push({
    id: "primary",
    label: primaryProvider,
    provider: primaryProvider,
    apiKey: primaryKey,
    model: primaryModel,
    baseUrl: primaryUrl.baseUrl,
    priority: 0,
    tiers: ["fast", "balanced", "deep", "verify"],
    capabilities: [...ALL_CAPABILITIES],
    invalid: primaryInvalid,
    warnings: primaryWarnings,
    missing: primaryMissing,
    role: "primary",
  });

  const ids = new Set<string>();
  for (const key of Object.keys(env)) {
    const match = /^CORTEX_PROVIDER_([A-Z0-9]+)_API_KEY$/.exec(key);
    if (match) ids.add(match[1]);
  }

  for (const id of Array.from(ids).sort()) {
    const prefix = `CORTEX_PROVIDER_${id}`;
    if (clean(env[`${prefix}_DISABLED`]).toLowerCase() === "true") continue;
    const apiKey = clean(env[`${prefix}_API_KEY`]);
    const model = clean(env[`${prefix}_MODEL_NAME`]) || clean(env[`${prefix}_MODEL`]);
    const builtin = OPENAI_COMPATIBLE_DEFAULTS[id];
    const rawBase = clean(env[`${prefix}_BASE_URL`]) || builtin?.baseUrl || "";
    const url = normaliseProviderBaseUrl(rawBase);
    const missing: string[] = [];
    const invalid: string[] = [];
    const warnings: string[] = [];
    if (!apiKey) missing.push(`${prefix}_API_KEY`);
    if (!model) missing.push(`${prefix}_MODEL_NAME`);
    if (!url.valid) {
      invalid.push(`${prefix}_BASE_URL`);
      if (url.issue) warnings.push(url.issue);
    }
    const label = clean(env[`${prefix}_LABEL`]) || builtin?.label || id.toLowerCase();
    profiles.push({
      id: id.toLowerCase(),
      label,
      provider: label,
      apiKey,
      model,
      baseUrl: url.baseUrl,
      priority: parsePriority(env[`${prefix}_PRIORITY`], profiles.length),
      tiers: parseTiers(env[`${prefix}_TIERS`]),
      capabilities: parseCapabilities(env[`${prefix}_CAPABILITIES`]),
      invalid,
      warnings,
      missing,
      role: "additional",
    });
  }

  return profiles.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
}

export function publicProviderProfile(profile: ProviderProfileInput): PublicProviderProfile {
  let host: string | null = null;
  if (profile.baseUrl) {
    try {
      host = new URL(profile.baseUrl).host;
    } catch {
      host = null;
    }
  }
  return {
    id: profile.id,
    label: profile.label,
    provider: profile.provider,
    model: profile.model || null,
    baseUrlHost: host,
    configured:
      Boolean(profile.apiKey && profile.model && profile.baseUrl) &&
      profile.invalid.length === 0,
    priority: profile.priority,
    tiers: profile.tiers,
    capabilities: profile.capabilities,
    missing: profile.missing,
    invalid: profile.invalid,
    warnings: profile.warnings,
    role: profile.role,
    requiredEnv: [`${profile.id === "primary" ? "OPENBASE" : `CORTEX_PROVIDER_${profile.id.toUpperCase()}`}_API_KEY`],
    optionalEnv: [
      profile.id === "primary" ? "OPENBASE_MODEL_NAME" : `CORTEX_PROVIDER_${profile.id.toUpperCase()}_MODEL_NAME`,
      profile.id === "primary" ? "OPENBASE_BASE_URL" : `CORTEX_PROVIDER_${profile.id.toUpperCase()}_BASE_URL`,
    ],
  };
}

export function publicProviderHealth(
  profile: ProviderProfileInput,
  health?: ProviderHealthSnapshot,
): PublicProviderHealth {
  const base = publicProviderProfile(profile);
  const state: ProviderState = !base.configured
    ? "UNCONFIGURED"
    : health?.state === "ERROR"
      ? "ERROR"
      : "READY";
  return {
    ...base,
    state,
    lastSuccessAt: health?.lastSuccessAt ?? null,
    lastFailureAt: health?.lastFailureAt ?? null,
    lastError: health?.lastError ? sanitizeProviderStatusError(health.lastError) : null,
    requestCount: health?.requestCount ?? 0,
    failureCount: health?.failureCount ?? 0,
  };
}

export function selectProviderCandidates<T extends PublicProviderProfile>(
  profiles: T[],
  requirement: { requiresTools?: boolean; requiresStreaming?: boolean; tier?: string } = {},
): T[] {
  return profiles
    .filter((profile) => {
      if (!profile.configured) return false;
      if (requirement.requiresTools && !profile.capabilities.includes("tools")) return false;
      if (requirement.requiresStreaming && !profile.capabilities.includes("streaming")) {
        return false;
      }
      if (requirement.tier && !profile.tiers.includes(requirement.tier)) return false;
      return true;
    })
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
}

export function sanitizeProviderStatusError(message: string): string {
  return message
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [redacted]")
    .replace(/\b(sk|ob|or|gsk|xai|pk)-[A-Za-z0-9._\-]{6,}\b/gi, "[redacted-key]")
    .replace(/api[_-]?key["'\s:=]+[A-Za-z0-9._\-]{6,}/gi, "api_key=[redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
}
