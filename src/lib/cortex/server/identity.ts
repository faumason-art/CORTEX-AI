import "server-only";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
  if (isSupabaseConfigured()) {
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
