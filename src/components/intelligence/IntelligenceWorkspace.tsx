"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  CircleDashed,
  FileSearch,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { CortexClientError } from "@/lib/cortex/client";
import { runInvestigation } from "@/lib/cortex/investigation-client";
import { processDocumentFile } from "@/lib/accountant/documents";
import type {
  InvestigationDocument,
  InvestigationReport,
  IntelligenceSystemSlug,
  PropertyFacts,
} from "@/lib/cortex/systems/types";
import { SYSTEMS } from "@/lib/systems";
import type { RoomComponentProps } from "@/rooms/types";

const SYSTEM_LABELS: Record<string, string> = Object.fromEntries(
  SYSTEMS.map((system) => [system.id, system.name]),
);

const FACT_FIELDS: Array<{
  key: keyof PropertyFacts;
  label: string;
  placeholder: string;
}> = [
  { key: "askingPrice", label: "Asking price", placeholder: "1,250,000" },
  { key: "weeklyRent", label: "Weekly rent", placeholder: "850" },
  { key: "annualOperatingExpenses", label: "Annual opex", placeholder: "18,000" },
  { key: "interestRatePct", label: "Interest rate %", placeholder: "6.5" },
  { key: "floorAreaSqm", label: "Floor area m²", placeholder: "180" },
  { key: "grossDevelopmentValue", label: "GDV", placeholder: "2,400,000" },
  { key: "buildCostPerSqm", label: "Build cost / m²", placeholder: "2,800" },
  { key: "developmentMonths", label: "Development months", placeholder: "18" },
];

const EVIDENCE_TONES: Record<string, string> = {
  VERIFIED: "border-emerald-500/25 bg-emerald-50 text-emerald-700",
  CORROBORATED: "border-sky-500/25 bg-sky-50 text-sky-700",
  INDICATIVE: "border-amber-500/25 bg-amber-50 text-amber-700",
  ASSUMED: "border-slate-300 bg-slate-50 text-slate-600",
  UNKNOWN: "border-rose-500/25 bg-rose-50 text-rose-700",
};

function parseFacts(values: Record<string, string>): PropertyFacts {
  const facts: Record<string, number> = {};
  for (const field of FACT_FIELDS) {
    const raw = (values[field.key] ?? "").replace(/[,\s]/g, "");
    if (!raw) continue;
    const value = Number(raw);
    if (Number.isFinite(value)) facts[field.key] = value;
  }
  return facts as PropertyFacts;
}

function toInvestigationDocument(
  processed: Awaited<ReturnType<typeof processDocumentFile>>,
): InvestigationDocument {
  const cell = (value: string | number | boolean | null) =>
    value === null ? "" : String(value).slice(0, 240);
  return {
    id: processed.id,
    name: processed.name,
    kind: processed.kind,
    mimeType: processed.mimeType,
    size: processed.size,
    extractedText: processed.extractedText,
    sheets: processed.sheets.slice(0, 4).map((sheet) => {
      const body = sheet.rows.slice(0, 39).map((row) =>
        sheet.headers.length
          ? sheet.headers.map((header) => cell(row[header] ?? null))
          : Object.values(row).map((value) => cell(value)),
      );
      const headerRow = sheet.headers.length
        ? [sheet.headers.slice(0, 24).map((header) => header.slice(0, 240))]
        : [];
      return { name: sheet.name, rows: [...headerRow, ...body] };
    }),
    signals: processed.signals.slice(0, 12),
    warnings: processed.warnings.slice(0, 12),
    truncated: processed.truncated,
    fingerprint: processed.fingerprint,
    originalAvailable: processed.originalAvailable,
  };
}

