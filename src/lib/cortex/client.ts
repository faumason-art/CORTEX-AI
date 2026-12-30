export type CortexEvidenceLevel =
  | "VERIFIED"
  | "CORROBORATED"
  | "INDICATIVE"
  | "ASSUMED"
  | "UNKNOWN";

export interface CortexEvidenceItem {
  id: string;
  claim: string;
  level: CortexEvidenceLevel | string;
  source?: string;
  sourceDate?: string;
  explanation?: string;
}

export interface CortexUsageView {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCost?: number;
}

export interface CortexAskResponse {
  conversationId: string;
  answer: string;
  agent: string;
  mode: string;
  evidence: CortexEvidenceItem[];
  toolActivity: string[];
  usage?: CortexUsageView;
  verified: boolean;
  createdAt: string;
  surface: "cortex" | "concierge";
  model: string | null;
}

export interface CortexConversationMessage {
  id: string;
  conversationId: string;
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  createdAt: string;
  toolCallId?: string;
  metadata?: Record<string, unknown>;
}

export interface CortexConversation {
  id: string;
  title: string;
  messages: CortexConversationMessage[];
  createdAt: string;
  updatedAt: string;
  mode: string;
  metadata: Record<string, unknown>;
}

export interface CortexEnvironmentGroupStatus {
  configured: boolean;
  missing: string[];
  invalid: string[];
  warnings?: string[];
  requiredEnv: string[];
  optionalEnv?: string[];
}

export interface CortexRuntimeStatus {
  runtime?: string;
  shared?: boolean;
  surfaces?: string[];
  environment?: {
    model: CortexEnvironmentGroupStatus;
    research: CortexEnvironmentGroupStatus;
    auth: CortexEnvironmentGroupStatus;
  };
  auth?: CortexEnvironmentGroupStatus;
  identity?: {
    mode: "supabase" | "local-workspace";
    role: string;
    authenticated: boolean;
  };
  model: {
    configured: boolean;
    provider: string;
    model: string | null;
    baseUrlHost: string | null;
    missing: string[];
    invalid?: string[];
    warnings?: string[];
    requiredEnv: string[];
    optionalEnv: string[];
  };
  research: {
    configured: boolean;
    provider: string;
    approvedSources: number;
    approvedDomains?: string[];
    missing: string[];
    invalid?: string[];
    requiredEnv: string[];
  };
  knowledge?: unknown;
  improvement?: unknown;
  persistence?: { mode: string; note: string };
  capabilities?: {
    agents: Array<{
      id: string;
      name: string;
      description: string;
      supportedModes: string[];
    }>;
    tools: Array<{ name: string; description: string }>;
    verification: boolean;
    memory: boolean;
    research: boolean;
    challengeAssumptions?: boolean;
    structuredAnswers?: boolean;
  };
}

export interface CortexProviderProfileView {
  id: string;
  label: string;
  provider: string;
  model: string | null;
  configured: boolean;
  state: string;
  priority: number;
  tiers: string[];
  capabilities: string[];
  missing: string[];
  invalid: string[];
  warnings: string[];
  requiredEnv: string[];
}

export interface CortexProviderRegistryView {
  mode: string;
  configuredProviders: number;
  totalProviders: number;
  profiles: CortexProviderProfileView[];
  routing: {
    order: string;
    capabilityAware: boolean;
    fallbackBeforeStreamContent: boolean;
    retriesPerEndpoint: number;
    timeoutMs: number;
  };
}

export interface CortexSettingsSnapshot {
  status: CortexRuntimeStatus;
  providers: CortexProviderRegistryView;
}

export interface CortexStudyLegView {
  id: string;
  query: string;
  purpose: string;
  focus: string;
  status: "pending" | "completed" | "failed";
  error?: string;
  result?: unknown;
}

export interface CortexTectumStudyView {
  product: "TECTUM";
  mode: "STUDY";
  query: string;
  jurisdiction: string;
  generatedAt: string;
  searchProvider: string;
  approvedOnly: true;
  steps: CortexStudyLegView[];
  findings: Array<Record<string, unknown>>;
  conflicts: Array<Record<string, unknown>>;
  evidenceLevel: string;
  confidence: string;
  confidenceExplanation: string;
  summary: string;
  citations: string[];
  missingInformation: string[];
  limitations: string[];
  followUps: string[];
}

