import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeNextPath } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const url = request.nextUrl.clone();
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"), "/cortex");
  const errorDescription = url.searchParams.get("error_description");

  if (errorDescription) {
    const login = new URL("/login", request.url);
    login.searchParams.set("error", errorDescription);
    return NextResponse.redirect(login);
  }

  if (code && isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        const login = new URL("/login", request.url);
        login.searchParams.set("error", error.message);
        return NextResponse.redirect(login);
      }
    }
  }

  return NextResponse.redirect(new URL(next, request.url));
}
