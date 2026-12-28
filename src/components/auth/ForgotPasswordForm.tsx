"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, KeyRound, MailCheck } from "lucide-react";
import {
  AuthConfigNotice,
  AuthShell,
  authButtonClass,
  authInputClass,
} from "./AuthShell";
import { useAuth } from "@/state/AuthProvider";
import { friendlyAuthError } from "@/lib/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const { configured } = useAuth();
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) {
      setError(
        "Authentication is not configured in this environment. Connect Supabase or add the public Supabase environment variables, then rebuild.",
      );
      return;
    }
    setBusy(true);
    const { error: resetError } = await client.auth.resetPasswordForEmail(
      normalizedEmail,
      {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      },
    );
    setBusy(false);
    if (resetError) {
      const message = resetError.message.toLowerCase();
      if (message.includes("rate") || message.includes("security")) {
        setError(friendlyAuthError(resetError.message));
        return;
      }
    }
    setSent(true);
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Request a secure password recovery link for your CORTEX account."
      footer={
        <Link
          href="/login"
          className="inline-flex items-center gap-2 font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <ArrowLeft size={13} />
          Back to sign in
        </Link>
      }
    >
      {!configured ? (
        <div className="mb-5">
          <AuthConfigNotice />
        </div>
      ) : null}

      {sent ? (
        <div
          role="status"
          data-testid="forgot-sent"
          className="rounded-2xl border border-emerald-300/60 bg-emerald-50/85 p-5"
        >
          <MailCheck size={24} className="text-emerald-700" />
          <p className="mt-4 text-[14px] font-semibold text-slate-900">
            Check your email
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">
            If an account exists for <strong>{email.trim()}</strong>, a secure
            recovery link has been requested. The link redirects back to CORTEX
            so you can choose a new password.
          </p>
          <Link href="/login" className={`${authButtonClass} mt-5`}>
            Return to sign in
          </Link>
        </div>
      ) : (
        <>
          {error ? (
            <div
              role="alert"
              data-testid="forgot-error"
              className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/85 p-3.5 text-[12px] text-rose-800"
            >
              {error}
            </div>
          ) : null}
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-[11.5px] font-medium text-slate-700"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={busy}
                className={authInputClass}
                data-testid="forgot-email"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !configured}
              className={authButtonClass}
              data-testid="forgot-submit"
            >
              <KeyRound size={15} />
              {busy ? "Requesting link…" : "Send recovery link"}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