export function IntelligenceWorkspace({ room }: RoomComponentProps) {
  const [question, setQuestion] = useState("");
  const [factValues, setFactValues] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<IntelligenceSystemSlug[]>(
    SYSTEMS.map((system) => system.id),
  );
  const [documents, setDocuments] = useState<InvestigationDocument[]>([]);
  const [documentNote, setDocumentNote] = useState<string | null>(null);
  const [documentPending, setDocumentPending] = useState(false);
  const [report, setReport] = useState<InvestigationReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);
  const [pending, setPending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const prefill = new URLSearchParams(window.location.search).get("question");
    if (prefill && prefill.trim()) setQuestion(prefill.trim().slice(0, 3000));
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function attachDocuments(files: FileList | null) {
    if (!files || !files.length) return;
    setDocumentPending(true);
    setDocumentNote(null);
    try {
      const remaining = Math.max(0, 8 - documents.length);
      const selected = Array.from(files).slice(0, remaining);
      if (!selected.length) {
        setDocumentNote("The maximum of 8 supporting documents is already attached.");
        return;
      }
      const processed = await Promise.all(
        selected.map((file) => processDocumentFile(file, "cortex-workspace")),
      );
      const next = processed.map(toInvestigationDocument);
      setDocuments((current) => [...current, ...next].slice(0, 8));
      const unreadable = next.filter(
        (doc) => !doc.extractedText.trim() && !doc.sheets.some((sheet) => sheet.rows.length),
      ).length;
      const skipped = files.length - selected.length;
      setDocumentNote(
        `Attached ${next.length} document${next.length === 1 ? "" : "s"} for shared evidence. ` +
          (unreadable ? `${unreadable} could not be read and will be recorded as unknown. ` : "") +
          (skipped > 0 ? `${skipped} skipped (8 document limit).` : ""),
      );
    } catch {
      setDocumentNote("The selected documents could not be read. No document evidence was added.");
    } finally {
      setDocumentPending(false);
    }
  }

  const removeDocument = useCallback((id: string) => {
    setDocuments((current) => current.filter((doc) => doc.id !== id));
  }, []);

  const toggleSystem = useCallback((id: IntelligenceSystemSlug) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) {
      setError("Enter an investigation objective first.");
      return;
    }
    if (!selected.length) {
      setError("Select at least one intelligence system.");
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPending(true);
    setError(null);
    setSignInRequired(false);
    try {
      const result = await runInvestigation(
        {
          question: trimmed,
          jurisdiction: "NZ",
          currency: "NZD",
          facts: parseFacts(factValues),
          selectedSystems: selected,
          documents,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setReport(result);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      if (caught instanceof CortexClientError) {
        setError(caught.message);
        setSignInRequired(caught.signInRequired);
      } else {
        setError("CORTEX could not complete this investigation. No conclusions were generated.");
      }
      setReport(null);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const Icon = room.icon;

  return (
    <section
      data-testid="intelligence-workspace"
      data-room-id={room.id}
      className="relative overflow-hidden rounded-[28px] border border-white/85 bg-white/70 shadow-[0_30px_80px_-55px_rgba(15,23,42,0.55)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/65 px-5 py-4 sm:px-7">
        <span className="flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.22em] text-champagne-700">
          <span className="h-1 w-1 rotate-45 bg-champagne-500" />
          Intelligence workspace · System {room.numeral}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-50/80 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.18em] text-emerald-700">
          <Sparkles size={11} />
          Seven-system engine active
        </span>
      </div>

      <form onSubmit={submit} className="grid gap-5 px-5 py-5 sm:px-7 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br from-white to-slate-100 text-slate-600 shadow-[0_14px_30px_-22px_rgba(15,23,42,0.5)]">
              <Icon size={22} strokeWidth={1.6} />
            </div>
            <div>
              <p className="font-mono text-[8.5px] uppercase tracking-[0.22em] text-slate-400">
                Investigation objective
              </p>
              <h2 className="mt-1 text-[22px] font-medium tracking-[-0.02em] text-slate-800 sm:text-[26px]">
                {room.name}
              </h2>
              <p className="mt-2 max-w-[560px] text-[12.5px] leading-[1.7] text-slate-500">
                {room.purpose}
              </p>
            </div>
          </div>

          <label htmlFor="investigation-question" className="mt-5 block font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
            What should be investigated?
          </label>
          <textarea
            id="investigation-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={3000}
            rows={3}
            placeholder="e.g. Is 14 Harbour View Road financially viable as a rental investment?"
            className="mt-2 w-full resize-y rounded-2xl border border-slate-200/90 bg-white/85 px-4 py-3 text-[13px] leading-relaxed text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500/45 focus:ring-4 focus:ring-emerald-500/10"
          />

          <p className="mt-4 font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
            Specialist systems
          </p>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2" aria-label="Select intelligence systems">
            {SYSTEMS.map((system) => {
              const active = selected.includes(system.id);
              return (
                <button
                  key={system.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSystem(system.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[11.5px] transition",
                    active
                      ? "border-emerald-500/25 bg-emerald-50/70 text-slate-800"
                      : "border-slate-200/80 bg-white/55 text-slate-400 hover:text-slate-600",
                  )}
                >
                  {active ? (
                    <CheckCircle2 size={13} className="shrink-0 text-emerald-600" />
                  ) : (
                    <CircleDashed size={13} className="shrink-0" />
                  )}
                  <span className="truncate">{system.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/75 bg-white/55 p-4">
          <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
            Property facts · optional but improves results
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {FACT_FIELDS.map((field) => (
              <label key={field.key} className="block">
                <span className="block text-[10.5px] text-slate-500">{field.label}</span>
                <input
                  inputMode="decimal"
                  value={factValues[field.key] ?? ""}
                  onChange={(event) =>
                    setFactValues((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                  placeholder={field.placeholder}
                  className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-2.5 py-2 font-mono text-[11.5px] text-slate-800 outline-none transition placeholder:text-slate-300 focus:border-emerald-500/45 focus:ring-2 focus:ring-emerald-500/10"
                />
              </label>
            ))}
          </div>
          <div className="mt-3.5 border-t border-slate-200/70 pt-3">
            <label
              htmlFor="investigation-documents"
              className="block font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400"
            >
              Supporting documents · optional
            </label>
            <input
              id="investigation-documents"
              data-testid="attach-documents"
              type="file"
              multiple
              disabled={documentPending || documents.length >= 8}
              accept=".pdf,.xlsx,.xls,.csv,.docx,.txt,.md,.json"
              onChange={(event) => {
                void attachDocuments(event.target.files);
                event.target.value = "";
              }}
              className="mt-2 block w-full cursor-pointer rounded-xl border border-slate-200/90 bg-white/90 px-2.5 py-2 text-[10.5px] text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-900 file:px-2.5 file:py-1.5 file:text-[10px] file:text-white disabled:cursor-not-allowed disabled:opacity-60"
            />
            {documentPending ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-slate-500">
                <Loader2 size={11} className="animate-spin" /> Reading documents in your browser…
              </p>
            ) : null}
            {documents.length ? (
              <ul className="mt-2 space-y-1" aria-label="Attached supporting documents">
                {documents.map((document) => (
                  <li
                    key={document.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white/80 px-2.5 py-1.5 text-[10.5px] text-slate-600"
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-emerald-700">
                        {document.kind}
                      </span>{" "}
                      {document.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeDocument(document.id)}
                      className="shrink-0 text-slate-400 underline underline-offset-2 hover:text-slate-700"
                      aria-label={`Remove ${document.name}`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {documentNote ? (
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500" role="status">
                {documentNote}
              </p>
            ) : null}
          </div>
          <p className="mt-3 text-[10.5px] leading-relaxed text-slate-400">
            Jurisdiction NZ · Currency NZD. Missing facts are recorded as unknowns; nothing is invented.
            Uploaded documents are recorded as unverified ASSUMED evidence.
          </p>
          <button
            type="submit"
            disabled={pending}
            data-testid="run-investigation"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-[12px] font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Play size={13} />}
            {pending ? "Running seven-system investigation…" : "Run investigation"}
          </button>
        </div>
      </form>

      {error ? (
        <div
          role="alert"
          className="mx-5 mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200/80 bg-rose-50/85 px-4 py-3 text-[12.5px] text-rose-900 sm:mx-7"
        >
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-rose-500" />
          <div>
            <p>{error}</p>
            {signInRequired ? (
              <a href="/login" className="mt-1 inline-block font-medium underline underline-offset-4">
                Sign in to CORTEX
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      {report ? <ReportView report={report} /> : null}
    </section>
  );
}

function ReportView({ report }: { report: InvestigationReport }) {
  return (
    <div data-testid="investigation-report" className="border-t border-slate-200/65 px-5 py-5 sm:px-7">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-full border px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.18em]",
            report.status === "completed"
              ? "border-emerald-500/25 bg-emerald-50 text-emerald-700"
              : report.status === "partial"
                ? "border-amber-500/25 bg-amber-50 text-amber-700"
                : "border-rose-500/25 bg-rose-50 text-rose-700",
          )}
        >
          {report.status}
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400">
          {report.findings.length} systems · {report.calculations.length} calculations · {report.evidence.length} evidence records
        </span>
      </div>

      <p className="mt-3 text-[12px] leading-relaxed text-slate-500">{report.disclaimer}</p>

      <div data-testid="investigation-tasks" className="mt-4 flex flex-wrap gap-1.5">
        {report.tasks.map((task) => (
          <span
            key={task.id}
            data-testid={`task-${task.system}`}
            data-task-status={task.status}
            className={cn(
              "rounded-full border px-2 py-0.5 font-mono text-[7px] uppercase tracking-[0.14em]",
              task.status === "completed"
                ? "border-emerald-500/25 bg-emerald-50 text-emerald-700"
                : task.status === "failed"
                  ? "border-rose-500/25 bg-rose-50 text-rose-700"
                  : "border-slate-300/70 bg-white/70 text-slate-500",
            )}
          >
            {SYSTEM_LABELS[task.system] ?? task.system}: {task.status}
          </span>
        ))}
      </div>

      {report.unavailableServices.length ? (
        <div className="mt-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-[11.5px] leading-relaxed text-amber-900">
          <p className="font-medium">Optional services not connected</p>
          {report.unavailableServices.map((service) => (
            <p key={service.service} className="mt-1">
              {service.service}: {service.reason} ({service.requiredEnv.join(", ")})
            </p>
          ))}
        </div>
      ) : null}

      {report.tectum ? (
        <div data-testid="tectum-report" className="mt-5 rounded-2xl border border-emerald-500/20 bg-white/70 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-emerald-700">
              TECTUM live research
            </p>
            <span className="rounded-full border border-emerald-500/25 bg-emerald-50 px-2 py-0.5 font-mono text-[7px] uppercase tracking-[0.14em] text-emerald-700">
              {report.tectum.evidenceLevel} · confidence {report.tectum.confidence}
            </span>
            <span className="font-mono text-[7px] uppercase tracking-[0.14em] text-slate-400">
              {report.tectum.findings.length} sources · {report.tectum.conflicts.length} conflicts · {report.tectum.generatedAt}
            </span>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-700">{report.tectum.summary}</p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{report.tectum.confidenceExplanation}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {report.tectum.progress.map((step) => (
              <span
                key={step.stage}
                title={step.detail}
                className="rounded-full border border-slate-200 bg-white/80 px-2 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-500"
              >
                {step.label}: {step.status}
              </span>
            ))}
          </div>
          {report.tectum.findings.length ? (
            <div className="mt-3 grid gap-2 lg:grid-cols-2">
              {report.tectum.findings.map((finding) => (
                <div key={finding.url} className="rounded-xl border border-slate-200/75 bg-white/70 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <a href={finding.url} target="_blank" rel="noreferrer" className="text-[11px] font-medium text-slate-800 underline-offset-2 hover:underline">
                      {finding.sourceName} · {finding.title}
                    </a>
                    <span className="shrink-0 font-mono text-[7px] uppercase tracking-[0.12em] text-emerald-700">
                      {finding.evidenceLevel} · {finding.freshness.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{finding.snippet}</p>
                  <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-400">
                    {finding.authority} · credibility {finding.credibility.score}/100 · {finding.fetched ? "retrieved" : "snippet only"} · {finding.publishedAt ?? "date unknown"} · retrieved {finding.retrievedAt}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          {report.tectum.conflicts.length ? (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2">
              <p className="font-mono text-[7px] uppercase tracking-[0.16em] text-amber-800">Conflicting evidence warnings</p>
              {report.tectum.conflicts.map((conflict) => (
                <p key={conflict.topic} className="mt-1 text-[10.5px] leading-relaxed text-amber-900">
                  <strong>{conflict.severity} · {conflict.topic}:</strong> {conflict.values.join(" vs ")} — {conflict.note}
                </p>
              ))}
            </div>
          ) : null}
          {report.tectum.missingInformation.length ? (
            <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
              TECTUM missing information: {report.tectum.missingInformation.join(" ")}
            </p>
          ) : null}
          {report.tectum.followUps.length ? (
            <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
              Follow-up investigations: {report.tectum.followUps.join(" ")}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {report.findings.map((finding) => (
          <article
            key={finding.system}
            data-testid={`finding-${finding.system}`}
            className="rounded-2xl border border-slate-200/75 bg-white/65 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-medium tracking-[-0.01em] text-slate-800">
                {finding.agentName}
              </h3>
              <span className="font-mono text-[7.5px] uppercase tracking-[0.18em] text-slate-400">
                {finding.status} · {finding.confidence}
              </span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-slate-600">{finding.summary}</p>

            {finding.providerNarrative ? (
              <p className="mt-2 rounded-xl border border-emerald-500/15 bg-emerald-50/50 px-3 py-2 text-[11.5px] leading-relaxed text-slate-700">
                <span className="font-mono text-[7px] uppercase tracking-[0.16em] text-emerald-700">
                  Live specialist reasoning
                </span>
                <br />
                {finding.providerNarrative}
              </p>
            ) : null}

            {finding.insights.length ? (
              <ul className="mt-3 space-y-1.5">
                {finding.insights.slice(0, 6).map((item, index) => (
                  <li key={index} className="flex gap-2 text-[11.5px] leading-relaxed text-slate-600">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}

            {finding.calculations.length ? (
              <div className="mt-3 rounded-xl border border-slate-200/75 bg-slate-50/75 p-3">
                <p className="flex items-center gap-1.5 font-mono text-[7.5px] uppercase tracking-[0.18em] text-slate-400">
                  <Calculator size={10} /> Calculations
                </p>
                {finding.calculations.map((calc) => (
                  <div key={calc.id} className="mt-2 text-[11px] leading-relaxed text-slate-600">
                    <p className="font-medium text-slate-700">{calc.title}</p>
                    <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[10px] text-slate-500">
                      {JSON.stringify(calc.outputs, null, 0)}
                    </pre>
                  </div>
                ))}
              </div>
            ) : null}

            {finding.risks.length ? (
              <div className="mt-3 space-y-2">
                {finding.risks.slice(0, 4).map((risk, index) => (
                  <div key={index} className="flex gap-2 text-[11px] leading-relaxed text-slate-600">
                    <ShieldAlert size={12} className="mt-0.5 shrink-0 text-amber-600" />
                    <span>
                      <strong className="font-medium text-slate-700">{risk.title}:</strong>{" "}
                      {risk.explanation}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {finding.unknowns.length ? (
              <div className="mt-3 text-[11px] leading-relaxed text-slate-500">
                <span className="font-mono text-[7.5px] uppercase tracking-[0.18em] text-slate-400">
                  Unknowns
                </span>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {finding.unknowns.slice(0, 5).map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {finding.evidence.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {finding.evidence.slice(0, 8).map((item) => (
                  <span
                    key={item.id}
                    title={item.claim}
                    className={cn(
                      "rounded-full border px-2 py-0.5 font-mono text-[7px] uppercase tracking-[0.14em]",
                      EVIDENCE_TONES[item.level] ?? EVIDENCE_TONES.UNKNOWN,
                    )}
                  >
                    {item.level}
                  </span>
                ))}
              </div>
            ) : null}
          </article>
        ))}
      </div>

      {report.challenge ? (
        <div data-testid="challenge-report" className="mt-5 rounded-2xl border border-slate-200/75 bg-white/55 px-4 py-3">
          <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400">
            Challenge Intelligence · {report.challenge.items.length} adversarial test(s) · {report.challenge.unresolvedConflicts} unresolved
          </p>
          <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">
            {report.challenge.alternativeConclusion}
          </p>
          <ul className="mt-3 space-y-2">
            {report.challenge.items.map((item) => (
              <li key={item.id} className="text-[11px] leading-relaxed text-slate-600">
                <span className="font-mono text-[7.5px] uppercase tracking-[0.14em] text-amber-700">
                  {item.severity} · {item.originalSurvives} · {SYSTEM_LABELS[item.challengedSystem] ?? item.challengedSystem}
                </span>
                <p className="mt-0.5">{item.challenge}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {report.missingInformation.length ? (
        <div className="mt-5 rounded-2xl border border-slate-200/75 bg-white/55 px-4 py-3">
          <p className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400">
            <FileSearch size={11} /> Missing information recorded
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[11.5px] leading-relaxed text-slate-600">
            {report.missingInformation.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <details className="mt-4 rounded-2xl border border-slate-200/75 bg-white/55 px-4 py-3">
        <summary className="cursor-pointer font-mono text-[8px] uppercase tracking-[0.2em] text-slate-500">
          Full investigation report
        </summary>
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed text-slate-600">
          {report.report}
        </pre>
      </details>

      <p className="mt-4 font-mono text-[8px] uppercase tracking-[0.18em] text-slate-400">
        {report.id} · research provider: {report.researchProvider} · model provider:{" "}
        {report.liveModel?.connected ? `connected (${report.liveModel.model ?? "model"})` : report.engine.modelProvider ? "configured" : "not configured"} · system labels:{" "}
        {report.findings.map((finding) => SYSTEM_LABELS[finding.system] ?? finding.system).join(", ")}
      </p>
    </div>
  );
}
