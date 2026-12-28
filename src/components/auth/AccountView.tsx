"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { AuthShell, AuthConfigNotice, authButtonClass, authInputClass } from "./AuthShell";
import { useAuth } from "@/state/AuthProvider";
import { workspaceStorageKey } from "@/lib/accountant/storage";

export function AccountView() {
  const router = useRouter();
  const { configured, loading, user, client, refreshUser, signOut } = useAuth();
  const [name, setName] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recordCount, setRecordCount] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    const fullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "";
    setName(fullName);
    try {
      const raw = window.localStorage.getItem(workspaceStorageKey(user.id));
      const parsed = raw ? JSON.parse(raw) : null;
      setRecordCount(
        Array.isArray(parsed?.records) ? parsed.records.length : 0,
      );
    } catch {
      setRecordCount(null);
    }
  }, [user]);

  async function onSaveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    setError(null);
    const fullName = name.trim();
    if (fullName.length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!client) {
      setError("Sign-in configuration is unavailable.");
      return;
    }
    setBusy(true);
    const { error: updateError } = await client.auth.updateUser({
      data: { full_name: fullName },
    });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await refreshUser();
    setStatus("Profile name updated.");
  }

  async function onSignOut() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  if (!configured) {
    return (
      <AuthShell
        title="Your CORTEX account"
        subtitle="Personal accounts are part of the CORTEX operating environment."
        footer={<Link href="/" className="font-semibold text-emerald-700">Return to the brain</Link>}
      >
        <AuthConfigNotice />
      </AuthShell>
    );
  }

  if (loading) {
    return (
      <AuthShell title="Your CORTEX account" subtitle="Loading your secure session…">
        <p role="status" className="text-[13px] text-slate-500">
          Checking your session…
        </p>
      </AuthShell>
    );
  }

  if (!user) {
    return (
      <AuthShell
        title="Your CORTEX account"
        subtitle="Sign in to access your personal profile and workspace."
        footer={<Link href="/login?next=/account" className="font-semibold text-emerald-700">Sign in</Link>}
      >
        <p className="text-[13px] text-slate-500">A valid session is required.</p>
      </AuthShell>
    );
  }

  const displayName =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    user.email?.split("@")[0] ||
    "CORTEX member";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const provider = user.app_metadata?.provider || "email";
  const created = user.created_at ? new Date(user.created_at).toLocaleDateString() : "Unknown";

  return (
    <AuthShell
      title="Your CORTEX account"
      subtitle="Personal profile, secure session and account-scoped workspace."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/cortex" className="inline-flex items-center gap-2 font-semibold text-emerald-700">
            <ArrowLeft size={13} /> CORTEX environment
          </Link>
          <Link href="/master-accountant" className="inline-flex items-center gap-2 font-semibold text-emerald-700">
            <Calculator size={13} /> Master Accountant
          </Link>
        </div>
      }
    >
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 text-[17px] font-semibold text-white shadow-[0_16px_30px_-18px_rgba(15,23,42,0.7)]">
          {initials || <UserRound size={20} />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold tracking-[-0.02em] text-slate-900">
            {displayName}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-slate-500" data-testid="account-email">
            {user.email}
          </p>
        </div>
      </div>

      <dl className="mt-6 grid gap-2.5 text-[12px]">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-3.5 py-2.5">
          <dt className="flex items-center gap-2 text-slate-500"><Mail size={13} /> Email</dt>
          <dd className="truncate font-medium text-slate-800">{user.email}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-3.5 py-2.5">
          <dt className="flex items-center gap-2 text-slate-500"><ShieldCheck size={13} /> Provider</dt>
          <dd className="font-medium capitalize text-slate-800">{provider}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-3.5 py-2.5">
          <dt className="text-slate-500">Member since</dt>
          <dd className="font-medium text-slate-800">{created}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-3.5 py-2.5">
          <dt className="text-slate-500">Account workspace</dt>
          <dd className="font-medium text-slate-800">
            {recordCount === null ? "Available in browser" : `${recordCount} saved local record${recordCount === 1 ? "" : "s"}`}
          </dd>
        </div>
      </dl>

      <p className="mt-3 text-[10.5px] leading-relaxed text-slate-400">
        Workspace records are scoped to this signed-in user in this browser.
        They are not yet synced to a shared database across devices.
      </p>

      <form onSubmit={onSaveName} className="mt-6 space-y-3">
        <div>
          <label htmlFor="account-name" className="mb-1.5 block text-[11.5px] font-medium text-slate-700">
            Display name
          </label>
          <input
            id="account-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={busy}
            className={authInputClass}
            data-testid="account-name"
          />
        </div>
        <button type="submit" disabled={busy} className={authButtonClass} data-testid="account-save">
          {busy ? "Saving…" : "Save profile name"}
        </button>
      </form>

      {status ? (
        <p role="status" className="mt-3 flex items-center gap-2 text-[12px] text-emerald-700">
          <CheckCircle2 size={14} /> {status}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-[12px] text-rose-700">{error}</p>
      ) : null}

      <button
        type="button"
        onClick={onSignOut}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 text-[12.5px] font-medium text-slate-600 transition hover:bg-white hover:text-slate-900"
        data-testid="account-signout"
      >
        <LogOut size={14} /> Sign out
      </button>
    </AuthShell>
  );
}
