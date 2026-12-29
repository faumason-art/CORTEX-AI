import type {
  InvestigationDocument,
  InvestigationReport,
  PropertyFacts,
} from "@/lib/cortex/systems/types";
import type { IntelligenceSystemSlug } from "@/lib/cortex/systems/types";
import { CortexClientError } from "@/lib/cortex/client";

export type InvestigationRequest = {
  question: string;
  jurisdiction?: string;
  currency?: string;
  facts?: PropertyFacts;
  selectedSystems?: IntelligenceSystemSlug[];
  documents?: InvestigationDocument[];
};

export async function runInvestigation(
  payload: InvestigationRequest,
  signal?: AbortSignal,
): Promise<InvestigationReport> {
  let response: Response;
  try {
    response = await fetch("/api/cortex/investigate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify(payload),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new CortexClientError(0, "NETWORK_ERROR", "CORTEX could not reach the investigation service.");
  }

  let payloadBody: unknown = null;
  try {
    payloadBody = await response.json();
  } catch {
    payloadBody = null;
  }

  if (!response.ok) {
    const record =
      payloadBody && typeof payloadBody === "object" && !Array.isArray(payloadBody)
        ? (payloadBody as Record<string, unknown>)
        : null;
    const errorRecord =
      record && record.error && typeof record.error === "object"
        ? (record.error as Record<string, unknown>)
        : null;
    const code = typeof errorRecord?.code === "string" ? errorRecord.code : `HTTP_${response.status}`;
    const message =
      typeof errorRecord?.message === "string"
        ? errorRecord.message
        : "CORTEX could not complete this investigation.";
    throw new CortexClientError(response.status, code, message);
  }

  if (!payloadBody || typeof payloadBody !== "object") {
    throw new CortexClientError(502, "EMPTY_REPORT", "CORTEX returned an empty investigation report.");
  }
  return payloadBody as InvestigationReport;
}