export class CortexClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "CortexClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get signInRequired(): boolean {
    return this.status === 401 || this.code === "AUTHENTICATION_REQUIRED";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function parseError(response: Response): Promise<CortexClientError> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const error = isRecord(payload) && isRecord(payload.error) ? payload.error : null;
  const code =
    error && typeof error.code === "string" ? error.code : `HTTP_${response.status}`;
  const message =
    error && typeof error.message === "string"
      ? error.message
      : response.status === 401
        ? "Sign in to use the CORTEX intelligence runtime."
        : "CORTEX could not complete this request. Try again.";
  const details = error && isRecord(error.details) ? error.details : undefined;
  return new CortexClientError(response.status, code, message, details);
}

async function postJson<T>(path: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new CortexClientError(
      0,
      "NETWORK_ERROR",
      "CORTEX could not be reached. Check your connection and try again.",
    );
  }

  if (!response.ok) throw await parseError(response);
  try {
    return (await response.json()) as T;
  } catch {
    throw new CortexClientError(
      response.status,
      "INVALID_RESPONSE",
      "CORTEX returned an unreadable response. Try again.",
    );
  }
}

export interface CortexAskInput {
  message: string;
  conversationId?: string;
  mode?: string;
  agentId?: string;
  collaboratorIds?: string[];
  enableVerification?: boolean;
  surface?: "cortex" | "concierge";
}

export async function askCortex(
  input: CortexAskInput,
  signal?: AbortSignal,
): Promise<CortexAskResponse> {
  const body: Record<string, unknown> = { message: input.message };
  if (input.conversationId) body.conversationId = input.conversationId;
  if (input.mode) body.mode = input.mode;
  if (input.agentId) body.agentId = input.agentId;
  if (input.collaboratorIds?.length) body.collaboratorIds = input.collaboratorIds;
  if (typeof input.enableVerification === "boolean") {
    body.enableVerification = input.enableVerification;
  }
  if (input.surface) body.surface = input.surface;
  return postJson<CortexAskResponse>("/api/cortex/ask", body, signal);
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new CortexClientError(
      0,
      "NETWORK_ERROR",
      "CORTEX could not be reached. Check your connection and try again.",
    );
  }
  if (!response.ok) throw await parseError(response);
  try {
    return (await response.json()) as T;
  } catch {
    throw new CortexClientError(
      response.status,
      "INVALID_RESPONSE",
      "CORTEX returned an unreadable response. Try again.",
    );
  }
}

export async function getCortexSettings(signal?: AbortSignal): Promise<CortexSettingsSnapshot> {
  return getJson<CortexSettingsSnapshot>("/api/cortex/settings", signal);
}

export async function runTectumStudy(
  query: string,
  jurisdiction = "NZ",
  signal?: AbortSignal,
): Promise<CortexTectumStudyView> {
  return postJson<CortexTectumStudyView>(
    "/api/cortex/research",
    { query, jurisdiction, mode: "study" },
    signal,
  );
}

export async function getCortexStatus(signal?: AbortSignal): Promise<CortexRuntimeStatus> {
  let response: Response;
  try {
    response = await fetch("/api/cortex/status", {
      credentials: "same-origin",
      cache: "no-store",
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new CortexClientError(
      0,
      "NETWORK_ERROR",
      "CORTEX runtime status is unavailable.",
    );
  }
  if (!response.ok) throw await parseError(response);
  try {
    return (await response.json()) as CortexRuntimeStatus;
  } catch {
    throw new CortexClientError(
      response.status,
      "INVALID_RESPONSE",
      "CORTEX runtime status could not be read.",
    );
  }
}

async function requestJson<T>(path: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new CortexClientError(0, "NETWORK_ERROR", "CORTEX could not be reached. Check your connection and try again.");
  }
  if (!response.ok) throw await parseError(response);
  try {
    return (await response.json()) as T;
  } catch {
    throw new CortexClientError(response.status, "INVALID_RESPONSE", "CORTEX returned an unreadable response. Try again.");
  }
}

export async function listCortexConversations(
  signal?: AbortSignal,
): Promise<CortexConversation[]> {
  const payload = await requestJson<{ conversations: CortexConversation[] }>(
    "/api/cortex/conversations",
    { method: "GET" },
    signal,
  );
  return Array.isArray(payload.conversations) ? payload.conversations : [];
}

export async function getCortexConversation(
  conversationId: string,
  signal?: AbortSignal,
): Promise<CortexConversation> {
  const payload = await requestJson<{ conversation: CortexConversation }>(
    `/api/cortex/conversations/${encodeURIComponent(conversationId)}`,
    { method: "GET" },
    signal,
  );
  return payload.conversation;
}

export async function deleteCortexConversation(
  conversationId: string,
  signal?: AbortSignal,
): Promise<void> {
  await requestJson<{ deleted: boolean }>(
    `/api/cortex/conversations/${encodeURIComponent(conversationId)}`,
    { method: "DELETE" },
    signal,
  );
}
