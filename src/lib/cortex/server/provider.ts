import "server-only";
import {
  OpenAICompatibleProvider,
  type CortexProvider,
  type CortexProviderRequest,
  type CortexProviderResult,
} from "../core";
import { ModelNotConfiguredError } from "./errors";

/**
 * Server-side model provider configuration.
 *
 * Supported: Openbase gateway (AppJet-supported OpenAI-compatible gateway)
 * and any other OpenAI-compatible chat completions endpoint.
 *
 * Primary environment:
 *   OPENBASE_API_KEY       - AppJet gateway key (server only)
 * Optional Openbase settings:
 *   OPENBASE_MODEL_NAME    - provider-prefixed model slug
 *                            (also accepts OPENBASE_MODEL)
 *   OPENBASE_BASE_URL      - defaults to https://api.openbase.ai/v1
 *
 * Existing custom-provider overrides are preserved:
 *   CORTEX_MODEL_API_KEY, CORTEX_MODEL_NAME, CORTEX_MODEL_BASE_URL,
 *   CORTEX_MODEL_TIMEOUT_MS, CORTEX_MODEL_MAX_TOKENS, CORTEX_MODEL_TEMPERATURE
 */

export const MODEL_REQUIRED_ENV = [
  "OPENBASE_API_KEY",
] as const;

export const MODEL_OPTIONAL_ENV = [
  "OPENBASE_MODEL_NAME",
  "OPENBASE_BASE_URL",
  "CORTEX_MODEL_API_KEY",
  "CORTEX_MODEL_NAME",
  "CORTEX_MODEL_BASE_URL",
  "CORTEX_MODEL_PROVIDER",
  "CORTEX_MODEL_TIMEOUT_MS",
  "CORTEX_MODEL_MAX_TOKENS",
  "CORTEX_MODEL_TEMPERATURE",
  "CORTEX_MODEL_STREAMING",
] as const;

const OPENBASE_BASE_URL = "https://api.openbase.ai/v1";
const OPENBASE_DEFAULT_MODEL = "openai/gpt-5.6-luna";
const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_TOKENS = 4_000;
const DEFAULT_TEMPERATURE = 0.4;
const MAX_ATTEMPTS = 2;

export interface ModelProviderConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
  maxTokens: number;
  temperature: number;
}

export interface ModelEnvSummary {
  configured: boolean;
  provider: string;
  model: string | null;
  streaming?: boolean;
  baseUrlHost: string | null;
  missing: string[];
  invalid: string[];
  warnings: string[];
}

interface NormalisedBaseUrl {
  baseUrl: string;
  host: string | null;
  valid: boolean;
  issue?: string;
}

function normaliseBaseUrl(raw: string | undefined): NormalisedBaseUrl {
  const candidate = (raw ?? "").trim();
  if (!candidate) {
    return { baseUrl: DEFAULT_BASE_URL, host: new URL(DEFAULT_BASE_URL).host, valid: true };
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
        baseUrl: "",
        host: null,
        valid: false,
        issue: "CORTEX_MODEL_BASE_URL must be an HTTPS URL with no embedded credentials, query or fragment.",
      };
    }
    const baseUrl = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
    return { baseUrl, host: parsed.host, valid: true };
  } catch {
    return {
      baseUrl: "",
      host: null,
      valid: false,
      issue: "CORTEX_MODEL_BASE_URL must be an HTTPS URL with no embedded credentials, query or fragment.",
    };
  }
}

interface ParsedModelValues {
  apiKey: string;
  model: string;
  provider: string;
  url: NormalisedBaseUrl;
  timeoutMs: number;
  maxTokens: number;
  temperature: number;
  invalid: string[];
  warnings: string[];
}

type EnvMap = Record<string, string | undefined>;

