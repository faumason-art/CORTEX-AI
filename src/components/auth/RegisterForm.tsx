"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, MailCheck, UserPlus } from "lucide-react";
import {
  AuthConfigNotice,
  AuthShell,
  authButtonClass,
  authInputClass,
} from "./AuthShell";
import { useAuth } from "@/state/AuthProvider";
import { friendlyAuthError, safeNextPath } from "@/lib/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

function passwordIssue(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[a-z]/.test(password)) return "Password must include a lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter.";
  if (!/\d/.test(password)) return "Password must include a number.";
  return null;
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { configured } = useAuth();
  const next = safeNextPath(searchParams.get("next"), "/cortex");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const fullName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (fullName.length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    const issue = passwordIssue(password);
    if (issue) {
      setError(issue);
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) {
      setError(
        "Authentication is not configured in this environment. Connect Supabase or add the two public Supabase environment variables, then rebuild.",
      );
      return;
    }
    setBusy(true);
    const { data, error: signUpError } = await client.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setBusy(false);
    if (signUpError) {
      setError(friendlyAuthError(signUpError.message));
      return;
    }
    if (data.session) {
      router.replace(next);
      router.refresh();
      return;
    }
    setConfirmationSent(true);
  }

  if (confirmationSent) {
    return (
      <AuthShell
        title="Check your email"
        subtitle="Your account details have been submitted to Supabase Auth."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Already confirmed your address?</span>
            <Link
              href="/login"
              className="font-semibold text-emerald-700 hover:text-emerald-800"
            >
              Sign in
            </Link>
          </div>
        }
      >
        <div
          role="status"
          data-testid="register-confirmation"
          className="rounded-2xl border border-emerald-300/60 bg-emerald-50/85 p-5"
        >
          <MailCheck size={24} className="text-emerald-700" />
          <p className="mt-4 text-[14px] font-semibold text-slate-900">
            Confirm your email to finish creating your account
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">
            If an email confirmation is required by your Supabase project, open
            the link sent to <strong>{email.trim()}</strong>. If confirmation is
            disabled, you can sign in immediately.
          </p>
          <Link
            href="/login"
            className={`${authButtonClass} mt-5`}
          >
            Continue to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your CORTEX account"
      subtitle="Create a personal, protected workspace for property intelligence and Master Accountant research."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>Already have an account?</span>
          <Link
            href={`/login${searchParams.get("next") ? `?next=${encodeURIComponent(next)}` : ""}`}
            className="font-semibold text-emerald-700 transition hover:text-emerald-800"
          >
            Sign in
          </Link>
        </div>
      }
    >
      {!configured ? (
        <div className="mb-5">
          <AuthConfigNotice />
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          data-testid="register-error"
          className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/85 p-3.5 text-[12px] text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="register-name"
            className="mb-1.5 block text-[11.5px] font-medium text-slate-700"
          >
            Full name
          </label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={busy}
            className={authInputClass}
            data-testid="register-name"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-[11.5px] font-medium text-slate-700"
          >
            Email address
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
            className={authInputClass}
            data-testid="register-email"
          />
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-[11.5px] font-medium text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              name="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              className={`${authInputClass} pr-12`}
              data-testid="register-password"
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
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-400">
            Use 8+ characters with upper and lower case letters and a number.
          </p>
        </div>

        <div>
          <label
            htmlFor="register-confirm"
            className="mb-1.5 block text-[11.5px] font-medium text-slate-700"
          >
            Confirm password
          </label>
          <input
            id="register-confirm"
            name="confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Repeat your password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            disabled={busy}
            className={authInputClass}
            data-testid="register-confirm"
          />
          {confirm && password && confirm === password ? (
            <p className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-emerald-700">
              <CheckCircle2 size={12} /> Passwords match
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={busy || !configured}
          className={authButtonClass}
          data-testid="register-submit"
        >
          <UserPlus size={15} />
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-[11px] leading-relaxed text-slate-400">
        By creating an account you agree that CORTEX provides accounting
        education and analysis tools, not professional accounting, tax or legal
        advice.
      </p>
    </AuthShell>
  );
}
