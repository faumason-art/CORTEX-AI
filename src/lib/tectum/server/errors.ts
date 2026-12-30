import "server-only";

/** Raised when a TECTUM provider or job cannot proceed because an external prerequisite is absent. */
export class ProviderBlockedError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly requiredEnv: string[] = [],
  ) {
    super(message);
    this.name = "ProviderBlockedError";
  }
}