function parseModelValues(env: EnvMap = process.env): ParsedModelValues {
  const invalid: string[] = [];
  const warnings: string[] = [];
  const openbaseKey = (env.OPENBASE_API_KEY ?? "").trim();
  const cortexKey = (env.CORTEX_MODEL_API_KEY ?? "").trim();
  const apiKey = cortexKey || openbaseKey;
  const cortexModel = (env.CORTEX_MODEL_NAME ?? "").trim();
  const openbaseModel = (env.OPENBASE_MODEL_NAME ?? env.OPENBASE_MODEL ?? "").trim();
  const model = cortexModel || openbaseModel || (openbaseKey ? OPENBASE_DEFAULT_MODEL : "");
  const explicitBaseUrl = (env.CORTEX_MODEL_BASE_URL ?? "").trim();
  const openbaseBaseUrl = (env.OPENBASE_BASE_URL ?? "").trim();
  const rawBaseUrl = explicitBaseUrl || openbaseBaseUrl || (openbaseKey && !cortexKey ? OPENBASE_BASE_URL : undefined);
  const providerLabel = (env.CORTEX_MODEL_PROVIDER ?? "").trim();
  const provider = providerLabel || (explicitBaseUrl || cortexKey ? "OpenAI-compatible" : "Openbase");
  const url = normaliseBaseUrl(rawBaseUrl);
  if (!url.valid) {
    invalid.push("CORTEX_MODEL_BASE_URL");
    if (url.issue) warnings.push(url.issue);
  }

  const parseNumber = (
    name: string,
    raw: string | undefined,
    fallback: number,
    min: number,
    max: number,
    integer: boolean,
    label: string,
  ): number => {
    const value = (raw ?? "").trim();
    if (!value) return fallback;
    const parsed = Number(value);
    if (
      !Number.isFinite(parsed) ||
      (integer && !Number.isInteger(parsed)) ||
      parsed < min ||
      parsed > max
    ) {
      invalid.push(name);
      warnings.push(
        `${name} is invalid: expected ${label} between ${min} and ${max}; using the default ${fallback}.`,
      );
      return fallback;
    }
    return parsed;
  };

  return {
    apiKey,
    model,
    provider,
    url,
    timeoutMs: parseNumber(
      "CORTEX_MODEL_TIMEOUT_MS",
      env.CORTEX_MODEL_TIMEOUT_MS,
      DEFAULT_TIMEOUT_MS,
      5_000,
      120_000,
      true,
      "an integer",
    ),
    maxTokens: parseNumber(
      "CORTEX_MODEL_MAX_TOKENS",
      env.CORTEX_MODEL_MAX_TOKENS,
      DEFAULT_MAX_TOKENS,
      256,
      32_000,
      true,
      "an integer",
    ),
    temperature: parseNumber(
      "CORTEX_MODEL_TEMPERATURE",
      env.CORTEX_MODEL_TEMPERATURE,
      DEFAULT_TEMPERATURE,
      0,
      1,
      false,
      "a number",
    ),
    invalid,
    warnings,
  };
}

export function readModelEnv(env: EnvMap = process.env): ModelEnvSummary {
  const parsed = parseModelValues(env);
  const missing: string[] = [];

  if (!parsed.apiKey) missing.push("OPENBASE_API_KEY");
  if (!parsed.model && parsed.apiKey) missing.push("OPENBASE_MODEL_NAME");

  return {
    configured: missing.length === 0 && parsed.invalid.length === 0,
    provider: parsed.provider,
    model: parsed.model || null,
    streaming: (env.CORTEX_MODEL_STREAMING ?? "true").trim().toLowerCase() !== "false",
    baseUrlHost: parsed.url.host,
    missing,
    invalid: parsed.invalid,
    warnings: parsed.warnings,
  };
}

export function readModelProviderConfig(env: EnvMap = process.env): ModelProviderConfig | null {
  const parsed = parseModelValues(env);
  if (!parsed.apiKey || !parsed.model || !parsed.url.valid || parsed.invalid.length > 0) {
    return null;
  }
  return {
    apiKey: parsed.apiKey,
    model: parsed.model,
    baseUrl: parsed.url.baseUrl,
    timeoutMs: parsed.timeoutMs,
    maxTokens: parsed.maxTokens,
    temperature: parsed.temperature,
  };
}

