"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  Building2,
  Database,
  FileSearch,
  FlaskConical,
  Network,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { OperatingHeader } from "@/navigation/OperatingHeader";
import { cn } from "@/lib/cn";
import type {
  AttributeValue,
  BenchmarkRecord,
  Contradiction,
  CorrectionRecord,
  CoverageReport,
  Hypothesis,
  HypothesisEvaluation,
  HypothesisPrediction,
  IngestionJob,
  PropertyClaim,
  PropertyEntity,
  ResearchEvidenceItem,
  ResearchFeedback,
  TectumKnowledgeQueryResult,
  TectumPropertyView,
  TectumSystem,
  TectumWorkspaceOverview,
} from "@/lib/tectum/types";
import { TECTUM_SYSTEMS } from "@/lib/tectum/types";

type PropertySummary = PropertyEntity & {
  currentClaimCount: number;
  totalClaimCount: number;
  evidenceCount: number;
  openContradictionCount: number;
  lastUpdated: string;
};

type HypothesisWithEvaluation = Hypothesis & { evaluation: HypothesisEvaluation };
type TabId =
  | "command"
  | "properties"
  | "evidence"
  | "contradictions"
  | "theories"
  | "coverage"
  | "operations";

type Notice = { tone: "success" | "error"; text: string } | null;

const TABS: Array<{ id: TabId; label: string; icon: typeof Network }> = [
  { id: "command", label: "Command centre", icon: Network },
  { id: "properties", label: "Property intelligence", icon: Building2 },
  { id: "evidence", label: "Evidence lab", icon: FileSearch },
  { id: "contradictions", label: "Contradictions", icon: AlertTriangle },
  { id: "theories", label: "Theory lab", icon: FlaskConical },
  { id: "coverage", label: "Coverage", icon: BarChart3 },
  { id: "operations", label: "Operations", icon: Activity },
];

const SYSTEM_LABELS: Record<TectumSystem, string> = {
  market: "Market Intelligence",
  financial: "Financial Intelligence",
  legal: "Legal Intelligence",
  development: "Development Intelligence",
  marketing: "Marketing Intelligence",
  investment: "Investment Intelligence",
  challenge: "Challenge Intelligence",
};

const LEVELS = ["VERIFIED", "CORROBORATED", "INDICATIVE", "ASSUMED", "UNKNOWN"] as const;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: { message?: string };
  } & T;
  if (!response.ok) {
    throw new Error(payload.error?.message ?? `Request failed (${response.status}).`);
  }
  return payload;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-NZ").format(value);
}

function formatDate(value?: string): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-NZ", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function displayValue(value: AttributeValue | undefined): string {
  if (value === null || value === undefined || value === "") return "Unknown";
  if (typeof value === "number") return formatNumber(value);
  return String(value);
}

function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[24px] border border-slate-900/[0.07] bg-white/80 p-5 shadow-[0_30px_70px_-55px_rgba(15,23,42,0.55)] backdrop-blur-xl",
        className,
      )}
    >
      {children}
    </section>
  );
}

function SectionTitle({
  eyebrow,
  title,
  detail,
  action,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.18em] text-emerald-700">
          {eyebrow}
        </p>
        <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-slate-900">
          {title}
        </h2>
        {detail ? <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-slate-500">{detail}</p> : null}
      </div>
      {action}
    </div>
  );
}

function Badge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: "slate" | "emerald" | "amber" | "rose" | "sky";
}) {
  const tones = {
    slate: "border-slate-900/10 bg-slate-50 text-slate-600",
    emerald: "border-emerald-600/20 bg-emerald-50 text-emerald-700",
    amber: "border-amber-500/20 bg-amber-50 text-amber-700",
    rose: "border-rose-500/20 bg-rose-50 text-rose-700",
    sky: "border-sky-500/20 bg-sky-50 text-sky-700",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.11em]",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

function levelTone(level: string): "emerald" | "sky" | "amber" | "slate" | "rose" {
  if (level === "VERIFIED") return "emerald";
  if (level === "CORROBORATED") return "sky";
  if (level === "INDICATIVE") return "amber";
  if (level === "ASSUMED") return "slate";
  return "rose";
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number | string;
  detail?: string;
}) {
  return (
    <div className="rounded-[20px] border border-slate-900/[0.06] bg-white/72 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
      <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">
        {label}
      </p>
      <p className="mt-2 text-[24px] font-semibold tracking-[-0.04em] text-slate-900">
        {typeof value === "number" ? formatNumber(value) : value}
      </p>
      {detail ? <p className="mt-1 text-[11.5px] leading-snug text-slate-500">{detail}</p> : null}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-[18px] border border-dashed border-slate-900/15 bg-slate-50/70 px-4 py-8 text-center text-[13px] text-slate-500">
      {text}
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="mb-1.5 block font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500">
      {children}
    </span>
  );
}

const inputClass =
  "w-full rounded-[14px] border border-slate-900/10 bg-white px-3.5 py-2.5 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500/50 focus:ring-4 focus:ring-emerald-500/10";
const textareaClass = cn(inputClass, "min-h-[92px] resize-y leading-relaxed");
const selectClass = inputClass;
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-[14px] bg-slate-900 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50";
const softButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-slate-900/10 bg-white px-3 py-2 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-600 transition hover:border-emerald-500/30 hover:text-emerald-700 disabled:opacity-50";

