"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, LockKeyhole } from "lucide-react";
import {
  AuthConfigNotice,
  AuthShell,
  authButtonClass,
  authInputClass,
} from "./AuthShell";
import { useAuth } from "@/state/AuthProvider";
import { friendlyAuthError } from "@/lib/auth";

function passwordIssue(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[a-z]/.test(password)) return "Password must include a lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter.";
  if (!/\d/.test(password)) return "Password must include a number.";
  return null;
}

export function ResetPasswordForm() {
  const router = useRouter();
  const { configured, loading, user, client, refreshUser, signOut } = useAuth();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!client) return;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setReady(true);
        void refreshUser();
      }
    });
    void client.auth.getUser().then(({ data }) => {
      if (data.user) setReady(true);
    });
    return () => subscription.unsubscribe();
  }, [client, refreshUser]);

  useEffect(() => {
    if (user) setReady(true);
  }, [user]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!client || !ready) {
      setError("Open the recovery link from your email again to create a valid reset session.");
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
    setBusy(true);
    const { error: updateError } = await client.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(friendlyAuthError(updateError.message));
      return;
    }
    setDone(true);
    await signOut();
    window.setTimeout(() => {
      router.replace("/login?reset=1");
      router.refresh();
    }, 900);
  }

  if (done) {
    return (
      <AuthShell
        title="Password updated"
        subtitle="Your CORTEX account password has been changed securely."
      >
        <div
          role="status"
          data-testid="reset-success"
          className="rounded-2xl border border-emerald-300/60 bg-emerald-50/85 p-5 text-[13px] text-emerald-900"
        >
          <CheckCircle2 size={22} className="text-emerald-700" />
          <p className="mt-3 font-semibold">You can now sign in with your new password.</p>
          <p className="mt-1.5 text-[12px] text-emerald-800">Taking you to sign in…</p>
        </div>
      </AuthShell>
    );
  }

  const awaitingSession = configured && !loading && !ready && !user;

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Set a secure password for your CORTEX account."
      footer={
        <Link href="/forgot-password" className="font-semibold text-emerald-700 hover:text-emerald-800">
          Request a new recovery link
        </Link>
      }
    >
      {!configured ? (
        <div className="mb-5">
          <AuthConfigNotice />
        </div>
      ) : null}

      {awaitingSession ? (
        <div className="mb-5 rounded-2xl border border-amber-300/60 bg-amber-50/80 p-4 text-[12px] leading-relaxed text-amber-900">
          This page needs an active recovery session. Open the latest password
          reset link from your email, or request a new one.
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          data-testid="reset-error"
          className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/85 p-3.5 text-[12px] text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reset-password" className="mb-1.5 block text-[11.5px] font-medium text-slate-700">
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={busy || !configured}
            className={authInputClass}
            data-testid="reset-password"
          />
          <p className="mt-1.5 text-[10.5px] text-slate-400">
            Use 8+ characters with upper and lower case letters and a number.
          </p>
        </div>
        <div>
          <label htmlFor="reset-confirm" className="mb-1.5 block text-[11.5px] font-medium text-slate-700">
            Confirm new password
          </label>
          <input
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat your new password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            disabled={busy || !configured}
            className={authInputClass}
            data-testid="reset-confirm"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !configured || !ready}
          className={authButtonClass}
          data-testid="reset-submit"
        >
          <LockKeyhole size={15} />
          {busy ? "Updating password…" : "Update password"}
        </button>
      </form>
    </AuthShell>
  );
}
