"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Database,
  Globe2,
  Loader2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { OperatingHeader } from "@/navigation/OperatingHeader";
import {
  CortexClientError,
  getCortexSettings,
  runTectumStudy,
  type CortexProviderProfileView,
  type CortexSettingsSnapshot,
  type CortexTectumStudyView,
} from "@/lib/cortex/client";
import { cn } from "@/lib/cn";

function StatusPill({ ready, label }: { ready: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
        ready
          ? "border-emerald-500/25 bg-emerald-50 text-emerald-700"
          : "border-amber-500/25 bg-amber-50 text-amber-700",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", ready ? "bg-emerald-500" : "bg-amber-500")} />
      {label}
    </span>
  );
}

function EnvList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {items.map((name) => (
        <code
          key={name}
          className="rounded-md border border-slate-200/90 bg-white/80 px-2 py-1 font-mono text-[10px] text-slate-600"
        >
          {name}
        </code>
      ))}
    </div>
  );
}

function ProviderCard({ profile }: { profile: CortexProviderProfileView }) {
  const ready = profile.configured && profile.state !== "ERROR" && profile.state !== "DISABLED";
  const stateLabel = profile.state === "READY" ? "Ready" : profile.state.toLowerCase();
  return (
    <article className="cortex-inset p-4" data-testid={`provider-${profile.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold tracking-[-0.01em] text-slate-900">
            {profile.label}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {profile.model ?? "No model selected"}
          </p>
        </div>
        <StatusPill ready={ready} label={stateLabel} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {profile.capabilities.map((capability) => (
          <span
            key={capability}
            className="rounded-full border border-slate-200/80 bg-white/70 px-2 py-0.5 text-[10px] text-slate-500"
          >
            {capability}
          </span>
        ))}
      </div>
      {profile.missing.length > 0 ? (
        <div className="mt-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Missing configuration
          </p>
          <EnvList items={profile.missing} />
        </div>
      ) : null}
      {profile.warnings.length > 0 ? (
        <p className="mt-3 text-[11px] leading-relaxed text-amber-700">{profile.warnings[0]}</p>
      ) : null}
    </article>
  );
}

export function SettingsConsole() {
  const [snapshot, setSnapshot] = useState<CortexSettingsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);

  const [query, setQuery] = useState("");
  const [jurisdiction, setJurisdiction] = useState("NZ");
  const [studyBusy, setStudyBusy] = useState(false);
  const [studyError, setStudyError] = useState<string | null>(null);
  const [studyResult, setStudyResult] = useState<CortexTectumStudyView | null>(null);
  const studyController = useRef<AbortController | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCortexSettings(signal);
      setSnapshot(data);
      setSignInRequired(false);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      if (cause instanceof CortexClientError) {
        setSignInRequired(cause.signInRequired);
        setError(cause.message);
      } else {
        setError("Settings could not be loaded. Try again.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => {
      controller.abort();
      studyController.current?.abort();
    };
  }, [load]);

  async function onSubmitStudy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setStudyError("Enter a research question for TECTUM.");
      return;
    }
    studyController.current?.abort();
    const controller = new AbortController();
    studyController.current = controller;
    setStudyBusy(true);
    setStudyError(null);
    setStudyResult(null);
    try {
      const result = await runTectumStudy(trimmed, jurisdiction, controller.signal);
      setStudyResult(result);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setStudyError(
        cause instanceof CortexClientError
          ? cause.message
          : "TECTUM could not complete this study. Try again.",
      );
    } finally {
      setStudyBusy(false);
    }
  }

  const status = snapshot?.status;
  const providers = snapshot?.providers;
  const modelReady = Boolean(status?.model.configured);
  const researchReady = Boolean(status?.research.configured);

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-slate-900">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(255,255,255,0.96),transparent_55%),radial-gradient(ellipse_at_84%_8%,rgba(209,250,229,0.38),transparent_46%)]"
      />
      <div className="relative">
        <OperatingHeader active="settings" />
        <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8 lg:pt-10">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="cortex-eyebrow">CORTEX intelligence</p>
              <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.035em] text-slate-900 sm:text-[34px]">
                Intelligence settings
              </h1>
              <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-slate-500">
                One shared runtime powers CORTEX and Concierge. Credentials are read from
                server-side environment variables and are never displayed in this console.
              </p>
            </div>
            <Link
              href="/cortex"
              className="cortex-pill cortex-pill-sm w-fit border-slate-200/90 bg-white/75 text-slate-600 hover:text-slate-900"
            >
              <Sparkles size={12} />
              Return to CORTEX
            </Link>
          </header>

          {loading && !snapshot ? (
            <div className="cortex-panel mt-8 flex items-center gap-3 p-6 text-[13px] text-slate-500">
              <Loader2 size={16} className="animate-spin text-emerald-600" />
              Checking intelligence runtime configuration…
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="cortex-panel mt-8 flex flex-col gap-3 border-amber-300/70 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-[13px] font-semibold text-slate-900">
                    Settings are unavailable
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{error}</p>
                </div>
              </div>
              {signInRequired ? (
                <Link
                  href="/login?next=/settings"
                  className="cortex-pill cortex-pill-sm border-emerald-500/30 bg-emerald-50 text-emerald-700"
                >
                  Sign in
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void load()}
                  className="cortex-pill cortex-pill-sm border-slate-200/90 bg-white text-slate-700"
                >
                  Try again
                </button>
              )}
            </div>
          ) : null}

          {status && providers ? (
            <>
              <section
                aria-label="Runtime readiness"
                className="mt-8 grid gap-4 lg:grid-cols-3"
                data-testid="settings-console"
              >
                <article className="cortex-panel p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600">
                      <Cpu size={16} strokeWidth={1.6} />
                    </span>
                    <StatusPill ready={modelReady} label={modelReady ? "Connected" : "Not configured"} />
                  </div>
                  <h2 className="mt-4 text-[14px] font-semibold tracking-[-0.015em] text-slate-900">
                    Model intelligence
                  </h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
                    {status.model.configured
                      ? `${status.model.provider} · ${status.model.model ?? "model selected"}`
                      : "Configure a model provider to activate live CORTEX answers."}
                  </p>
                  {!status.model.configured ? (
                    <>
                      <EnvList items={status.model.missing} />
                      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                        Add values in Settings → Environment variables, then redeploy.
                      </p>
                    </>
                  ) : null}
                </article>

                <article className="cortex-panel p-5" data-testid="research-status">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600">
                      <Globe2 size={16} strokeWidth={1.6} />
                    </span>
                    <StatusPill
                      ready={researchReady}
                      label={researchReady ? "Live research" : "Not configured"}
                    />
                  </div>
                  <h2 className="mt-4 text-[14px] font-semibold tracking-[-0.015em] text-slate-900">
                    TECTUM research
                  </h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
                    {status.research.configured
                      ? `Approved-source retrieval across ${status.research.approvedSources} authoritative sources.`
                      : "Connect live retrieval to activate sourced TECTUM studies."}
                  </p>
                  {!status.research.configured ? (
                    <>
                      <EnvList items={status.research.missing} />
                      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                        Add values in Settings → Environment variables, then redeploy.
                      </p>
                    </>
                  ) : null}
                </article>

                <article className="cortex-panel p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600">
                      <ShieldCheck size={16} strokeWidth={1.6} />
                    </span>
                    <StatusPill
                      ready={status.identity?.mode === "supabase"}
                      label={status.identity?.mode === "supabase" ? "Account" : "Local workspace"}
                    />
                  </div>
                  <h2 className="mt-4 text-[14px] font-semibold tracking-[-0.015em] text-slate-900">
                    Identity &amp; context
                  </h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
                    {status.persistence?.note ||
                      "Conversation context is isolated to the current CORTEX workspace."}
                  </p>
                  <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                    Role: {status.identity?.role ?? "owner"} · {status.capabilities?.tools.length ?? 0}{" "}
                    deterministic tools · Verification{" "}
                    {status.capabilities?.verification ? "enabled" : "unavailable"}.
                  </p>
                </article>
              </section>

              <section aria-labelledby="providers-heading" className="cortex-panel mt-6 p-5 sm:p-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2
                      id="providers-heading"
                      className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] text-slate-900"
                    >
                      <SlidersHorizontal size={15} className="text-emerald-600" />
                      Model provider registry
                    </h2>
                    <p className="mt-1 text-[12px] text-slate-500">
                      Priority routing with capability checks and pre-stream fallback.{" "}
                      {providers.configuredProviders} of {providers.totalProviders} providers configured.
                    </p>
                  </div>
                  <span className="cortex-pill cortex-pill-sm border-slate-200/80 bg-white/70 text-slate-500">
                    <Database size={12} />
                    {providers.routing.retriesPerEndpoint} retry per endpoint
                  </span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {providers.profiles.map((profile) => (
                    <ProviderCard key={profile.id} profile={profile} />
                  ))}
                </div>
              </section>

              <section
                aria-labelledby="tectum-studio-heading"
                className="cortex-panel mt-6 p-5 sm:p-6"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="cortex-eyebrow">TECTUM</p>
                    <h2
                      id="tectum-studio-heading"
                      className="mt-1.5 text-[17px] font-semibold tracking-[-0.025em] text-slate-900"
                    >
                      Multi-angle research study
                    </h2>
                    <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-slate-500">
                      Plans several focused research legs, merges overlapping evidence, highlights
                      conflicts and preserves source URLs, dates and limitations.
                    </p>
                  </div>
                  <span className="cortex-pill cortex-pill-sm border-slate-200/80 bg-white/70 text-slate-500">
                    <Search size={12} />
                    Approved sources only
                  </span>
                </div>

                <form onSubmit={onSubmitStudy} className="mt-5 grid gap-3 sm:grid-cols-[1fr_104px_auto]">
                  <label className="sr-only" htmlFor="tectum-study-query">
                    Research question
                  </label>
                  <input
                    id="tectum-study-query"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="e.g. What are the key tax considerations for property development in New Zealand?"
                    maxLength={400}
                    className="cortex-field min-w-0"
                    autoComplete="off"
                  />
                  <label className="sr-only" htmlFor="tectum-study-jurisdiction">
                    Jurisdiction
                  </label>
                  <select
                    id="tectum-study-jurisdiction"
                    value={jurisdiction}
                    onChange={(event) => setJurisdiction(event.target.value)}
                    className="cortex-field"
                  >
                    <option value="NZ">NZ</option>
                    <option value="AU">AU</option>
                    <option value="UK">UK</option>
                    <option value="US">US</option>
                    <option value="GLOBAL">Global</option>
                  </select>
                  <button
                    type="submit"
                    disabled={studyBusy || !researchReady}
                    className={cn(
                      "inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-[12px] font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40",
                    )}
                  >
                    {studyBusy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Search size={14} />
                    )}
                    {studyBusy ? "Researching" : "Run TECTUM study"}
                  </button>
                </form>

                {!researchReady ? (
                  <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                    TECTUM study execution activates after live research retrieval is configured and
                    the app is redeployed.
                  </p>
                ) : null}

                {studyError ? (
                  <p role="alert" className="mt-4 text-[12px] leading-relaxed text-amber-700">
                    {studyError}
                  </p>
                ) : null}

                {studyResult ? (
                  <div className="cortex-inset mt-5 p-4 sm:p-5" data-testid="tectum-study-result">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        ready={
                          studyResult.evidenceLevel === "VERIFIED" ||
                          studyResult.evidenceLevel === "CORROBORATED"
                        }
                        label={studyResult.evidenceLevel}
                      />
                      <span className="text-[11px] text-slate-400">
                        Confidence {studyResult.confidence} · {studyResult.findings.length} merged
                        sources · {studyResult.conflicts.length} conflicts
                      </span>
                    </div>
                    <p className="mt-3 text-[13px] leading-relaxed text-slate-700">
                      {studyResult.summary}
                    </p>
                    {studyResult.steps.length > 0 ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {studyResult.steps.map((step) => (
                          <span
                            key={step.id}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px]",
                              step.status === "completed"
                                ? "border-emerald-500/20 bg-emerald-50 text-emerald-700"
                                : step.status === "failed"
                                  ? "border-amber-500/20 bg-amber-50 text-amber-700"
                                  : "border-slate-200 bg-white text-slate-500",
                            )}
                          >
                            {step.status === "completed" ? (
                              <CheckCircle2 size={11} />
                            ) : (
                              <Globe2 size={11} />
                            )}
                            {step.purpose}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {studyResult.findings.length > 0 ? (
                      <ol className="mt-4 space-y-2">
                        {studyResult.findings.slice(0, 8).map((finding) => {
                          const title = String(finding.title ?? "Source");
                          const url = typeof finding.url === "string" ? finding.url : "";
                          const sourceName = String(finding.sourceName ?? finding.domain ?? "");
                          return (
                            <li
                              key={`${url}-${title}`}
                              className="flex items-start justify-between gap-3 border-t border-slate-200/70 pt-2 text-[12px] first:border-0 first:pt-0"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-800">{title}</p>
                                <p className="mt-0.5 text-[11px] text-slate-500">{sourceName}</p>
                              </div>
                              {url ? (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-900"
                                >
                                  Source <ArrowUpRight size={12} />
                                </a>
                              ) : null}
                            </li>
                          );
                        })}
                      </ol>
                    ) : null}
                    {studyResult.missingInformation.length > 0 ? (
                      <div className="mt-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                          Missing information
                        </p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-slate-500">
                          {studyResult.missingInformation.slice(0, 5).map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            </>
          ) : null}

          <p className="mt-8 text-center text-[11px] leading-relaxed text-slate-400">
            CORTEX settings report configuration and connectivity only. They do not claim that an
            untested provider or source has answered successfully.
          </p>
        </main>
      </div>
    </div>
  );
}