export function TectumWorkspace() {
  const [tab, setTab] = useState<TabId>("command");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const [overview, setOverview] = useState<TectumWorkspaceOverview | null>(null);
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [evidence, setEvidence] = useState<ResearchEvidenceItem[]>([]);
  const [contradictions, setContradictions] = useState<Contradiction[]>([]);
  const [hypotheses, setHypotheses] = useState<HypothesisWithEvaluation[]>([]);
  const [coverage, setCoverage] = useState<CoverageReport | null>(null);
  const [jobs, setJobs] = useState<IngestionJob[]>([]);
  const [feedback, setFeedback] = useState<ResearchFeedback[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkRecord[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRecord[]>([]);

  const [queryText, setQueryText] = useState("");
  const [querySystem, setQuerySystem] = useState<string>("");
  const [queryJurisdiction, setQueryJurisdiction] = useState<string>("");
  const [queryResult, setQueryResult] = useState<TectumKnowledgeQueryResult | null>(null);

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [propertyView, setPropertyView] = useState<TectumPropertyView | null>(null);
  const [claimCorrection, setClaimCorrection] = useState({ claimId: "", correctedValue: "", reason: "" });

  const [evidenceCorrection, setEvidenceCorrection] = useState({
    evidenceId: "",
    correctedClaim: "",
    reason: "",
  });
  const [resolveDraft, setResolveDraft] = useState({
    contradictionId: "",
    resolution: "",
    preferredClaimId: "",
  });

  const [hypothesisDraft, setHypothesisDraft] = useState({
    title: "",
    proposition: "",
    system: "market" as TectumSystem,
    kind: "HYPOTHESIS" as Hypothesis["kind"],
    assumptions: "",
    propertyId: "",
  });
  const [revisionDraft, setRevisionDraft] = useState({
    hypothesisId: "",
    proposition: "",
    changeReason: "",
    status: "OPEN" as Hypothesis["status"],
  });

  const [csvText, setCsvText] = useState("");
  const [csvName, setCsvName] = useState("");
  const [csvProvider, setCsvProvider] = useState("");
  const [csvJurisdiction, setCsvJurisdiction] = useState<"NZ" | "AU">("NZ");
  const [researchDraft, setResearchDraft] = useState({
    query: "",
    system: "market" as TectumSystem,
    jurisdiction: "NZ" as "NZ" | "AU",
  });
  const [feedbackDraft, setFeedbackDraft] = useState({
    system: "market" as TectumSystem,
    query: "",
    outcome: "MISSING_EVIDENCE" as ResearchFeedback["outcome"],
    notes: "",
  });

  const refreshAll = useCallback(async () => {
    try {
      const [
        overviewResponse,
        propertiesResponse,
        evidenceResponse,
        contradictionsResponse,
        hypothesesResponse,
        coverageResponse,
        jobsResponse,
        feedbackResponse,
        benchmarksResponse,
        correctionsResponse,
      ] = await Promise.all([
        requestJson<{ overview: TectumWorkspaceOverview }>("/api/tectum/overview"),
        requestJson<{ properties: PropertySummary[] }>("/api/tectum/properties"),
        requestJson<{ evidence: ResearchEvidenceItem[] }>("/api/tectum/evidence"),
        requestJson<{ contradictions: Contradiction[] }>("/api/tectum/contradictions"),
        requestJson<{ hypotheses: HypothesisWithEvaluation[] }>("/api/tectum/hypotheses"),
        requestJson<{ coverage: CoverageReport }>("/api/tectum/coverage"),
        requestJson<{ jobs: IngestionJob[] }>("/api/tectum/jobs"),
        requestJson<{ feedback: ResearchFeedback[] }>("/api/tectum/feedback"),
        requestJson<{ benchmarks: BenchmarkRecord[] }>("/api/tectum/benchmarks"),
        requestJson<{ corrections: CorrectionRecord[] }>("/api/tectum/corrections"),
      ]);
      setOverview(overviewResponse.overview);
      setProperties(propertiesResponse.properties);
      setEvidence(evidenceResponse.evidence);
      setContradictions(contradictionsResponse.contradictions);
      setHypotheses(hypothesesResponse.hypotheses);
      setCoverage(coverageResponse.coverage);
      setJobs(jobsResponse.jobs);
      setFeedback(feedbackResponse.feedback);
      setBenchmarks(benchmarksResponse.benchmarks);
      setCorrections(correctionsResponse.corrections);
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to load the TECTUM workspace.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!selectedPropertyId) {
      setPropertyView(null);
      return;
    }
    let active = true;
    void requestJson<{ view: TectumPropertyView }>(`/api/tectum/properties/${encodeURIComponent(selectedPropertyId)}`)
      .then((response) => {
        if (active) setPropertyView(response.view);
      })
      .catch((error: unknown) => {
        if (active) {
          setPropertyView(null);
          setNotice({
            tone: "error",
            text: error instanceof Error ? error.message : "Unable to load the property record.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [selectedPropertyId]);

  async function perform(label: string, action: () => Promise<void>) {
    setBusy(label);
    setNotice(null);
    try {
      await action();
      await refreshAll();
      setNotice({ tone: "success", text: `${label} completed and recorded in the audit trail.` });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "The action could not be completed.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function runQuery(event: React.FormEvent) {
    event.preventDefault();
    if (queryText.trim().length < 2) {
      setNotice({ tone: "error", text: "Enter a question for TECTUM to research." });
      return;
    }
    setBusy("Knowledge query");
    setNotice(null);
    try {
      const response = await requestJson<{ result: TectumKnowledgeQueryResult }>("/api/tectum/query", {
        method: "POST",
        body: JSON.stringify({
          query: queryText,
          system: querySystem || undefined,
          jurisdiction: queryJurisdiction || undefined,
        }),
      });
      setQueryResult(response.result);
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "The knowledge query failed.",
      });
    } finally {
      setBusy(null);
    }
  }

  const latestBenchmark = overview?.latestBenchmark ?? benchmarks[0];
  const openContradictions = useMemo(
    () => contradictions.filter((item) => item.status !== "RESOLVED"),
    [contradictions],
  );

  function startEvidenceCorrection(item: ResearchEvidenceItem) {
    setEvidenceCorrection({ evidenceId: item.id, correctedClaim: item.claim, reason: "" });
    setTab("evidence");
    setNotice({ tone: "success", text: "Evidence selected for a reasoned, audited correction." });
  }

  function startClaimCorrection(claim: PropertyClaim) {
    setClaimCorrection({
      claimId: claim.id,
      correctedValue: claim.value === null ? "" : String(claim.value),
      reason: "",
    });
    setNotice({ tone: "success", text: "Claim selected for correction. The current value will be retained as history." });
  }

  function startRevision(item: HypothesisWithEvaluation) {
    const current = item.versions[item.versions.length - 1];
    setRevisionDraft({
      hypothesisId: item.id,
      proposition: current.proposition,
      changeReason: "",
      status: item.status,
    });
    setTab("theories");
    setNotice({ tone: "success", text: "A new hypothesis version will be created; earlier versions are preserved." });
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_16%_8%,rgba(16,185,129,0.09),transparent_34%),radial-gradient(circle_at_86%_22%,rgba(148,163,184,0.16),transparent_34%),linear-gradient(180deg,#f8faf9_0%,#f1f5f4_100%)] text-slate-900">
      <OperatingHeader active="tectum" />

      <main className="mx-auto w-full max-w-[1580px] px-3 pb-16 pt-5 sm:px-6 lg:px-8">
        <section className="relative overflow-hidden rounded-[30px] border border-white/80 bg-white/72 px-5 py-6 shadow-[0_40px_100px_-70px_rgba(15,23,42,0.7)] backdrop-blur-2xl sm:px-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/12 blur-3xl"
          />
          <div className="relative flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="emerald">Shared intelligence nervous system</Badge>
                <Badge>New Zealand · Australia</Badge>
                <Badge>Evidence-aware</Badge>
              </div>
              <h1 className="mt-4 text-[34px] font-semibold leading-none tracking-[-0.05em] text-slate-950 sm:text-[46px]">
                TECTUM
              </h1>
              <p className="mt-2 text-[14px] leading-relaxed text-slate-500">
                Property knowledge acquisition, provenance, contradiction intelligence and continuous learning for all seven CORTEX systems.
              </p>
            </div>
            <button
              type="button"
              className={softButton}
              disabled={loading || busy !== null}
              onClick={() => void refreshAll()}
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : undefined} />
              Refresh workspace
            </button>
          </div>
        </section>

        {notice ? (
          <div
            role="status"
            className={cn(
              "mt-4 flex items-start justify-between gap-3 rounded-[18px] border px-4 py-3 text-[13px]",
              notice.tone === "error"
                ? "border-rose-500/20 bg-rose-50/80 text-rose-700"
                : "border-emerald-600/20 bg-emerald-50/75 text-emerald-800",
            )}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="font-mono text-[9px] uppercase tracking-widest opacity-60">
              Dismiss
            </button>
          </div>
        ) : null}

        <nav aria-label="TECTUM workspace" className="mt-5 flex gap-1 overflow-x-auto rounded-[18px] border border-slate-900/[0.06] bg-white/65 p-1.5 backdrop-blur-xl">
          {TABS.map((item) => {
            const Icon = item.icon;
            const current = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={current ? "page" : undefined}
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-[13px] px-3.5 py-2.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] transition",
                  current ? "bg-slate-900 text-white shadow-[0_10px_24px_-16px_rgba(15,23,42,0.8)]" : "text-slate-500 hover:bg-white hover:text-slate-800",
                )}
              >
                <Icon size={13} strokeWidth={1.8} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div className="mt-5">
            <EmptyState text="Loading the TECTUM knowledge nervous system…" />
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {tab === "command" ? (
              <>
                <Panel>
                  <SectionTitle
                    eyebrow="Research access"
                    title="Ask TECTUM"
                    detail="Query the shared knowledge base through a named intelligence system. Access is limited to that system's readable domains and every query is logged."
                  />
                  <form onSubmit={runQuery} className="grid gap-3 lg:grid-cols-[1fr_200px_130px_auto]">
                    <label>
                      <FieldLabel>Research question</FieldLabel>
                      <input
                        className={inputClass}
                        value={queryText}
                        onChange={(event) => setQueryText(event.target.value)}
                        placeholder="e.g. What evidence supports the rent estimate for this property?"
                      />
                    </label>
                    <label>
                      <FieldLabel>Requesting system</FieldLabel>
                      <select className={selectClass} value={querySystem} onChange={(event) => setQuerySystem(event.target.value)}>
                        <option value="">General overview</option>
                        {TECTUM_SYSTEMS.map((system) => (
                          <option key={system} value={system}>{SYSTEM_LABELS[system]}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <FieldLabel>Jurisdiction</FieldLabel>
                      <select className={selectClass} value={queryJurisdiction} onChange={(event) => setQueryJurisdiction(event.target.value)}>
                        <option value="">All</option>
                        <option value="NZ">New Zealand</option>
                        <option value="AU">Australia</option>
                      </select>
                    </label>
                    <div className="flex items-end">
                      <button className={primaryButton} disabled={busy !== null} type="submit">
                        <Search size={13} />
                        {busy === "Knowledge query" ? "Searching" : "Query"}
                      </button>
                    </div>
                  </form>

                  {queryResult ? (
                    <div className="mt-4 rounded-[20px] border border-slate-900/[0.06] bg-slate-50/65 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={queryResult.policy.canRead ? "emerald" : "rose"}>
                          {queryResult.policy.canRead ? "Policy access granted" : "Domain access denied"}
                        </Badge>
                        <Badge>{queryResult.totalMatched} matched</Badge>
                        {queryResult.system ? <Badge>{SYSTEM_LABELS[queryResult.system]}</Badge> : null}
                      </div>
                      <p className="mt-2 text-[12px] leading-relaxed text-slate-500">{queryResult.policy.explanation}</p>
                      {queryResult.blockers.length > 0 ? (
                        <div className="mt-3 rounded-[14px] border border-amber-500/20 bg-amber-50/70 p-3 text-[12px] text-amber-800">
                          {queryResult.blockers.map((blocker) => <p key={blocker}>• {blocker}</p>)}
                        </div>
                      ) : null}
                      {queryResult.claims.length > 0 ? (
                        <div className="mt-3 grid gap-2 md:grid-cols-2">
                          {queryResult.claims.slice(0, 8).map((claim) => (
                            <div key={claim.id} className="rounded-[15px] border border-slate-900/[0.06] bg-white p-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-500">
                                  {claim.attribute.replace(/_/g, " ")}
                                </span>
                                <Badge tone={levelTone(claim.level)}>{claim.level}</Badge>
                              </div>
                              <p className="mt-1.5 text-[14px] font-medium text-slate-900">
                                {displayValue(claim.value)} {claim.unit ?? ""}
                              </p>
                              <p className="mt-1 text-[11px] text-slate-500">
                                {claim.asOf ? `As of ${formatDate(claim.asOf)}` : "No effective date recorded"} · {claim.status}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {queryResult.evidence.length > 0 ? (
                        <div className="mt-3 space-y-2">
                          {queryResult.evidence.slice(0, 5).map((item) => (
                            <div key={item.id} className="rounded-[14px] border border-slate-900/[0.06] bg-white p-3 text-[12.5px] text-slate-600">
                              <div className="mb-1 flex flex-wrap gap-2">
                                <Badge tone={levelTone(item.level)}>{item.level}</Badge>
                                <Badge>{item.sourceClass.replace(/_/g, " ")}</Badge>
                              </div>
                              {item.claim}
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {queryResult.claims.length === 0 && queryResult.evidence.length === 0 ? (
                        <div className="mt-3">
                          <EmptyState text="No matching stored claims or evidence. This is a real coverage gap, not a fabricated answer." />
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </Panel>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <StatCard label="Properties" value={overview?.counts.properties ?? 0} detail="Resolved entities with provenance" />
                  <StatCard label="Evidence items" value={overview?.counts.evidence ?? 0} detail="Classified observations and research" />
                  <StatCard label="Open contradictions" value={overview?.counts.openContradictions ?? 0} detail="Never auto-resolved by assumption" />
                  <StatCard label="Active hypotheses" value={overview?.counts.activeHypotheses ?? 0} detail="Competing explanations under test" />
                </div>

                <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
                  <Panel>
                    <SectionTitle eyebrow="Evidence classification" title="Knowledge by evidence level" detail="Stored material is separated by verification status. It is not upgraded without evidence." />
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      {LEVELS.map((level) => (
                        <div key={level} className="rounded-[18px] border border-slate-900/[0.06] bg-slate-50/60 p-3.5">
                          <Badge tone={levelTone(level)}>{level}</Badge>
                          <p className="mt-2 text-[22px] font-semibold tracking-[-0.035em] text-slate-900">
                            {formatNumber(overview?.evidenceByLevel[level] ?? 0)}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {(overview?.jurisdictions ?? []).map((jurisdiction) => (
                        <div key={jurisdiction.jurisdiction} className="rounded-[18px] border border-slate-900/[0.06] bg-white p-4">
                          <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-slate-900">{jurisdiction.jurisdiction === "NZ" ? "New Zealand" : "Australia"}</h3>
                            <Badge tone="emerald">{jurisdiction.claims} claims</Badge>
                          </div>
                          <p className="mt-2 text-[12px] text-slate-500">
                            {jurisdiction.properties} properties · {jurisdiction.sources} sources · {jurisdiction.openContradictions} open contradictions
                          </p>
                        </div>
                      ))}
                    </div>
                  </Panel>

                  <Panel>
                    <SectionTitle eyebrow="Collaboration" title="Seven-system access" detail="Each system reads only its declared knowledge domains." />
                    <div className="space-y-2">
                      {(overview?.systems ?? []).map((item) => (
                        <div key={item.system} className="flex items-center justify-between gap-3 rounded-[15px] border border-slate-900/[0.06] bg-white/75 px-3.5 py-3">
                          <div>
                            <p className="text-[13px] font-medium text-slate-800">{SYSTEM_LABELS[item.system]}</p>
                            <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.09em] text-slate-400">
                              {item.readableDomains.join(" · ")}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-[13px] font-semibold text-slate-900">{item.accessibleClaims}</p>
                            <p className="font-mono text-[8.5px] uppercase tracking-[0.09em] text-slate-400">claims</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                  <Panel>
                    <SectionTitle eyebrow="Temporal record" title="Recent evidence" />
                    {evidence.length === 0 ? (
                      <EmptyState text="No evidence has been ingested yet. Upload a CSV or enter a researched source in Operations." />
                    ) : (
                      <div className="space-y-2.5">
                        {evidence.slice(0, 5).map((item) => (
                          <div key={item.id} className="rounded-[16px] border border-slate-900/[0.06] bg-white/70 p-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone={levelTone(item.level)}>{item.level}</Badge>
                              <Badge>{item.jurisdiction}</Badge>
                              <span className="text-[10.5px] text-slate-400">{formatDate(item.recordedAt)}</span>
                            </div>
                            <p className="mt-2 text-[13px] leading-relaxed text-slate-700">{item.claim}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                  <Panel>
                    <SectionTitle eyebrow="Latest evaluation" title="Learning benchmark" />
                    {latestBenchmark ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <StatCard label="Evidence quality index" value={`${latestBenchmark.evidenceQualityIndex}%`} />
                        <StatCard label="Prediction accuracy" value={latestBenchmark.predictionAccuracy === null ? "Unscored" : `${latestBenchmark.predictionAccuracy}%`} />
                        <StatCard label="Corrections applied" value={latestBenchmark.correctionsApplied} />
                        <StatCard label="Resolved contradictions" value={latestBenchmark.resolvedContradictions} />
                        <div className="sm:col-span-2 rounded-[16px] border border-slate-900/[0.06] bg-white/70 p-3.5 text-[12px] leading-relaxed text-slate-500">
                          {latestBenchmark.notes.map((note) => <p key={note}>• {note}</p>)}
                        </div>
                      </div>
                    ) : (
                      <EmptyState text="No benchmark exists yet. Run one from Operations to evaluate the current knowledge base." />
                    )}
                  </Panel>
                </div>
              </>
            ) : null}

            {tab === "properties" ? (
              <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
                <Panel>
                  <SectionTitle eyebrow="Resolved entities" title="Property records" detail="Duplicate candidates stay separate until confirmed." />
                  {properties.length === 0 ? (
                    <EmptyState text="No resolved property records yet. Ingest a property CSV to begin." />
                  ) : (
                    <div className="space-y-2">
                      {properties.map((property) => (
                        <button
                          key={property.id}
                          type="button"
                          onClick={() => setSelectedPropertyId(property.id)}
                          className={cn(
                            "w-full rounded-[17px] border p-3.5 text-left transition",
                            selectedPropertyId === property.id
                              ? "border-emerald-600/30 bg-emerald-50/65 shadow-[0_14px_30px_-24px_rgba(5,150,105,0.65)]"
                              : "border-slate-900/[0.06] bg-white/70 hover:border-slate-900/15 hover:bg-white",
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13px] font-semibold leading-snug text-slate-900">{property.canonicalAddress}</p>
                            <Badge>{property.jurisdiction}</Badge>
                          </div>
                          <p className="mt-1 text-[11.5px] text-slate-500">
                            {property.suburb ?? "Suburb unknown"} · {property.currentClaimCount} current claims · {property.evidenceCount} evidence
                          </p>
                          {property.openContradictionCount > 0 ? (
                            <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                              {property.openContradictionCount} open contradiction{property.openContradictionCount === 1 ? "" : "s"}
                            </p>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                </Panel>

                <div className="space-y-5">
                  {!selectedPropertyId ? (
                    <Panel>
                      <EmptyState text="Select a property record to inspect its claims, sources, graph and missing knowledge." />
                    </Panel>
                  ) : !propertyView ? (
                    <Panel>
                      <EmptyState text="Loading property intelligence…" />
                    </Panel>
                  ) : (
                    <>
                      <Panel>
                        <SectionTitle
                          eyebrow={`${propertyView.property.jurisdiction} property`}
                          title={propertyView.property.canonicalAddress}
                          detail={`${propertyView.property.suburb ?? "Suburb unknown"}${propertyView.property.city ? `, ${propertyView.property.city}` : ""} · ${propertyView.property.propertyType ?? "Property type unknown"}`}
                        />
                        <div className="grid gap-3 sm:grid-cols-3">
                          <StatCard label="Current claims" value={propertyView.claims.filter((claim) => claim.status === "CURRENT").length} />
                          <StatCard label="Evidence" value={propertyView.evidence.length} />
                          <StatCard label="Open contradictions" value={propertyView.contradictions.filter((item) => item.status !== "RESOLVED").length} />
                        </div>
                        {propertyView.missingAttributes.length > 0 ? (
                          <div className="mt-4 rounded-[17px] border border-amber-500/20 bg-amber-50/65 p-3.5">
                            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-amber-700">Missing knowledge</p>
                            <p className="mt-1 text-[12.5px] text-amber-800">
                              {propertyView.missingAttributes.map((attribute) => attribute.replace(/_/g, " ")).join(" · ")}
                            </p>
                          </div>
                        ) : null}
                      </Panel>

                      <Panel>
                        <SectionTitle eyebrow="Provenance and corrections" title="Claims" detail="Superseded claims are retained and never overwritten invisibly." />
                        {propertyView.claims.length === 0 ? (
                          <EmptyState text="No claims recorded for this property." />
                        ) : (
                          <div className="space-y-2.5">
                            {propertyView.claims.map((claim) => (
                              <div key={claim.id} className="rounded-[17px] border border-slate-900/[0.06] bg-white/72 p-3.5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                                      {claim.attribute.replace(/_/g, " ")}
                                    </p>
                                    <p className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-slate-900">
                                      {displayValue(claim.value)} {claim.unit ?? ""}
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge tone={claim.status === "CURRENT" ? "emerald" : "slate"}>{claim.status}</Badge>
                                    <Badge tone={levelTone(claim.level)}>{claim.level}</Badge>
                                    {claim.status === "CURRENT" ? (
                                      <button type="button" className={softButton} onClick={() => startClaimCorrection(claim)}>
                                        Correct
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                                <p className="mt-2 text-[12px] leading-relaxed text-slate-500">{claim.classificationRationale}</p>
                                <p className="mt-1 text-[11px] text-slate-400">
                                  Quality {claim.qualityScore} · {claim.asOf ? `effective ${formatDate(claim.asOf)}` : "effective date unknown"} · source {claim.sourceId}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {claimCorrection.claimId ? (
                          <form
                            className="mt-4 rounded-[19px] border border-emerald-600/20 bg-emerald-50/45 p-4"
                            onSubmit={(event) => {
                              event.preventDefault();
                              void perform("Claim correction", async () => {
                                const raw = claimCorrection.correctedValue.trim();
                                const numeric = raw !== "" && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
                                await requestJson("/api/tectum/corrections", {
                                  method: "POST",
                                  body: JSON.stringify({
                                    target: "claim",
                                    claimId: claimCorrection.claimId,
                                    correctedValue: numeric,
                                    reason: claimCorrection.reason,
                                  }),
                                });
                                setClaimCorrection({ claimId: "", correctedValue: "", reason: "" });
                              });
                            }}
                          >
                            <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
                              Correct selected claim
                            </p>
                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                              <label>
                                <FieldLabel>Corrected value</FieldLabel>
                                <input
                                  className={inputClass}
                                  value={claimCorrection.correctedValue}
                                  onChange={(event) => setClaimCorrection((current) => ({ ...current, correctedValue: event.target.value }))}
                                  required
                                />
                              </label>
                              <label>
                                <FieldLabel>Reason for correction</FieldLabel>
                                <input
                                  className={inputClass}
                                  value={claimCorrection.reason}
                                  onChange={(event) => setClaimCorrection((current) => ({ ...current, reason: event.target.value }))}
                                  placeholder="Evidence reviewed and accepted correction"
                                  required
                                />
                              </label>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="submit" className={primaryButton} disabled={busy !== null}>Save correction</button>
                              <button type="button" className={softButton} onClick={() => setClaimCorrection({ claimId: "", correctedValue: "", reason: "" })}>Cancel</button>
                            </div>
                          </form>
                        ) : null}
                      </Panel>

                      <div className="grid gap-5 lg:grid-cols-2">
                        <Panel>
                          <SectionTitle eyebrow="Evidence trail" title="Supporting material" />
                          {propertyView.evidence.length === 0 ? <EmptyState text="No evidence attached yet." /> : (
                            <div className="space-y-2.5">
                              {propertyView.evidence.map((item) => (
                                <div key={item.id} className="rounded-[16px] border border-slate-900/[0.06] bg-white/70 p-3.5">
                                  <div className="flex flex-wrap gap-2">
                                    <Badge tone={levelTone(item.level)}>{item.level}</Badge>
                                    <Badge>{item.freshness}</Badge>
                                  </div>
                                  <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">{item.claim}</p>
                                  <p className="mt-1.5 text-[11px] text-slate-400">{item.sourceClass.replace(/_/g, " ")} · {formatDate(item.recordedAt)}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </Panel>
                        <Panel>
                          <SectionTitle eyebrow="Entity resolution" title="Graph and duplicates" />
                          {propertyView.entityLinks.length === 0 && propertyView.duplicateCandidates.length === 0 ? (
                            <EmptyState text="No entity links or duplicate candidates recorded." />
                          ) : (
                            <div className="space-y-2">
                              {[...propertyView.entityLinks, ...propertyView.duplicateCandidates].map((link) => (
                                <div key={link.id} className="rounded-[15px] border border-slate-900/[0.06] bg-white/70 p-3 text-[12px] text-slate-600">
                                  <div className="flex items-center justify-between gap-2">
                                    <Badge tone={link.status === "CONFIRMED" ? "emerald" : "amber"}>{link.status}</Badge>
                                    <span className="font-mono text-[9px] text-slate-400">score {link.score}</span>
                                  </div>
                                  <p className="mt-1.5 text-slate-700">{link.reasons.join(" · ") || "Link reason not recorded"}</p>
                                </div>
                              ))}
                            </div>
                          )}
                          {propertyView.sources.length > 0 ? (
                            <div className="mt-4 space-y-2">
                              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">Sources</p>
                              {propertyView.sources.map((source) => (
                                <div key={source.id} className="flex items-center justify-between gap-2 rounded-[14px] border border-slate-900/[0.06] bg-white/70 px-3 py-2.5 text-[12px]">
                                  <span className="text-slate-700">{source.title}</span>
                                  <Badge>{source.sourceClass.replace(/_/g, " ")}</Badge>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </Panel>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : null}

            {tab === "evidence" ? (
              <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
                <Panel>
                  <SectionTitle eyebrow="Evidence lab" title="Classified evidence" detail="Every item carries a source class, evidence level, freshness and quality score." />
                  {evidence.length === 0 ? <EmptyState text="No evidence stored. Ingest material from Operations to populate the lab." /> : (
                    <div className="space-y-2.5">
                      {evidence.map((item) => (
                        <div key={item.id} className="rounded-[18px] border border-slate-900/[0.06] bg-white/72 p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={levelTone(item.level)}>{item.level}</Badge>
                            <Badge>{item.jurisdiction}</Badge>
                            <Badge>{item.sourceClass.replace(/_/g, " ")}</Badge>
                            <Badge>{item.freshness}</Badge>
                            <span className="font-mono text-[9px] text-slate-400">quality {item.qualityScore}</span>
                          </div>
                          <p className="mt-2.5 text-[13px] leading-relaxed text-slate-700">{item.claim}</p>
                          <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">{item.classificationRationale}</p>
                          <div className="mt-3 flex wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-400">
                              {item.domain} · {item.attribute?.replace(/_/g, " ") ?? "no attribute"} · {formatDate(item.recordedAt)}
                            </span>
                            <button type="button" className={softButton} onClick={() => startEvidenceCorrection(item)}>
                              Correct evidence
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>

                <div className="space-y-5">
                  <Panel>
                    <SectionTitle eyebrow="Auditable workflow" title="Correct evidence" detail="The original evidence is retained; the correction and reason are recorded as history." />
                    <form
                      className="space-y-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void perform("Evidence correction", async () => {
                          await requestJson("/api/tectum/corrections", {
                            method: "POST",
                            body: JSON.stringify({
                              target: "evidence",
                              evidenceId: evidenceCorrection.evidenceId,
                              correctedClaim: evidenceCorrection.correctedClaim,
                              reason: evidenceCorrection.reason,
                            }),
                          });
                          setEvidenceCorrection({ evidenceId: "", correctedClaim: "", reason: "" });
                        });
                      }}
                    >
                      <label>
                        <FieldLabel>Evidence item</FieldLabel>
                        <select
                          className={selectClass}
                          value={evidenceCorrection.evidenceId}
                          onChange={(event) => {
                            const selected = evidence.find((item) => item.id === event.target.value);
                            setEvidenceCorrection({ evidenceId: event.target.value, correctedClaim: selected?.claim ?? "", reason: "" });
                          }}
                          required
                        >
                          <option value="">Select evidence…</option>
                          {evidence.map((item) => (
                            <option key={item.id} value={item.id}>{item.claim.slice(0, 90)}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <FieldLabel>Corrected claim text</FieldLabel>
                        <textarea
                          className={textareaClass}
                          value={evidenceCorrection.correctedClaim}
                          onChange={(event) => setEvidenceCorrection((current) => ({ ...current, correctedClaim: event.target.value }))}
                          required
                        />
                      </label>
                      <label>
                        <FieldLabel>Reason and supporting basis</FieldLabel>
                        <textarea
                          className={textareaClass}
                          value={evidenceCorrection.reason}
                          onChange={(event) => setEvidenceCorrection((current) => ({ ...current, reason: event.target.value }))}
                          placeholder="Explain exactly why the original evidence is wrong or incomplete."
                          required
                        />
                      </label>
                      <button type="submit" className={primaryButton} disabled={busy !== null || !evidenceCorrection.evidenceId}>
                        Record correction
                      </button>
                    </form>
                  </Panel>

                  <Panel>
                    <SectionTitle eyebrow="Audit trail" title="Recent corrections" />
                    {corrections.length === 0 ? <EmptyState text="No corrections have been recorded." /> : (
                      <div className="space-y-2.5">
                        {corrections.slice(0, 8).map((correction) => (
                          <div key={correction.id} className="rounded-[15px] border border-slate-900/[0.06] bg-white/70 p-3 text-[12px]">
                            <div className="flex items-center justify-between gap-2">
                              <Badge tone="emerald">{correction.targetType}</Badge>
                              <span className="text-[10px] text-slate-400">{formatDate(correction.createdAt)}</span>
                            </div>
                            <p className="mt-1.5 text-slate-700">{correction.reason}</p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {displayValue(correction.previousValue)} → {displayValue(correction.correctedValue)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>
              </div>
            ) : null}

            {tab === "contradictions" ? (
              <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
                <Panel>
                  <SectionTitle eyebrow="Independent challenge" title="Contradictions" detail="Competing claims remain visible until a reasoned resolution is recorded." />
                  {contradictions.length === 0 ? <EmptyState text="No contradictions detected in the current knowledge base." /> : (
                    <div className="space-y-3">
                      {contradictions.map((item) => (
                        <div key={item.id} className="rounded-[19px] border border-slate-900/[0.06] bg-white/72 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-2">
                              <Badge tone={item.status === "RESOLVED" ? "emerald" : item.status === "REVIEWED" ? "sky" : "amber"}>{item.status}</Badge>
                              <Badge>{item.attribute.replace(/_/g, " ")}</Badge>
                              <Badge>{item.jurisdiction}</Badge>
                            </div>
                            <span className="text-[10.5px] text-slate-400">{formatDate(item.updatedAt)}</span>
                          </div>
                          <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-600">{item.explanation}</p>
                          <div className="mt-3 grid gap-2 md:grid-cols-2">
                            {[item.claimA, item.claimB].map((claim, index) => (
                              <div key={claim.id} className="rounded-[15px] border border-slate-900/[0.06] bg-slate-50/70 p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">
                                    {index === 0 ? "Claim A" : "Claim B"}
                                  </span>
                                  <Badge tone={levelTone(claim.level)}>{claim.level}</Badge>
                                </div>
                                <p className="mt-1.5 text-[15px] font-semibold text-slate-900">{displayValue(claim.value)}</p>
                                {claim.label ? <p className="mt-1 text-[11.5px] text-slate-500">{claim.label}</p> : null}
                                {item.preferredClaimId === claim.id ? (
                                  <p className="mt-1.5 text-[10.5px] font-medium text-emerald-700">Preferred claim in recorded resolution</p>
                                ) : null}
                              </div>
                            ))}
                          </div>
                          {item.resolution ? (
                            <div className="mt-3 rounded-[14px] border border-emerald-600/15 bg-emerald-50/55 p-3 text-[12px] text-emerald-900">
                              <span className="font-mono text-[9px] uppercase tracking-[0.12em]">Resolution</span>
                              <p className="mt-1">{item.resolution}</p>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className={cn(softButton, "mt-3")}
                              onClick={() => setResolveDraft({ contradictionId: item.id, resolution: "", preferredClaimId: "" })}
                            >
                              Resolve with reasoning
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>

                <Panel>
                  <SectionTitle eyebrow="Reasoned resolution" title="Review or resolve" detail="Choose which claim is preferred only when the evidence supports it." />
                  {resolveDraft.contradictionId ? (
                    <form
                      className="space-y-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void perform("Contradiction resolution", async () => {
                          await requestJson("/api/tectum/contradictions", {
                            method: "PATCH",
                            body: JSON.stringify({
                              contradictionId: resolveDraft.contradictionId,
                              status: resolveDraft.preferredClaimId ? "RESOLVED" : "REVIEWED",
                              resolution: resolveDraft.resolution,
                              preferredClaimId: resolveDraft.preferredClaimId || undefined,
                            }),
                          });
                          setResolveDraft({ contradictionId: "", resolution: "", preferredClaimId: "" });
                        });
                      }}
                    >
                      <label>
                        <FieldLabel>Resolution reasoning</FieldLabel>
                        <textarea
                          className={textareaClass}
                          value={resolveDraft.resolution}
                          onChange={(event) => setResolveDraft((current) => ({ ...current, resolution: event.target.value }))}
                          placeholder="Explain which evidence is more reliable, current and relevant."
                          required
                        />
                      </label>
                      <label>
                        <FieldLabel>Preferred claim</FieldLabel>
                        <select
                          className={selectClass}
                          value={resolveDraft.preferredClaimId}
                          onChange={(event) => setResolveDraft((current) => ({ ...current, preferredClaimId: event.target.value }))}
                        >
                          <option value="">No preferred claim yet — mark reviewed</option>
                          {(() => {
                            const target = contradictions.find((item) => item.id === resolveDraft.contradictionId);
                            if (!target) return null;
                            return [target.claimA, target.claimB].map((claim, index) => (
                              <option key={claim.id} value={claim.id}>
                                {index === 0 ? "Claim A" : "Claim B"} — {displayValue(claim.value)}
                              </option>
                            ));
                          })()}
                        </select>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" className={primaryButton} disabled={busy !== null}>Record resolution</button>
                        <button
                          type="button"
                          className={softButton}
                          onClick={() => setResolveDraft({ contradictionId: "", resolution: "", preferredClaimId: "" })}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <EmptyState text={`${openContradictions.length} contradiction${openContradictions.length === 1 ? "" : "s"} still require review. Select one from the list.`} />
                  )}
                </Panel>
              </div>
            ) : null}

            {tab === "theories" ? (
              <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
                <Panel>
                  <SectionTitle eyebrow="Independent theory lab" title="Hypotheses, estimates and predictions" detail="Every evaluation uses only stored evidence. Earlier versions remain intact and predictions are scored after the event." />
                  {hypotheses.length === 0 ? <EmptyState text="No hypotheses yet. Create a competing explanation and identify how to test it." /> : (
                    <div className="space-y-3">
                      {hypotheses.map((item) => {
                        const current = item.versions[item.versions.length - 1];
                        return (
                          <div key={item.id} className="rounded-[20px] border border-slate-900/[0.06] bg-white/72 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge tone={item.kind === "HYPOTHESIS" ? "emerald" : "sky"}>{item.kind}</Badge>
                                  <Badge>{item.status.replace(/_/g, " ")}</Badge>
                                  <Badge>{SYSTEM_LABELS[item.system]}</Badge>
                                </div>
                                <h3 className="mt-2 text-[16px] font-semibold tracking-[-0.02em] text-slate-900">{item.title}</h3>
                              </div>
                              <div className="flex shrink-0 flex-wrap gap-2">
                                <Badge tone={item.evaluation.label === "STRONG" ? "emerald" : item.evaluation.label === "MODERATE" ? "sky" : "amber"}>
                                  {item.evaluation.label} · {item.evaluation.strength}%
                                </Badge>
                                <button type="button" className={softButton} onClick={() => startRevision(item)}>Revise</button>
                              </div>
                            </div>
                            <p className="mt-2 text-[13px] leading-relaxed text-slate-700">{current.proposition}</p>
                            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">{item.evaluation.explanation}</p>
                            <div className="mt-3 grid gap-2 sm:grid-cols-3">
                              <div className="rounded-[14px] bg-slate-50/80 p-2.5 text-[11.5px] text-slate-600">
                                <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-400">Support</span>
                                <p className="mt-1 font-semibold text-slate-900">{item.evaluation.supportingWeight}</p>
                              </div>
                              <div className="rounded-[14px] bg-slate-50/80 p-2.5 text-[11.5px] text-slate-600">
                                <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-400">Contradict</span>
                                <p className="mt-1 font-semibold text-slate-900">{item.evaluation.contradictingWeight}</p>
                              </div>
                              <div className="rounded-[14px] bg-slate-50/80 p-2.5 text-[11.5px] text-slate-600">
                                <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-400">Open items</span>
                                <p className="mt-1 font-semibold text-slate-900">{item.evaluation.openContradictions}</p>
                              </div>
                            </div>
                            {current.assumptions.length > 0 ? (
                              <div className="mt-3">
                                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">Assumptions</p>
                                <p className="mt-1 text-[12px] text-slate-600">{current.assumptions.join(" · ")}</p>
                              </div>
                            ) : null}
                            {current.nextTests.length > 0 ? (
                              <div className="mt-3">
                                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">Next tests</p>
                                <p className="mt-1 text-[12px] text-slate-600">{current.nextTests.join(" · ")}</p>
                              </div>
                            ) : null}
                            {current.predictions.length > 0 ? (
                              <div className="mt-3 space-y-2">
                                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">Predictions · scored over time</p>
                                {current.predictions.map((prediction: HypothesisPrediction) => (
                                  <div key={prediction.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-slate-900/[0.06] bg-white p-2.5">
                                    <div className="min-w-0">
                                      <p className="text-[12px] text-slate-700">{prediction.outcome ?? prediction.statement}</p>
                                      <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-slate-400">
                                        {prediction.status} · {prediction.expectedBy ? `expected by ${formatDate(prediction.expectedBy)}` : "no expected date"} · {prediction.evidenceIds.length} evidence
                                      </p>
                                    </div>
                                    {prediction.status === "UNTESTED" ? (
                                      <div className="flex gap-1.5">
                                        <button
                                          type="button"
                                          className={softButton}
                                          disabled={busy !== null}
                                          onClick={() => void perform("Prediction update", async () => {
                                            await requestJson("/api/tectum/hypotheses", {
                                              method: "PATCH",
                                              body: JSON.stringify({ hypothesisId: item.id, predictionId: prediction.id, status: "CONFIRMED" }),
                                            });
                                          })}
                                        >
                                          Confirm
                                        </button>
                                        <button
                                          type="button"
                                          className={softButton}
                                          disabled={busy !== null}
                                          onClick={() => void perform("Prediction update", async () => {
                                            await requestJson("/api/tectum/hypotheses", {
                                              method: "PATCH",
                                              body: JSON.stringify({ hypothesisId: item.id, predictionId: prediction.id, status: "REFUTED" }),
                                            });
                                          })}
                                        >
                                          Refute
                                        </button>
                                      </div>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            ) : null}
                            <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.1em] text-slate-400">
                              Version {item.currentVersion} · updated {formatDate(item.updatedAt)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Panel>

                <div className="space-y-5">
                  <Panel>
                    <SectionTitle eyebrow="New theory" title="Create a testable hypothesis" />
                    <form
                      className="space-y-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void perform("Hypothesis creation", async () => {
                          await requestJson("/api/tectum/hypotheses", {
                            method: "POST",
                            body: JSON.stringify({
                              title: hypothesisDraft.title,
                              proposition: hypothesisDraft.proposition,
                              system: hypothesisDraft.system,
                              kind: hypothesisDraft.kind,
                              assumptions: hypothesisDraft.assumptions.split("\n").map((line) => line.trim()).filter(Boolean),
                              propertyId: hypothesisDraft.propertyId || undefined,
                            }),
                          });
                          setHypothesisDraft({ ...hypothesisDraft, title: "", proposition: "", assumptions: "" });
                        });
                      }}
                    >
                      <label>
                        <FieldLabel>Title</FieldLabel>
                        <input className={inputClass} value={hypothesisDraft.title} onChange={(event) => setHypothesisDraft((current) => ({ ...current, title: event.target.value }))} required />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label>
                          <FieldLabel>System</FieldLabel>
                          <select className={selectClass} value={hypothesisDraft.system} onChange={(event) => setHypothesisDraft((current) => ({ ...current, system: event.target.value as TectumSystem }))}>
                            {TECTUM_SYSTEMS.map((system) => <option key={system} value={system}>{SYSTEM_LABELS[system]}</option>)}
                          </select>
                        </label>
                        <label>
                          <FieldLabel>Kind</FieldLabel>
                          <select className={selectClass} value={hypothesisDraft.kind} onChange={(event) => setHypothesisDraft((current) => ({ ...current, kind: event.target.value as Hypothesis["kind"] }))}>
                            <option value="HYPOTHESIS">Hypothesis</option>
                            <option value="THEORY">Theory</option>
                            <option value="ESTIMATE">Estimate</option>
                            <option value="PREDICTION">Prediction</option>
                          </select>
                        </label>
                      </div>
                      <label>
                        <FieldLabel>Proposition</FieldLabel>
                        <textarea className={textareaClass} value={hypothesisDraft.proposition} onChange={(event) => setHypothesisDraft((current) => ({ ...current, proposition: event.target.value }))} required />
                      </label>
                      <label>
                        <FieldLabel>Assumptions · one per line</FieldLabel>
                        <textarea className={textareaClass} value={hypothesisDraft.assumptions} onChange={(event) => setHypothesisDraft((current) => ({ ...current, assumptions: event.target.value }))} />
                      </label>
                      <label>
                        <FieldLabel>Property ID · optional</FieldLabel>
                        <select className={selectClass} value={hypothesisDraft.propertyId} onChange={(event) => setHypothesisDraft((current) => ({ ...current, propertyId: event.target.value }))}>
                          <option value="">Not linked to a property</option>
                          {properties.map((property) => <option key={property.id} value={property.id}>{property.canonicalAddress}</option>)}
                        </select>
                      </label>
                      <button type="submit" className={primaryButton} disabled={busy !== null}>Create hypothesis</button>
                    </form>
                  </Panel>

                  <Panel>
                    <SectionTitle eyebrow="Versioned reasoning" title="Revise hypothesis" detail="A revision creates the next version and retains all earlier versions." />
                    {revisionDraft.hypothesisId ? (
                      <form
                        className="space-y-3"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void perform("Hypothesis revision", async () => {
                            await requestJson("/api/tectum/hypotheses", {
                              method: "PATCH",
                              body: JSON.stringify({
                                hypothesisId: revisionDraft.hypothesisId,
                                proposition: revisionDraft.proposition,
                                changeReason: revisionDraft.changeReason,
                                status: revisionDraft.status,
                              }),
                            });
                            setRevisionDraft({ hypothesisId: "", proposition: "", changeReason: "", status: "OPEN" });
                          });
                        }}
                      >
                        <label>
                          <FieldLabel>Revised proposition</FieldLabel>
                          <textarea className={textareaClass} value={revisionDraft.proposition} onChange={(event) => setRevisionDraft((current) => ({ ...current, proposition: event.target.value }))} required />
                        </label>
                        <label>
                          <FieldLabel>Change reason</FieldLabel>
                          <textarea className={textareaClass} value={revisionDraft.changeReason} onChange={(event) => setRevisionDraft((current) => ({ ...current, changeReason: event.target.value }))} placeholder="What evidence or reasoning changed your view?" required />
                        </label>
                        <label>
                          <FieldLabel>Status</FieldLabel>
                          <select className={selectClass} value={revisionDraft.status} onChange={(event) => setRevisionDraft((current) => ({ ...current, status: event.target.value as Hypothesis["status"] }))}>
                            <option value="OPEN">Open</option>
                            <option value="ACCEPTED_FOR_TEST">Accepted for test</option>
                            <option value="SUPERSEDED">Superseded</option>
                            <option value="REJECTED">Rejected</option>
                          </select>
                        </label>
                        <div className="flex gap-2">
                          <button type="submit" className={primaryButton} disabled={busy !== null}>Save version</button>
                          <button type="button" className={softButton} onClick={() => setRevisionDraft({ hypothesisId: "", proposition: "", changeReason: "", status: "OPEN" })}>Cancel</button>
                        </div>
                      </form>
                    ) : (
                      <EmptyState text="Select Revise on a hypothesis to create a new version with a recorded reason." />
                    )}
                  </Panel>
                </div>
              </div>
            ) : null}

            {tab === "coverage" ? (
              <div className="space-y-5">
                <Panel>
                  <SectionTitle eyebrow="Knowledge coverage" title="Jurisdictions and provider reach" detail="Counts are observed from stored data. Unconfigured or unuploaded sources are shown honestly." />
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard label="Catalogue providers" value={coverage?.totals.providers ?? 0} detail={`${coverage?.totals.nzProviders ?? 0} NZ · ${coverage?.totals.auProviders ?? 0} AU`} />
                    <StatCard label="Providers with material" value={coverage?.totals.providersWithSources ?? 0} detail="At least one stored source" />
                    <StatCard label="Sources and claims" value={coverage?.totals.sources ?? 0} detail={`${formatNumber(coverage?.totals.claims ?? 0)} stored claims`} />
                    <StatCard label="Open contradictions" value={coverage?.totals.openContradictions ?? 0} detail={`${coverage?.totals.staleClaims ?? 0} stale claims`} />
                  </div>
                  {coverage?.coverageGaps.length ? (
                    <div className="mt-4 grid gap-2 md:grid-cols-2">
                      {coverage.coverageGaps.map((gap) => (
                        <div key={gap.id} className="rounded-[16px] border border-amber-500/20 bg-amber-50/55 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[13px] font-semibold text-amber-900">{gap.label}</p>
                            <Badge tone="amber">{gap.count}</Badge>
                          </div>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-amber-800">{gap.detail}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Panel>

                <Panel>
                  <SectionTitle eyebrow="Provider catalogue" title="New Zealand and Australia" detail="Provider access status reflects whether credentials are already configured in the environment. No keys are displayed here." />
                  <div className="overflow-x-auto rounded-[18px] border border-slate-900/[0.06]">
                    <table className="w-full min-w-[860px] border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="bg-slate-50/90 font-mono text-[9px] uppercase tracking-[0.1em] text-slate-400">
                          <th className="px-3.5 py-3">Provider</th>
                          <th className="px-3.5 py-3">Jurisdiction</th>
                          <th className="px-3.5 py-3">Coverage</th>
                          <th className="px-3.5 py-3">Live collection</th>
                          <th className="px-3.5 py-3">Sources</th>
                          <th className="px-3.5 py-3">Claims</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(coverage?.providers ?? []).map((provider) => (
                          <tr key={provider.providerId} className="border-t border-slate-900/[0.05] bg-white/65">
                            <td className="px-3.5 py-3">
                              <p className="font-medium text-slate-800">{provider.name}</p>
                              <p className="mt-0.5 text-[10.5px] text-slate-400">{provider.categories.join(" · ")}</p>
                            </td>
                            <td className="px-3.5 py-3 text-slate-600">{provider.jurisdictions.join(" · ")}</td>
                            <td className="max-w-[260px] px-3.5 py-3 text-slate-500">{provider.coverage}</td>
                            <td className="px-3.5 py-3">
                              <Badge tone={provider.credentialsConfigured ? "emerald" : "amber"}>
                                {provider.liveCollection === "USER_UPLOAD_ONLY" ? "User upload only" : provider.credentialsConfigured ? "Automation ready" : "Not connected"}
                              </Badge>
                              {provider.missingEnv.length > 0 ? (
                                <p className="mt-1 font-mono text-[9px] text-slate-400">{provider.missingEnv.join(" · ")}</p>
                              ) : null}
                            </td>
                            <td className="px-3.5 py-3 text-slate-700">{provider.sourceCount}</td>
                            <td className="px-3.5 py-3 text-slate-700">
                              {provider.claimCount}
                              {provider.blockedJobCount > 0 ? <span className="ml-2 text-amber-700">{provider.blockedJobCount} blocked</span> : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              </div>
            ) : null}

            {tab === "operations" ? (
              <div className="space-y-5">
                <div className="grid gap-5 lg:grid-cols-2">
                  <Panel>
                    <SectionTitle eyebrow="Data ingestion" title="Upload a property CSV" detail="Rows are hashed, deduplicated and converted into source observations and evidence. Original values are retained." />
                    <form
                      className="space-y-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void perform("CSV ingestion job", async () => {
                          await requestJson("/api/tectum/jobs", {
                            method: "POST",
                            body: JSON.stringify({
                              type: "csv",
                              csvText,
                              filename: csvName || "upload.csv",
                              providerId: csvProvider || undefined,
                              jurisdiction: csvJurisdiction,
                            }),
                          });
                          setCsvText("");
                          setCsvName("");
                        });
                      }}
                    >
                      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[16px] border border-dashed border-slate-900/15 bg-slate-50/65 px-4 py-4 transition hover:border-emerald-500/40">
                        <span className="flex items-center gap-2 text-[12.5px] text-slate-600">
                          <Upload size={15} />
                          {csvName || "Choose a CSV file"}
                        </span>
                        <span className={softButton}>Browse</span>
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          className="hidden"
                          onChange={async (event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            setCsvName(file.name);
                            setCsvText(await file.text());
                          }}
                        />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label>
                          <FieldLabel>Provider</FieldLabel>
                          <select className={selectClass} value={csvProvider} onChange={(event) => setCsvProvider(event.target.value)}>
                            <option value="">Unspecified provider</option>
                            {(coverage?.providers ?? []).map((provider) => (
                              <option key={provider.providerId} value={provider.providerId}>{provider.name}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <FieldLabel>Jurisdiction</FieldLabel>
                          <select className={selectClass} value={csvJurisdiction} onChange={(event) => setCsvJurisdiction(event.target.value as "NZ" | "AU")}>
                            <option value="NZ">New Zealand</option>
                            <option value="AU">Australia</option>
                          </select>
                        </label>
                      </div>
                      <label>
                        <FieldLabel>Or paste CSV text</FieldLabel>
                        <textarea
                          className={textareaClass}
                          value={csvText}
                          onChange={(event) => setCsvText(event.target.value)}
                          placeholder="address,suburb,city,property_type,capital_value,valuation_date"
                        />
                      </label>
                      <button type="submit" className={primaryButton} disabled={busy !== null || !csvText.trim()}>
                        <Database size={13} />
                        Queue ingestion job
                      </button>
                    </form>
                  </Panel>

                  <div className="space-y-5">
                    <Panel>
                      <SectionTitle eyebrow="Approved sources" title="Queue research" detail="The research provider is queried only through the approved-source catalogue and policy checks." />
                      <form
                        className="space-y-3"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void perform("Research job", async () => {
                            await requestJson("/api/tectum/jobs", {
                              method: "POST",
                              body: JSON.stringify({
                                type: "research",
                                query: researchDraft.query,
                                system: researchDraft.system,
                                jurisdiction: researchDraft.jurisdiction,
                              }),
                            });
                            setResearchDraft((current) => ({ ...current, query: "" }));
                          });
                        }}
                      >
                        <label>
                          <FieldLabel>Research question</FieldLabel>
                          <textarea className={textareaClass} value={researchDraft.query} onChange={(event) => setResearchDraft((current) => ({ ...current, query: event.target.value }))} required />
                        </label>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label>
                            <FieldLabel>System</FieldLabel>
                            <select className={selectClass} value={researchDraft.system} onChange={(event) => setResearchDraft((current) => ({ ...current, system: event.target.value as TectumSystem }))}>
                              {TECTUM_SYSTEMS.map((system) => <option key={system} value={system}>{SYSTEM_LABELS[system]}</option>)}
                            </select>
                          </label>
                          <label>
                            <FieldLabel>Jurisdiction</FieldLabel>
                            <select className={selectClass} value={researchDraft.jurisdiction} onChange={(event) => setResearchDraft((current) => ({ ...current, jurisdiction: event.target.value as "NZ" | "AU" }))}>
                              <option value="NZ">New Zealand</option>
                              <option value="AU">Australia</option>
                            </select>
                          </label>
                        </div>
                        <button type="submit" className={primaryButton} disabled={busy !== null}>
                          <Play size={13} />
                          Queue research
                        </button>
                      </form>
                    </Panel>

                    <Panel>
                      <SectionTitle eyebrow="Evaluation loop" title="Research feedback and benchmarks" />
                      <form
                        className="space-y-3"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void perform("Research feedback", async () => {
                            await requestJson("/api/tectum/feedback", {
                              method: "POST",
                              body: JSON.stringify({
                                system: feedbackDraft.system,
                                query: feedbackDraft.query,
                                outcome: feedbackDraft.outcome,
                                notes: feedbackDraft.notes,
                                targetType: "general",
                              }),
                            });
                            setFeedbackDraft((current) => ({ ...current, query: "", notes: "" }));
                          });
                        }}
                      >
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label>
                            <FieldLabel>System</FieldLabel>
                            <select className={selectClass} value={feedbackDraft.system} onChange={(event) => setFeedbackDraft((current) => ({ ...current, system: event.target.value as TectumSystem }))}>
                              {TECTUM_SYSTEMS.map((system) => <option key={system} value={system}>{SYSTEM_LABELS[system]}</option>)}
                            </select>
                          </label>
                          <label>
                            <FieldLabel>Outcome</FieldLabel>
                            <select className={selectClass} value={feedbackDraft.outcome} onChange={(event) => setFeedbackDraft((current) => ({ ...current, outcome: event.target.value as ResearchFeedback["outcome"] }))}>
                              <option value="CONFIRMED">Confirmed</option>
                              <option value="REFUTED">Refuted</option>
                              <option value="MISSING_EVIDENCE">Missing evidence</option>
                              <option value="CORRECTION_ACCEPTED">Correction accepted</option>
                            </select>
                          </label>
                        </div>
                        <label>
                          <FieldLabel>Query or research task</FieldLabel>
                          <input className={inputClass} value={feedbackDraft.query} onChange={(event) => setFeedbackDraft((current) => ({ ...current, query: event.target.value }))} required />
                        </label>
                        <label>
                          <FieldLabel>What was learned</FieldLabel>
                          <textarea className={textareaClass} value={feedbackDraft.notes} onChange={(event) => setFeedbackDraft((current) => ({ ...current, notes: event.target.value }))} required />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button type="submit" className={primaryButton} disabled={busy !== null}>Record feedback</button>
                          <button
                            type="button"
                            className={softButton}
                            disabled={busy !== null}
                            onClick={() => void perform("Benchmark run", async () => {
                              await requestJson("/api/tectum/benchmarks", { method: "POST" });
                            })}
                          >
                            <BookOpenCheck size={13} />
                            Run benchmark
                          </button>
                        </div>
                      </form>
                    </Panel>
                  </div>
                </div>

                <Panel>
                  <SectionTitle eyebrow="Background processing" title="Jobs" detail="Jobs checkpoint progress, respect retry limits and report blocked credentials instead of pretending to succeed." />
                  {jobs.length === 0 ? <EmptyState text="No ingestion or research jobs have been queued." /> : (
                    <div className="space-y-2.5">
                      {jobs.map((job) => (
                        <div key={job.id} className="rounded-[18px] border border-slate-900/[0.06] bg-white/72 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone={job.status === "COMPLETED" ? "emerald" : job.status === "BLOCKED" || job.status === "FAILED" ? "rose" : job.status === "RUNNING" ? "sky" : "amber"}>
                                {job.status}
                              </Badge>
                              <Badge>{job.type.replace(/_/g, " ")}</Badge>
                            </div>
                            <span className="text-[10.5px] text-slate-400">{formatDate(job.createdAt)}</span>
                          </div>
                          <p className="mt-2 text-[13px] font-medium text-slate-800">{job.title}</p>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                            <span>Attempt {job.attempts}/{job.maxAttempts}</span>
                            <span>Progress {job.progress === null ? "not started" : `${job.progress}%`}</span>
                            <span>Claims stored {job.coverage.claimsStored}</span>
                            <span>Rejected rows {job.coverage.rowsRejected}</span>
                          </div>
                          {job.blockedReason ? (
                            <div className="mt-2 rounded-[13px] border border-rose-500/15 bg-rose-50/60 p-2.5 text-[12px] text-rose-700">
                              {job.blockedReason}
                              {job.requiredEnv?.length ? <span className="ml-1 font-mono text-[10px]">Required: {job.requiredEnv.join(", ")}</span> : null}
                            </div>
                          ) : null}
                          {job.errors.length > 0 ? (
                            <p className="mt-2 text-[11px] text-amber-700">
                              {job.errors.length} error{job.errors.length === 1 ? "" : "s"} recorded · latest: {job.errors[job.errors.length - 1].message}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>

                <div className="grid gap-5 lg:grid-cols-2">
                  <Panel>
                    <SectionTitle eyebrow="Learning ledger" title="Recent feedback" />
                    {feedback.length === 0 ? <EmptyState text="No research feedback recorded yet." /> : (
                      <div className="space-y-2">
                        {feedback.slice(0, 8).map((item) => (
                          <div key={item.id} className="rounded-[15px] border border-slate-900/[0.06] bg-white/70 p-3 text-[12px]">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge>{item.outcome.replace(/_/g, " ")}</Badge>
                              <Badge>{item.system}</Badge>
                            </div>
                            <p className="mt-1.5 text-slate-700">{item.query}</p>
                            <p className="mt-1 text-[11.5px] text-slate-500">{item.notes}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                  <Panel>
                    <SectionTitle eyebrow="Verification history" title="Benchmarks" />
                    {benchmarks.length === 0 ? <EmptyState text="No benchmarks recorded. Run one to evaluate evidence quality, contradiction handling and prediction accuracy." /> : (
                      <div className="space-y-2">
                        {benchmarks.slice(0, 6).map((item) => (
                          <div key={item.id} className="rounded-[15px] border border-slate-900/[0.06] bg-white/70 p-3 text-[12px]">
                            <div className="flex items-center justify-between gap-2">
                              <Badge tone="emerald">Quality {item.evidenceQualityIndex}%</Badge>
                              <span className="text-[10.5px] text-slate-400">{formatDate(item.createdAt)}</span>
                            </div>
                            <p className="mt-1.5 text-slate-600">
                              {item.correctionsApplied} corrections · {item.resolvedContradictions} contradictions resolved · prediction accuracy {item.predictionAccuracy === null ? "unscored" : `${item.predictionAccuracy}%`}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>

                <Panel>
                  <div className="flex items-start gap-3">
                    <ShieldCheck size={17} className="mt-0.5 shrink-0 text-emerald-700" />
                    <p className="text-[12px] leading-relaxed text-slate-500">
                      TECTUM stores raw observations, classified evidence, assumptions and unknowns separately. It does not upgrade an item merely because a source is official, does not treat AI-generated text as primary evidence and does not claim a gap is answered. Live research and model-backed synthesis require configured provider credentials.
                    </p>
                  </div>
                </Panel>
              </div>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
