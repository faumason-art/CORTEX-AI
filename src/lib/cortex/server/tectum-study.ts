import "server-only";
import type { CortexKnowledgeEngine, CortexKnowledgeStorage } from "../intelligence";
import { runTectumResearch } from "./tectum";
import {
  mergeTectumStudy,
  planTectumStudy,
  type TectumStudyStep,
  type TectumStudyView,
} from "../tectum-study-core";

export interface RunTectumStudyInput {
  query: string;
  jurisdiction: string;
  userId: string;
  knowledge: CortexKnowledgeEngine;
  storage: CortexKnowledgeStorage;
  /**
   * Optional deterministic executor, used by regression tests. Production
   * calls go through the live approved-source TECTUM pipeline.
   */
  executeLeg?: (query: string, jurisdiction: string) => Promise<TectumStudyView["steps"][number]["result"]>;
}

/**
 * Runs a bounded multi-angle TECTUM study. Each leg uses the existing live
 * approved-source retrieval, retrieval override and evidence enrichment
 * pipeline; deterministic planning and merging stay shared across callers.
 */
export async function runTectumStudy(
  input: RunTectumStudyInput,
): Promise<TectumStudyView> {
  const jurisdiction = (input.jurisdiction || "NZ").toUpperCase().slice(0, 24);
  const planned = planTectumStudy(input.query, jurisdiction);
  const steps: TectumStudyStep[] = [];

  for (const plan of planned) {
    try {
      const result = input.executeLeg
        ? await input.executeLeg(plan.query, jurisdiction)
        : (
            await runTectumResearch({
              query: plan.query,
              jurisdiction,
              userId: input.userId,
              knowledge: input.knowledge,
              storage: input.storage,
            })
          ).view;
      if (!result) throw new Error("TECTUM returned no research result.");
      steps.push({ ...plan, status: "completed", result });
    } catch (error) {
      steps.push({
        ...plan,
        status: "failed",
        error: error instanceof Error ? error.message : "TECTUM research leg failed.",
      });
    }
  }

  return mergeTectumStudy(steps, jurisdiction);
}
