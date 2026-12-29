"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn, Mail, CheckCircle2 } from "lucide-react";
import {
  AuthConfigNotice,
  AuthShell,
  authButtonClass,
  authInputClass,
} from "./AuthShell";
import { useAuth } from "@/state/AuthProvider";
import { friendlyAuthError, safeNextPath } from "@/lib/auth";

type LoginFormProps = {
  nextParam?: string | null;
  errorParam?: string | null;
  resetParam?: string | null;
};

export function LoginForm({
  nextParam = null,
  errorParam = null,
  resetParam = null,
}: LoginFormProps = {}) {
  const router = useRouter();
  const { configured, user, loading } = useAuth();
  const next = safeNextPath(nextParam, "/cortex");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    errorParam ? "Sign-in could not be completed. Please try again." : null,
  );
  const [busy, setBusy] = useState(false);
  const resetSuccess = resetParam === "1";

  useEffect(() => {
    if (!loading && configured && user) {
      router.replace(next);
    }
  }, [configured, loading, user, router, next]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    const { getSupabaseBrowserClient } = await import("@/lib/supabase/client");
    const client = getSupabaseBrowserClient();
    if (!client) {
      setError(
        "Authentication is not configured in this environment. Connect Supabase or add the two public Supabase environment variables, then rebuild.",
      );
      return;
    }
    setBusy(true);
    const { error: signInError } = await client.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    setBusy(false);
    if (signInError) {
      setError(friendlyAuthError(signInError.message));
      return;
    }
    router.replace(next);
    router.refresh();
  }

  const registerHref = `/register${nextParam ? `?next=${encodeURIComponent(next)}` : ""}`;
  const forgotHref = `/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`;

  return (
    <AuthShell
      title="Sign in to CORTEX AI"
      subtitle="Access your personalised property intelligence environment and accounting workspace."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>New to CORTEX AI?</span>
          <Link
            href={registerHref}
            className="font-semibold text-emerald-700 transition hover:text-emerald-800"
          >
            Create an account
          </Link>
        </div>
      }
    >
      {!configured ? (
        <div className="mb-5">
          <AuthConfigNotice />
        </div>
      ) : null}

      {resetSuccess ? (
        <div
          role="status"
          data-testid="login-reset-success"
          className="mb-5 flex items-start gap-2 rounded-2xl border border-emerald-300/55 bg-emerald-50/85 p-3.5 text-[12px] text-emerald-900"
        >
          <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
          Password updated. Sign in with your new password.
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          data-testid="login-error"
          className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/85 p-3.5 text-[12px] text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-[11.5px] font-medium text-slate-700"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              size={15}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
              className={`${authInputClass} pl-10`}
              data-testid="login-email"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label
              htmlFor="login-password"
              className="block text-[11.5px] font-medium text-slate-700"
            >
              Password
            </label>
            <Link
              href={forgotHref}
              className="text-[11.5px] font-medium text-emerald-700 transition hover:text-emerald-800"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              className={`${authInputClass} pr-12`}
              data-testid="login-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy || !configured}
          className={authButtonClass}
          data-testid="login-submit"
        >
          <LogIn size={15} />
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/75 p-3.5 text-[11.5px] leading-relaxed text-slate-500">
        Sessions are handled securely by Supabase Auth. CORTEX never stores your
        password in application code or browser storage.
      </div>
    </AuthShell>
  );
}
