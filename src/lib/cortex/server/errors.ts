import "server-only";

/**
 * Structured runtime errors exposed over the CORTEX API.
 * Messages are safe to show to users; they never contain credentials.
 */
export class CortexRuntimeError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: string,
    status: number,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "CortexRuntimeError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class ModelNotConfiguredError extends CortexRuntimeError {
  constructor(missing: string[]) {
    super(
      "MODEL_NOT_CONFIGURED",
      503,
      `CORTEX model provider is not configured. Add ${missing.join(" and ")} in Settings → Environment variables.`,
      { requiredEnvironment: missing },
    );
    this.name = "ModelNotConfiguredError";
  }
}

export class ResearchNotConfiguredError extends CortexRuntimeError {
  constructor(missing: string[]) {
    super(
      "RESEARCH_NOT_CONFIGURED",
      503,
      `Live research is not configured. Add ${missing.join(" and ")} in Settings → Environment variables to enable source retrieval.`,
      { requiredEnvironment: missing },
    );
    this.name = "ResearchNotConfiguredError";
  }
}
