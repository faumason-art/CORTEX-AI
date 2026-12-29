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
  constructor(missing: string[], invalid: string[] = [], warnings: string[] = []) {
    const parts: string[] = [];
    if (missing.length) parts.push(`Missing required settings: ${missing.join(", ")}.`);
    if (invalid.length) parts.push(`Invalid settings: ${invalid.join(", ")}.`);
    const detail = warnings.length ? ` ${warnings.join(" ")}` : "";
    super(
      "MODEL_NOT_CONFIGURED",
      503,
      `CORTEX model provider is not configured. ${parts.join(" ")}${detail} Add or correct these values in Settings → Environment variables. See README.md for setup instructions.`,
      { requiredEnvironment: missing, invalidEnvironment: invalid },
    );
    this.name = "ModelNotConfiguredError";
  }
}

export class ResearchNotConfiguredError extends CortexRuntimeError {
  constructor(missing: string[]) {
    super(
      "RESEARCH_NOT_CONFIGURED",
      503,
      `Live research is not configured. Add ${missing.join(", ")} in Settings → Environment variables. See README.md for setup instructions.`,
      { requiredEnvironment: missing },
    );
    this.name = "ResearchNotConfiguredError";
  }
}
