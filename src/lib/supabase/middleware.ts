import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./config";
import { safeNextPath } from "@/lib/auth";
import type { SupabaseClient, User } from "@supabase/supabase-js";

const PROTECTED_PREFIXES = ["/cortex", "/master-accountant", "/account"];

function isProtectedPath(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function updateSession(request: NextRequest): Promise<{
  response: NextResponse;
  user: User | null;
  supabase: SupabaseClient | null;
}> {
  const env = getSupabaseEnv();
  if (!env) {
    return { response: NextResponse.next(), user: null, supabase: null };
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { response, user, supabase };
}

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const pathname = request.nextUrl.pathname;

  if (isProtectedPath(pathname) && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set(
      "next",
      `${pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === "/login" || pathname === "/register")) {
    const next = safeNextPath(
      request.nextUrl.searchParams.get("next"),
      "/cortex",
    );
    const target = request.nextUrl.clone();
    target.pathname = next.split("?")[0] || "/cortex";
    target.search = next.includes("?") ? `?${next.split("?")[1]}` : "";
    return NextResponse.redirect(target);
  }

  return response;
}

export const middlewareConfig = {
  matcher: [
    "/cortex/:path*",
    "/master-accountant/:path*",
    "/account/:path*",
    "/account",
    "/login",
    "/register",
  ],
};