export function sanitizeModelErrorMessage(message: string): string {
  return message
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [redacted]")
    .replace(/\bsk-[A-Za-z0-9._\-]{8,}\b/g, "[redacted-key]")
    .replace(/\bob_[A-Za-z0-9._\-]{8,}\b/g, "[redacted-key]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

function isRetryable(message: string): boolean {
  return /\((429|500|502|503|504)\)|timeout|timed out|fetch failed|ECONNRESET|socket/i.test(message);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Model provider timeout")), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wraps the existing OpenAI-compatible provider with a bounded timeout and
 * one retry for transient provider failures. Never logs or exposes keys.
 */
class GuardedProvider implements CortexProvider {
  readonly name: string;

  constructor(
    private readonly inner: CortexProvider,
    private readonly config: ModelProviderConfig,
  ) {
    this.name = inner.name;
  }

  async complete(request: CortexProviderRequest): Promise<CortexProviderResult> {
    const payload: CortexProviderRequest = {
      ...request,
      model: request.model || this.config.model,
      maxTokens: request.maxTokens ?? this.config.maxTokens,
      temperature: request.temperature ?? this.config.temperature,
    };

    let lastMessage = "Model provider request failed.";

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        return await withTimeout(this.inner.complete(payload), this.config.timeoutMs);
      } catch (error) {
        lastMessage = sanitizeModelErrorMessage(error instanceof Error ? error.message : String(error));
        if (attempt >= MAX_ATTEMPTS || !isRetryable(lastMessage)) break;
        await delay(400 * attempt);
      }
    }

    throw new Error(sanitizeModelErrorMessage(lastMessage) || "Model provider request failed.");
  }

  async stream(
    request: CortexProviderRequest,
    onDelta: (delta: string) => void,
  ): Promise<CortexProviderResult> {
    const payload: CortexProviderRequest = {
      ...request,
      model: request.model || this.config.model,
      maxTokens: request.maxTokens ?? this.config.maxTokens,
      temperature: request.temperature ?? this.config.temperature,
    };

    let lastMessage = "Model provider request failed.";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      let emitted = false;
      try {
        const emit = (delta: string) => {
          emitted = true;
          onDelta(delta);
        };
        if (this.inner.stream) {
          return await withTimeout(this.inner.stream(payload, emit), this.config.timeoutMs);
        }
        const result = await withTimeout(this.inner.complete(payload), this.config.timeoutMs);
        if (result.content) emit(result.content);
        return result;
      } catch (error) {
        lastMessage = sanitizeModelErrorMessage(error instanceof Error ? error.message : String(error));
        if (emitted) {
          throw new Error(sanitizeModelErrorMessage(lastMessage) || "Model stream interrupted.");
        }
        if (attempt >= MAX_ATTEMPTS || !isRetryable(lastMessage)) break;
        await delay(400 * attempt);
      }
    }
    throw new Error(sanitizeModelErrorMessage(lastMessage) || "Model provider request failed.");
  }
}

/**
 * Creates the server-side model provider from environment configuration.
 * Throws ModelNotConfiguredError when credentials/model are absent.
 */
export function createCortexProvider(): CortexProvider {
  const env = readModelEnv();
  if (!env.configured) {
    throw new ModelNotConfiguredError(env.missing, env.invalid, env.warnings);
  }

  const config = readModelProviderConfig();
  if (!config) {
    throw new ModelNotConfiguredError(env.missing, env.invalid, env.warnings);
  }

  const base = new OpenAICompatibleProvider({
    apiKey: config.apiKey,
    model: config.model,
    baseUrl: config.baseUrl,
    temperature: config.temperature,
    maxTokens: config.maxTokens,
  });

  return createGuardedModelProvider(config);
}

/** Builds a guarded endpoint from an already validated configuration. */
export function createGuardedModelProvider(config: ModelProviderConfig): CortexProvider {
  const base = new OpenAICompatibleProvider({
    apiKey: config.apiKey,
    model: config.model,
    baseUrl: config.baseUrl,
    temperature: config.temperature,
    maxTokens: config.maxTokens,
  });

  return new GuardedProvider(base, config);
}

export function modelFailure(error: unknown): { code: string; status: number; message: string } {
  const raw = sanitizeModelErrorMessage(error instanceof Error ? error.message : "Model provider request failed.");

  if (/\(401\)|\(403\)/.test(raw)) {
    return {
      code: "MODEL_AUTH_FAILED",
      status: 502,
      message:
        "The model provider rejected the configured credentials. Check OPENBASE_API_KEY (or CORTEX_MODEL_API_KEY) and model access in Settings → Environment variables.",
    };
  }
  if (/\(429\)/.test(raw)) {
    return {
      code: "MODEL_RATE_LIMITED",
      status: 503,
      message:
        "The model provider rate-limited or has insufficient credits for this request. Check provider billing or retry shortly.",
    };
  }
  if (/\(404\)/.test(raw)) {
    return {
      code: "MODEL_NOT_FOUND",
      status: 502,
      message:
        "The configured model name or endpoint was not found by the provider. Check OPENBASE_MODEL_NAME / CORTEX_MODEL_NAME and OPENBASE_BASE_URL / CORTEX_MODEL_BASE_URL.",
    };
  }
  if (/timeout/i.test(raw)) {
    return {
      code: "MODEL_TIMEOUT",
      status: 504,
      message: "The model provider did not respond in time. Try a narrower question.",
    };
  }
  return {
    code: "MODEL_PROVIDER_ERROR",
    status: 502,
    message: "The model provider returned an error. The request was not completed.",
  };
}
