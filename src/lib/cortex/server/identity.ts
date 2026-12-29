import "server-only";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import {
  getSupabaseEnv,
  getSupabaseEnvStatus,
  isSupabaseConfigured,
  SUPABASE_ENV_NAMES,
} from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CortexRuntimeError } from "./errors";

/**
 * Workspace identity for CORTEX API requests.
 *
 * When Supabase is configured, identity comes from the verified Supabase
 * session (no fallback). When Supabase is not configured, a local development
 * workspace identity is created via an HTTP-only cookie so the runtime works
 * locally without pretending to be authenticated.
 */

export type CortexIdentity = {
  userId: string;
  role: string;
  authenticated: boolean;
  mode: "supabase" | "local-workspace";
};

export const WORKSPACE_COOKIE = "cortex_workspace_id";

function isWorkspaceId(value: string | undefined): value is string {
  return Boolean(value && /^[a-f0-9-]{16,64}$/i.test(value));
}

export async function resolveCortexIdentity(): Promise<CortexIdentity | null> {
  if (getSupabaseEnv()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) return null;
    return {
      userId: data.user.id,
      role: "authenticated",
      authenticated: true,
      mode: "supabase",
    };
  }

  const supabaseStatus = getSupabaseEnvStatus();
  const partiallyConfigured =
    supabaseStatus.missing.length > 0 &&
    supabaseStatus.missing.length < SUPABASE_ENV_NAMES.length;

  if (supabaseStatus.invalid.length > 0 || partiallyConfigured) {
    const issues = [...supabaseStatus.missing, ...supabaseStatus.invalid];
    throw new CortexRuntimeError(
      "AUTH_NOT_CONFIGURED",
      503,
      `Authentication configuration is incomplete or invalid (${issues.join(", ")}). Add or correct these values in Settings → Supabase or Settings → Environment variables. See README.md for setup instructions.`,
      {
        requiredEnvironment: supabaseStatus.missing,
        invalidEnvironment: supabaseStatus.invalid,
      },
    );
  }

  // Supabase is intentionally not configured for local development. This is a
  // non-authenticated workspace identity, never presented as a real login.
  const cookieStore = await cookies();
  let workspaceId = cookieStore.get(WORKSPACE_COOKIE)?.value;
  if (!isWorkspaceId(workspaceId)) {
    workspaceId = randomUUID();
    cookieStore.set(WORKSPACE_COOKIE, workspaceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 180,
    });
  }

  return {
    userId: `local:${workspaceId}`,
    role: "local",
    authenticated: false,
    mode: "local-workspace",
  };
}

export function authModeLabel(): "supabase" | "local-workspace" {
  return isSupabaseConfigured() ? "supabase" : "local-workspace";
}
