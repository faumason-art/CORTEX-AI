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
 * Supported: any OpenAI-compatible chat completions endpoint.
 * Required environment:
 *   CORTEX_MODEL_API_KEY  - provider API key (server only)
 *   CORTEX_MODEL_NAME     - model identifier, e.g. a supported GPT model
 * Optional:
 *   CORTEX_MODEL_BASE_URL - defaults to https://api.openai.com/v1
 */

export const MODEL_REQUIRED_ENV = [
  "CORTEX_MODEL_API_KEY",
  "CORTEX_MODEL_NAME",
] as const;

export const MODEL_OPTIONAL_ENV = ["CORTEX_MODEL_BASE_URL"] as const;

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
  baseUrlHost: string | null;
  missing: string[];
}

function readNumber(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function normaliseBaseUrl(raw: string | undefined): { baseUrl: string; host: string | null; valid: boolean } {
  const candidate = (raw ?? "").trim();
  if (!candidate) return { baseUrl: DEFAULT_BASE_URL, host: new URL(DEFAULT_BASE_URL).host, valid: true };
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") {
      return { baseUrl: "", host: null, valid: false };
    }
    const baseUrl = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
    return { baseUrl, host: parsed.host, valid: true };
  } catch {
    return { baseUrl: "", host: null, valid: false };
  }
}

export function readModelEnv(): ModelEnvSummary {
  const apiKey = (process.env.CORTEX_MODEL_API_KEY ?? "").trim();
  const model = (process.env.CORTEX_MODEL_NAME ?? "").trim();
  const url = normaliseBaseUrl(process.env.CORTEX_MODEL_BASE_URL);
  const missing: string[] = [];

  if (!apiKey) missing.push("CORTEX_MODEL_API_KEY");
  if (!model) missing.push("CORTEX_MODEL_NAME");
  if (!url.valid) missing.push("CORTEX_MODEL_BASE_URL");

  return {
    configured: missing.length === 0,
    provider: "OpenAI-compatible",
    model: model || null,
    baseUrlHost: url.host,
    missing,
  };
}

export function readModelProviderConfig(): ModelProviderConfig | null {
  if (!readModelEnv().configured) return null;
  const url = normaliseBaseUrl(process.env.CORTEX_MODEL_BASE_URL);
  return {
    apiKey: (process.env.CORTEX_MODEL_API_KEY ?? "").trim(),
    model: (process.env.CORTEX_MODEL_NAME ?? "").trim(),
    baseUrl: url.baseUrl,
    timeoutMs: readNumber(process.env.CORTEX_MODEL_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, 5_000, 120_000),
    maxTokens: readNumber(process.env.CORTEX_MODEL_MAX_TOKENS, DEFAULT_MAX_TOKENS, 256, 32_000),
    temperature: readNumber(process.env.CORTEX_MODEL_TEMPERATURE, DEFAULT_TEMPERATURE, 0, 1),
  };
}

function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [redacted]")
    .replace(/\bsk-[A-Za-z0-9._\-]{8,}\b/g, "[redacted-key]")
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
        lastMessage = sanitizeErrorMessage(error instanceof Error ? error.message : String(error));
        if (attempt >= MAX_ATTEMPTS || !isRetryable(lastMessage)) break;
        await delay(400 * attempt);
      }
    }

    throw new Error(sanitizeErrorMessage(lastMessage) || "Model provider request failed.");
  }
}

/**
 * Creates the server-side model provider from environment configuration.
 * Throws ModelNotConfiguredError when credentials/model are absent.
 */
export function createCortexProvider(): CortexProvider {
  const env = readModelEnv();
  if (!env.configured) {
    throw new ModelNotConfiguredError(env.missing);
  }

  const config = readModelProviderConfig();
  if (!config) {
    throw new ModelNotConfiguredError(env.missing);
  }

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
  const raw = sanitizeErrorMessage(error instanceof Error ? error.message : "Model provider request failed.");

  if (/\(401\)|\(403\)/.test(raw)) {
    return {
      code: "MODEL_AUTH_FAILED",
      status: 502,
      message:
        "The model provider rejected the configured credentials. Check CORTEX_MODEL_API_KEY and model access in Settings → Environment variables.",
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
        "The configured model name or endpoint was not found by the provider. Check CORTEX_MODEL_NAME and CORTEX_MODEL_BASE_URL.",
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
