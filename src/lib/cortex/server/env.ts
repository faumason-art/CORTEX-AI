import "server-only";
import {
  getSupabaseEnvStatus,
  SUPABASE_ENV_NAMES,
} from "@/lib/supabase/config";
import {
  MODEL_OPTIONAL_ENV,
  MODEL_REQUIRED_ENV,
  readModelEnv,
} from "./provider";
import { RESEARCH_REQUIRED_ENV } from "./research";

/**
 * Central server-side environment report for CORTEX AI.
 *
 * This report is safe to return to the browser: it contains variable names,
 * states and non-secret validation messages only — never credential values.
 */
export interface EnvironmentGroupStatus {
  configured: boolean;
  missing: string[];
  invalid: string[];
  warnings?: string[];
  requiredEnv: string[];
  optionalEnv?: string[];
}

export interface CortexEnvironmentReport {
  model: EnvironmentGroupStatus;
  research: EnvironmentGroupStatus;
  auth: EnvironmentGroupStatus;
}

export function validateCortexEnvironment(): CortexEnvironmentReport {
  const model = readModelEnv();
  const tavilyKey = process.env.TAVILY_API_KEY?.trim() ?? "";
  const supabase = getSupabaseEnvStatus();

  return {
    model: {
      configured: model.configured,
      missing: model.missing,
      invalid: model.invalid,
      warnings: model.warnings,
      requiredEnv: [...MODEL_REQUIRED_ENV],
      optionalEnv: [...MODEL_OPTIONAL_ENV],
    },
    research: {
      configured: Boolean(tavilyKey),
      missing: tavilyKey ? [] : [...RESEARCH_REQUIRED_ENV],
      invalid: [],
      requiredEnv: [...RESEARCH_REQUIRED_ENV],
    },
    auth: {
      configured: supabase.configured,
      missing: supabase.missing,
      invalid: supabase.invalid,
      requiredEnv: [...SUPABASE_ENV_NAMES],
    },
  };
}
