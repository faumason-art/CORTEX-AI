"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, ArrowUpRight, BriefcaseBusiness, Building2, Check, CircleDollarSign,
  FileText, Factory, HardHat, Landmark, Loader2, PackageCheck, PlugZap, Plus, Send, ShieldCheck,
  Sparkles, Upload, X, Zap,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { divideDimensions } from "@/lib/enterprise/ui";
import { DIVISION_DEFINITIONS, divisionDefinition, kindDefinition } from "@/lib/enterprise/catalog";
import { enterpriseKnowledgeDomains } from "@/lib/tectum/enterprise";
import type { DivisionId, EnterpriseSnapshot } from "@/lib/enterprise/types";
import { OperatingHeader } from "@/navigation/OperatingHeader";

type Props = { division: DivisionId };

const LINKS: Array<{ id: DivisionId; label: string; href: string; icon: typeof Building2 }> = [
  { id: "command", label: "Enterprise Command", href: "/enterprise", icon: BriefcaseBusiness },
  { id: "property", label: "Property & Real Estate", href: "/enterprise/property", icon: Building2 },
  { id: "construction", label: "Construction & Infrastructure", href: "/enterprise/construction", icon: HardHat },
  { id: "finance_insurance", label: "Finance & Insurance", href: "/enterprise/finance_insurance", icon: CircleDollarSign },
  { id: "manufacturing", label: "Manufacturing", href: "/enterprise/manufacturing", icon: Factory },
  { id: "logistics", label: "Logistics & Supply Chain", href: "/enterprise/logistics", icon: PackageCheck },
  { id: "energy", label: "Energy & Utilities", href: "/enterprise/energy", icon: Zap },
  { id: "enterprise", label: "Enterprise Leadership", href: "/enterprise/enterprise", icon: Landmark },
];

const EMPTY_ORG = { name: "", industry: "", currency: "NZD", location: "New Zealand" };

function friendly(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatMetric(value: number | null, unit: string, currency: string): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const absolute = Math.abs(value);
  if (unit === "currency") {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency", currency, maximumFractionDigits: absolute >= 1000 ? 0 : 2,
      }).format(value);
    } catch {
      return `${value.toFixed(0)} ${currency}`;
    }
  }
  if (unit === "percent") return `${value.toFixed(1)}%`;
  if (unit === "ratio") return `${value.toFixed(2)}×`;
  if (unit === "days") return `${value.toFixed(1)} d`;
  if (unit === "count") return `${value.toFixed(0)}`;
  if (unit === "text") return String(value);
  return absolute >= 100 ? value.toFixed(0) : value.toFixed(2);
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed.";
}

function Badge({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "emerald" | "gold" | "red" }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.11em]",
      tone === "slate" && "border-slate-900/10 bg-white/80 text-slate-500",
      tone === "emerald" && "border-emerald-500/20 bg-emerald-50 text-emerald-700",
      tone === "gold" && "border-champagne-500/30 bg-[#faf6ed] text-[#7d6239]",
      tone === "red" && "border-red-500/20 bg-red-50 text-red-700",
    )}>{children}</span>
  );
}

export function EnterpriseWorkspace({ division }: Props) {
  const [snapshot, setSnapshot] = useState<EnterpriseSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [approvalFor, setApprovalFor] = useState<string | null>(null);
  const [newOrgOpen, setNewOrgOpen] = useState(false);
  const [orgForm, setOrgForm] = useState(EMPTY_ORG);
  const [docText, setDocText] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploadDivision, setUploadDivision] = useState(division === "command" ? "auto" : division);
  const [question, setQuestion] = useState("");
  const [form, setForm] = useState<Record<string, string>>({});
  const [approvalForm, setApprovalForm] = useState({ title: "", description: "", amount: "" });
  const [knowledgeForm, setKnowledgeForm] = useState({ domain: enterpriseKnowledgeDomains(division)[0]?.id ?? "", title: "", content: "", source: "", sourceDate: "", jurisdiction: "", level: "UNKNOWN" });
  const [measureForm, setMeasureForm] = useState({ label: "", measured: "", estimated: "", unit: "percent", confidencePct: "50", method: "" });
  const [selectedKind, setSelectedKind] = useState("");

  const definition = useMemo(() => division === "command" ? null : divisionDefinition(division), [division]);
  const knowledgeDomains = useMemo(() => enterpriseKnowledgeDomains(division), [division]);
  const activeKnowledgeDomain = knowledgeDomains.some((item) => item.id === knowledgeForm.domain) ? knowledgeForm.domain : (knowledgeDomains[0]?.id ?? "");
  const knowledgeVerification = snapshot?.knowledgeVerification?.[division === "command" ? "enterprise" : division];
  const activeKind = definition ? definition.kinds.find((item) => item.id === selectedKind) ?? definition.kinds[0] : null;
  const divisionSnapshot = snapshot?.divisions.find((item) => item.division === division) ?? snapshot?.snapshot ?? null;
  const visibleRecords = (snapshot?.records ?? []).filter((record) => division === "command" ? true : record.division === division);
  const visibleDocuments = (snapshot?.documents ?? []).filter((doc) => division === "command" ? true : doc.division === division);
  const visibleAlerts = (snapshot?.records ?? []).length ? (division === "command"
    ? snapshot?.snapshot.alerts ?? []
    : divisionSnapshot?.alerts ?? []) : [];

  useEffect(() => {
    let cancelled = false;
    fetch("/api/enterprise", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { if (!cancelled) setUnauth(true); return null; }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Workspace unavailable.");
        return data as EnterpriseSnapshot;
      })
      .then((data) => { if (!cancelled && data) setSnapshot(data); })
      .catch((reason) => { if (!cancelled) setError(errorText(reason)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!definition) { setSelectedKind(""); return; }
    setSelectedKind(definition.kinds[0]?.id ?? "");
    setUploadDivision(division);
    resetRecord(definition.kinds[0]?.id ?? "");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [division]);

  function resetRecord(kind: string) {
    const schema = division === "command" ? null : kindDefinition(division, kind);
    const next: Record<string, string> = {};
    schema?.fields.forEach((field) => { next[field.key] = ""; });
    setForm(next);
    setEditingId(null);
  }

  async function postAction(body: Record<string, unknown>, success?: string): Promise<EnterpriseSnapshot | null> {
    setBusy(true); setError(null); setNotice(null);
    try {
      const response = await fetch("/api/enterprise", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, organisationId: snapshot?.organisation.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Action failed.");
      setSnapshot(data as EnterpriseSnapshot);
      if (success) setNotice(success);
      return data as EnterpriseSnapshot;
    } catch (reason) {
      setError(errorText(reason));
      return null;
    } finally { setBusy(false); }
  }

  async function switchOrg(organisationId: string) {
    setBusy(true); setError(null);
    try {
      const result = await postAction({ type: "switch_organisation", organisationId });
      if (result) setSnapshot(result);
    } finally { setBusy(false); }
  }

  async function submitRecord() {
    if (!definition || !activeKind) return;
    const fields: Record<string, string | number> = {};
    for (const field of activeKind.fields) {
      const raw = form[field.key] ?? "";
      if (raw.trim() === "") continue;
      fields[field.key] = field.type === "number" ? Number(raw) : raw.trim();
    }
    const result = editingId
      ? await postAction({ type: "update_record", recordId: editingId, fields }, "Record recalculated.")
      : await postAction({ type: "create_record", division, kind: activeKind.id, title: form.__title || activeKind.label, fields }, "Record added and recalculated.");
    if (result) resetRecord(activeKind.id);
  }

  async function uploadDocument(event: React.FormEvent) {
    event.preventDefault();
    if (!file) { setError("Choose a file to upload."); return; }
    setBusy(true); setError(null); setNotice(null);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("division", uploadDivision);
      if (snapshot) body.append("orgId", snapshot.organisation.id);
      const response = await fetch("/api/enterprise/documents", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Document upload failed.");
      setSnapshot(data.snapshot as EnterpriseSnapshot);
      setNotice(`Original preserved. Extraction status: ${data.document.status}.`);
      setFile(null);
    } catch (reason) { setError(errorText(reason)); }
    finally { setBusy(false); }
  }

  async function askIntelligence(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim() || !snapshot) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const response = await fetch("/api/enterprise/insights", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: snapshot.organisation.id,
          division: division === "command" ? "enterprise" : division,
          question: question.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Briefing failed.");
      setSnapshot(data as EnterpriseSnapshot);
      setQuestion("");
      setNotice("Briefing saved to this organisation.");
    } catch (reason) { setError(errorText(reason)); }
    finally { setBusy(false); }
  }

  function editRecord(record: EnterpriseSnapshot["records"][number]) {
    setSelectedKind(record.kind);
    setEditingId(record.id);
    const next: Record<string, string> = { __title: record.title };
    const def = divisionDefinition(record.division).kinds.find((item) => item.id === record.kind);
    def?.fields.forEach((field) => {
      const value = record.fields[field.key];
      next[field.key] = value === null || value === undefined ? "" : String(value);
    });
    setForm(next);
  }

  async function submitKnowledge() {
    if (!snapshot) return;
    const result = await postAction({
      type: "add_knowledge", division: division === "command" ? "enterprise" : division,
      domain: activeKnowledgeDomain,
      title: knowledgeForm.title, content: knowledgeForm.content, source: knowledgeForm.source,
      sourceDate: knowledgeForm.sourceDate || undefined, jurisdiction: knowledgeForm.jurisdiction || undefined,
      level: knowledgeForm.level,
    }, "Evidence entry stored.");
    if (result) setKnowledgeForm({ domain: knowledgeDomains[0]?.id ?? "", title: "", content: "", source: "", sourceDate: "", jurisdiction: "", level: "UNKNOWN" });
  }

  async function submitMeasurement() {
    if (!snapshot) return;
    const result = await postAction({
      type: "add_measurement", division: division === "command" ? "enterprise" : division,
      label: measureForm.label, measured: measureForm.measured === "" ? null : Number(measureForm.measured),
      estimated: measureForm.estimated === "" ? null : Number(measureForm.estimated),
      unit: measureForm.unit, confidencePct: Number(measureForm.confidencePct), method: measureForm.method,
    }, "Value measurement recorded.");
    if (result) setMeasureForm({ label: "", measured: "", estimated: "", unit: "percent", confidencePct: "50", method: "" });
  }

  function decideApproval(approvalId: string, decision: "APPROVED" | "REJECTED") {
    void postAction({ type: "decide_approval", approvalId, decision, note: decision === "APPROVED" ? "Approved in Enterprise workspace." : "Rejected in Enterprise workspace." }, `Approval ${decision.toLowerCase()}.`);
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#f4f6f8]">
        <OperatingHeader active="enterprise" />
        <div className="flex min-h-[65dvh] items-center justify-center text-slate-500"><Loader2 className="mr-2 animate-spin" size={17} /> Opening enterprise workspace…</div>
      </div>
    );
  }

  if (unauth) {
    return (
      <div className="min-h-dvh bg-[#f4f6f8]">
        <OperatingHeader active="enterprise" />
        <main className="mx-auto flex min-h-[66dvh] max-w-lg flex-col items-center justify-center px-6 text-center">
          <span className="cortex-icon-tile h-14 w-14"><ShieldCheck size={24} /></span>
          <h1 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-slate-900">Sign in to your enterprise.</h1>
          <p className="mt-3 text-sm leading-7 text-slate-500">Organisation data, approvals and preserved documents are isolated to your authenticated account.</p>
          <Link href="/login" className="cortex-button-primary mt-6">Sign in <ArrowUpRight size={14} /></Link>
        </main>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-dvh bg-[#f4f6f8]">
        <OperatingHeader active="enterprise" />
        <main className="mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Workspace unavailable</h1>
          <p className="mt-3 text-sm text-slate-500">{error ?? "No workspace data was returned."}</p>
          <button className="cortex-button-primary mt-6" onClick={() => window.location.reload()}>Retry</button>
        </main>
      </div>
    );
  }

  const org = snapshot.organisation;
  const currency = org.currency;

  return (
    <div className="min-h-dvh bg-[#f4f6f8] text-slate-900">
      <OperatingHeader active="enterprise" />
      <div className="mx-auto flex max-w-[1580px]">
        <aside className="hidden w-[244px] shrink-0 border-r border-slate-900/[0.06] bg-white/55 px-3 py-6 backdrop-blur-xl xl:block">
          <p className="cortex-eyebrow px-2">Enterprise divisions</p>
          <nav className="mt-3 space-y-1" aria-label="Enterprise divisions">
            {LINKS.map((link) => {
              const Icon = link.icon;
              const active = link.id === division;
              return (
                <Link key={link.id} href={link.href} aria-current={active ? "page" : undefined}
                  className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[12.5px] font-medium transition",
                    active ? "bg-slate-900 text-white shadow-[0_12px_24px_-18px_rgba(15,23,42,0.7)]" : "text-slate-600 hover:bg-white hover:text-slate-900")}>
                  <Icon size={14} strokeWidth={1.7} />{link.label}
                </Link>
              );
            })}
          </nav>
          <div className="cortex-inset mt-5 p-3">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.13em] text-slate-400">Current role</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">{org.members.find((member) => member.role)?.role} {snapshot.organisations.find((item) => item.id === org.id)?.role}</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">Server-enforced permissions. Writers need Manager; approvals need Executive or Owner.</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-7 sm:py-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="cortex-eyebrow cortex-eyebrow-gold normal-case tracking-[0.12em]" style={{ textTransform: "none" }}>
                {org.name} · {org.location}
              </p>
              <h1 className="mt-2 text-[clamp(1.9rem,3.5vw,3.05rem)] font-semibold leading-[1.08] tracking-[-0.04em]">
                {division === "command" ? "Enterprise Command" : definition?.label}
              </h1>
              <p className="mt-2 max-w-3xl text-[13.5px] leading-6 text-slate-600">
                {division === "command" ? "Portfolio intelligence, cross-division priorities, capital allocation and governance in one operating view." : definition?.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {org.isSample && <Badge tone="gold">Sample workspace · not verified fact</Badge>}
              <select aria-label="Organisation" value={org.id} onChange={(event) => void switchOrg(event.target.value)}
                className="rounded-xl border border-slate-900/10 bg-white/85 px-3 py-2 text-xs text-slate-700 outline-none">
                {snapshot.organisations.map((item) => <option key={item.id} value={item.id}>{item.name} · {friendly(item.role)}</option>)}
              </select>
              <button onClick={() => setNewOrgOpen((value) => !value)} className="cortex-button-secondary !min-h-9 !w-auto !rounded-xl !px-3 !text-[11px]">
                <Plus size={13} /> New organisation
              </button>
            </div>
          </div>

          {newOrgOpen && (
            <form className="cortex-panel-flat mt-4 grid gap-2 p-4 sm:grid-cols-4" onSubmit={(event) => {
              event.preventDefault(); void postAction({ type: "create_organisation", ...orgForm }, "Organisation created with Owner access.").then((result) => { if (result) { setNewOrgOpen(false); setOrgForm(EMPTY_ORG); } });
            }}>
              <input required placeholder="Organisation name" value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} className="rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs outline-none" />
              <input placeholder="Industry" value={orgForm.industry} onChange={(e) => setOrgForm({ ...orgForm, industry: e.target.value })} className="rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs outline-none" />
              <input placeholder="Currency" value={orgForm.currency} onChange={(e) => setOrgForm({ ...orgForm, currency: e.target.value })} className="rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs outline-none" />
              <div className="flex gap-2">
                <input placeholder="Location" value={orgForm.location} onChange={(e) => setOrgForm({ ...orgForm, location: e.target.value })} className="min-w-0 flex-1 rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs outline-none" />
                <button disabled={busy} className="cortex-button-primary !min-h-9 !px-3 !text-xs">Create</button>
              </div>
            </form>
          )}

          {(error || notice) && (
            <div className={cn("mt-4 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs leading-5",
              error ? "border-red-500/20 bg-red-50 text-red-700" : "border-emerald-500/20 bg-emerald-50 text-emerald-700")}>
              <span>{error ?? notice}</span>
              <button aria-label="Dismiss" onClick={() => { setError(null); setNotice(null); }}><X size={14} /></button>
            </div>
          )}

          <div className="mt-5 flex gap-2 overflow-x-auto pb-1 xl:hidden">
            {LINKS.map((link) => (
              <Link key={link.id} href={link.href} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium",
                link.id === division ? "border-slate-900 bg-slate-900 text-white" : "border-slate-900/10 bg-white/75 text-slate-600")}>{divideDimensions(link.label)}</Link>
            ))}
          </div>

          {division === "command" ? (
            <>
              <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Enterprise metrics">
                {(snapshot.snapshot.metrics ?? []).map((metric) => (
                  <MetricCard key={metric.key} metric={metric} currency={currency} />
                ))}
              </section>

              <section className="mt-5 grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
                <div className="cortex-panel p-5">
                  <div className="flex items-center justify-between">
                    <div><p className="cortex-eyebrow">Division intelligence</p><h2 className="mt-1 text-xl font-semibold tracking-[-0.025em]">Portfolio drill-down</h2></div>
                    <Badge tone="emerald">{snapshot.divisions.reduce((sum, item) => sum + item.alerts.length, 0)} active signals</Badge>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {snapshot.divisions.filter((item) => item.division !== "command" && item.division !== "enterprise").map((item) => {
                      const meta = divisionDefinition(item.division);
                      const alerts = item.alerts.length;
                      return (
                        <Link key={item.division} href={`/enterprise/${item.division}`} className="cortex-inset group p-4 transition hover:border-emerald-500/25">
                          <div className="flex items-start justify-between gap-2">
                            <div><p className="font-mono text-[8.5px] uppercase tracking-[0.13em] text-slate-400">{meta.eyebrow}</p><h3 className="mt-1 text-[14px] font-semibold">{meta.label}</h3></div>
                            <ArrowUpRight size={14} className="text-slate-400 transition group-hover:text-emerald-600" />
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {item.metrics.slice(0, 2).map((metric) => <div key={metric.key}><p className="truncate text-[10px] text-slate-500">{metric.label}</p><p className="mt-0.5 text-[13px] font-semibold tabular-nums">{formatMetric(metric.value, metric.unit, currency)}</p></div>)}
                          </div>
                          <p className={cn("mt-3 text-[10.5px]", alerts ? "text-amber-700" : "text-slate-400")}>{alerts ? `${alerts} alert${alerts > 1 ? "s" : ""} require attention` : "No deterministic alerts"}</p>
                        </Link>
                      );
                    })}
                  </div>
                </div>
                <div className="cortex-panel p-5">
                  <div className="flex items-center gap-2"><AlertTriangle size={15} className="text-emerald-600" /><p className="cortex-eyebrow">Priority signals</p></div>
                  <div className="mt-4 space-y-2">
                    {visibleAlerts.length === 0 && <p className="text-xs leading-6 text-slate-500">No alerts generated from the current records.</p>}
                    {visibleAlerts.slice(0, 9).map((alert) => (
                      <div key={alert.id} className="cortex-inset p-3">
                        <div className="flex items-center gap-2"><Badge tone={alert.severity === "critical" || alert.severity === "high" ? "red" : "gold"}>{alert.severity}</Badge><span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-slate-400">{friendly(alert.division)}</span></div>
                        <p className="mt-1.5 text-xs font-semibold text-slate-800">{alert.title}</p>
                        <p className="mt-1 text-[11px] leading-5 text-slate-500">{alert.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          ) : (
            <>
              <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Division metrics">
                {(divisionSnapshot?.metrics ?? []).map((metric) => <MetricCard key={metric.key} metric={metric} currency={currency} />)}
              </section>

              <div className="mt-5 grid gap-4 2xl:grid-cols-[1.4fr_0.6fr]">
                <div className="space-y-4">
                  <section className="cortex-panel p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><p className="cortex-eyebrow">Deterministic analysis</p><h2 className="mt-1 text-xl font-semibold tracking-[-0.025em]">Recorded models & signals</h2></div>
                      <Badge tone={visibleAlerts.length ? "gold" : "emerald"}>{visibleAlerts.length} alert{visibleAlerts.length === 1 ? "" : "s"}</Badge>
                    </div>

                    {divisionSnapshot?.forecasts?.length ? (
                      <div className="cortex-inset mt-4 p-4">
                        <p className="cortex-eyebrow">Derived forecasts</p>
                        <div className="mt-3 grid gap-3 sm:grid-cols-3">
                          {divisionSnapshot.forecasts.map((metric) => <div key={metric.key}><p className="text-[10.5px] text-slate-500">{metric.label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{formatMetric(metric.value, metric.unit, currency)}</p>{metric.assumption && <p className="mt-1 text-[10px] leading-4 text-slate-400">{metric.assumption}</p>}</div>)}
                        </div>
                      </div>
                    ) : null}

                    {visibleAlerts.length > 0 && (
                      <div className="mt-4 space-y-2" aria-label="Division alerts">
                        {visibleAlerts.map((alert) => (
                          <div key={alert.id} className="rounded-2xl border border-amber-500/20 bg-amber-50/60 px-4 py-3">
                            <div className="flex items-center gap-2"><Badge tone={alert.severity === "critical" || alert.severity === "high" ? "red" : "gold"}>{alert.severity}</Badge><p className="text-xs font-semibold text-slate-800">{alert.title}</p></div>
                            <p className="mt-1 text-[11.5px] leading-5 text-slate-600">{alert.detail}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-5 space-y-3">
                      {visibleRecords.length === 0 && <p className="text-xs text-slate-500">No records in this division yet. Add your own data below.</p>}
                      {visibleRecords.map((record) => {
                        const kind = divisionDefinition(record.division).kinds.find((item) => item.id === record.kind);
                        return (
                          <article key={record.id} className="cortex-inset p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div><p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-400">{kind?.label ?? record.kind}</p><h3 className="mt-1 text-sm font-semibold text-slate-900">{record.title}</h3></div>
                              <div className="flex items-center gap-1.5">
                                <Badge tone={record.status === "APPROVED" || record.status === "SAMPLE" ? "gold" : "slate"}>{friendly(record.status)}</Badge>
                                <button onClick={() => editRecord(record)} className="rounded-lg border border-slate-900/10 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 hover:text-slate-900">Edit</button>
                              </div>
                            </div>
                            <div className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-3 xl:grid-cols-4">
                              {kind?.fields.map((field) => {
                                const value = record.fields[field.key];
                                return <div key={field.key}><p className="text-[9.5px] text-slate-400">{field.label}</p><p className="mt-0.5 break-words text-[11.5px] font-medium tabular-nums text-slate-700">{value === null || value === undefined || value === "" ? "—" : field.type === "number" ? formatMetric(Number(value), field.unit ?? "number", currency) : String(value)}</p></div>;
                              })}
                            </div>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[10px] text-slate-400">Evidence: {record.evidence[0]?.level ?? "UNKNOWN"} · {record.evidence[0]?.source ?? "No source"}</p>
                              <button onClick={() => { setApprovalFor(approvalFor === record.id ? null : record.id); setApprovalForm({ title: `Approval: ${record.title}`, description: "", amount: "" }); }} className="text-[10.5px] font-semibold text-emerald-700 hover:text-emerald-900">Request approval</button>
                            </div>
                            {approvalFor === record.id && (
                              <form className="mt-3 grid gap-2 rounded-xl border border-slate-900/10 bg-white/80 p-3 sm:grid-cols-[1fr_1fr_140px_auto]" onSubmit={(event) => {
                                event.preventDefault();
                                void postAction({ type: "request_approval", recordId: record.id, title: approvalForm.title, description: approvalForm.description, amount: approvalForm.amount === "" ? undefined : Number(approvalForm.amount) }, "Approval request submitted.").then((result) => { if (result) setApprovalFor(null); });
                              }}>
                                <input required value={approvalForm.title} onChange={(e) => setApprovalForm({ ...approvalForm, title: e.target.value })} placeholder="Approval title" className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                                <input required value={approvalForm.description} onChange={(e) => setApprovalForm({ ...approvalForm, description: e.target.value })} placeholder="Decision requested" className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                                <input type="number" step="any" value={approvalForm.amount} onChange={(e) => setApprovalForm({ ...approvalForm, amount: e.target.value })} placeholder="Amount (optional)" className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                                <button disabled={busy} className="cortex-button-primary !min-h-8 !px-3 !text-[11px]">Submit</button>
                              </form>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>

                  <section className="cortex-panel p-5">
                    <h2 className="text-lg font-semibold tracking-[-0.02em]">Model or update a record</h2>
                    <p className="mt-1 text-xs leading-5 text-slate-500">Enter owned data. The engine calculates formulas immediately and derives alerts; no external facts are invented.</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {definition?.kinds.map((kind) => (
                        <button key={kind.id} onClick={() => { setSelectedKind(kind.id); resetRecord(kind.id); }}
                          className={cn("rounded-full border px-3 py-1.5 text-[11px] font-medium", activeKind?.id === kind.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-900/10 bg-white text-slate-600")}>{kind.label}</button>
                      ))}
                    </div>
                    {activeKind && (
                      <form className="mt-4" onSubmit={(event) => { event.preventDefault(); void submitRecord(); }}>
                        <p className="text-xs leading-5 text-slate-500">{activeKind.description}</p>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          <label className="block"><span className="text-[10px] font-medium text-slate-500">Record title</span><input required value={form.__title ?? ""} onChange={(e) => setForm({ ...form, __title: e.target.value })} placeholder={activeKind.label} className="mt-1 w-full rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs outline-none" /></label>
                          {activeKind.fields.map((field) => (
                            <label key={field.key} className="block">
                              <span className="text-[10px] font-medium text-slate-500">{field.label}{field.unit ? ` (${field.unit})` : ""}{field.required ? " *" : ""}</span>
                              <input type={field.type} step={field.type === "number" ? "any" : undefined} required={field.required}
                                value={form[field.key] ?? ""} onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                                placeholder={field.placeholder} className="mt-1 w-full rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs outline-none" />
                            </label>
                          ))}
                        </div>
                        <div className="mt-4 flex items-center gap-2">
                          <button disabled={busy} className="cortex-button-primary !min-h-10 !w-auto !px-4 text-xs">{busy ? <Loader2 size={13} className="animate-spin" /> : editingId ? <Check size={13} /> : <Plus size={13} />}{editingId ? "Save changes" : "Add record"}</button>
                          {editingId && <button type="button" onClick={() => resetRecord(activeKind.id)} className="cortex-button-secondary !min-h-10 !w-auto !px-4 text-xs">Cancel edit</button>}
                        </div>
                      </form>
                    )}
                  </section>
                </div>

                <div className="space-y-4">
                  <section className="cortex-panel p-5" aria-label="AI briefing">
                    <div className="flex items-center gap-2"><Sparkles size={15} className="text-emerald-600" /><p className="cortex-eyebrow">Intelligence briefing</p></div>
                    <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">Ask CORTEX about this division</h2>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">Uses the shared CORTEX model router. If provider credentials are absent, the workspace says so and does not fabricate an answer.</p>
                    <form onSubmit={(event) => void askIntelligence(event)} className="mt-3">
                      <textarea required minLength={8} rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What risks and missing evidence should I investigate?" className="w-full resize-y rounded-xl border border-slate-900/10 bg-white px-3 py-2.5 text-xs leading-5 outline-none" />
                      <button disabled={busy} className="cortex-button-primary mt-2 !min-h-9 !w-full text-xs">{busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}Request briefing</button>
                    </form>
                    <div className="mt-4 space-y-2">
                      {snapshot.insights.filter((item) => item.division === division).slice(0, 4).map((insight) => (
                        <details key={insight.id} className="cortex-inset p-3">
                          <summary className="cursor-pointer text-xs font-semibold text-slate-800">{insight.question}</summary>
                          <div className="mt-2"><Badge tone={insight.status === "COMPLETED" ? "emerald" : "gold"}>{friendly(insight.status)}</Badge></div>
                          <p className="mt-2 whitespace-pre-wrap text-[11.5px] leading-5 text-slate-600">{insight.answer}</p>
                          <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-slate-400">{insight.provider} · {insight.model}</p>
                        </details>
                      ))}
                    </div>
                  </section>

                  <section className="cortex-panel p-5" aria-label="Documents">
                    <div className="flex items-center gap-2"><FileText size={15} className="text-emerald-600" /><p className="cortex-eyebrow">Document intelligence</p></div>
                    <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">Preserve and read originals</h2>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">PDF, DOCX, XLSX, CSV, TSV, TXT, MD and JSON up to 6 MB. Originals stay intact; extraction failures are stated, never hidden.</p>
                    <form onSubmit={(event) => void uploadDocument(event)} className="mt-3 space-y-2">
                      <input aria-label="Choose document" type="file" accept=".pdf,.docx,.xlsx,.xls,.csv,.tsv,.txt,.md,.json" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-slate-900/10 bg-white px-2 py-2 text-[11px] text-slate-600" />
                      <select value={uploadDivision} onChange={(e) => setUploadDivision(e.target.value)} aria-label="Document division" className="w-full rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-[11px] text-slate-600">
                        <option value="auto">Auto-classify division</option>
                        {DIVISION_DEFINITIONS.filter((item) => item.id !== "command").map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                      </select>
                      <button disabled={busy || !file} className="cortex-button-secondary !min-h-9 !w-full text-xs"><Upload size={13} />Upload document</button>
                    </form>
                    <div className="mt-4 space-y-2">
                      {visibleDocuments.length === 0 && <p className="text-[11px] text-slate-500">No documents uploaded in this view.</p>}
                      {visibleDocuments.map((doc) => (
                        <div key={doc.id} className="cortex-inset p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800">{doc.filename}</p><p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-slate-400">{doc.format} · {(doc.byteSize / 1024).toFixed(0)} KB · {doc.status.replace(/_/g, " ")}</p></div>
                            <Badge tone={doc.status === "EXTRACTED" ? "emerald" : "gold"}>{doc.extractedCharacters.toLocaleString()} chars</Badge>
                          </div>
                          <p className="mt-2 line-clamp-2 text-[10.5px] leading-4 text-slate-500">{doc.summary}</p>
                          <div className="mt-2 flex gap-3 text-[10px] font-semibold">
                            <a href={`/api/enterprise/documents/${doc.id}?orgId=${org.id}`} className="text-emerald-700 hover:text-emerald-900">Download original</a>
                            <button onClick={() => setDocText(docText === doc.id ? null : doc.id)} className="text-slate-500 hover:text-slate-900">{docText === doc.id ? "Hide" : "Text & evidence"}</button>
                          </div>
                          {docText === doc.id && <div className="mt-2 max-h-56 overflow-auto rounded-lg bg-white/85 p-2 text-[10px] leading-4 text-slate-600"><pre className="whitespace-pre-wrap font-sans">{doc.text.slice(0, 4000) || "No extractable text. Original is preserved."}</pre>{doc.evidence.map((item) => <p key={item.id} className="mt-2 border-t border-slate-200 pt-2"><strong>{item.level}:</strong> {item.claim}</p>)}</div>}
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            </>
          )}

          <section className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="cortex-panel p-5" aria-label="Approval centre">
              <div className="flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-600" /><p className="cortex-eyebrow">Approval centre</p></div>
              <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">Decisions with a recorded owner</h2>
              <p className="mt-1 text-[11px] leading-5 text-slate-500">Approvals never move money. They update the associated workspace record status and create an audit event.</p>
              <div className="mt-4 space-y-2">
                {snapshot.approvals.length === 0 && <p className="text-[11px] text-slate-500">No approval requests yet.</p>}
                {snapshot.approvals.map((approval) => (
                  <div key={approval.id} className="cortex-inset p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><p className="text-xs font-semibold text-slate-800">{approval.title}</p><p className="mt-0.5 text-[10.5px] leading-5 text-slate-500">{approval.description}</p></div>
                      <Badge tone={approval.status === "APPROVED" ? "emerald" : approval.status === "REJECTED" ? "red" : "gold"}>{approval.status}</Badge>
                    </div>
                    <p className="mt-2 text-[10px] text-slate-400">{approval.division.replace(/_/g, " ")} · {approval.amount !== null ? formatMetric(approval.amount, "currency", currency) : "No amount"} · {new Date(approval.createdAt).toLocaleDateString()}</p>
                    {approval.status === "PENDING" && (
                      <div className="mt-2 flex gap-2">
                        <button onClick={() => decideApproval(approval.id, "APPROVED")} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700">Approve</button>
                        <button onClick={() => decideApproval(approval.id, "REJECTED")} className="rounded-lg border border-red-500/25 bg-white px-2.5 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-50">Reject</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="cortex-panel p-5" aria-label="Knowledge and measurement">
              <div className="flex items-center gap-2"><PlugZap size={15} className="text-emerald-600" /><p className="cortex-eyebrow">Evidence & value ledger</p></div>
              <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em]">Store sources and measure outcomes</h2>
              {knowledgeVerification && <p className="mt-2 text-[11px] leading-5 text-slate-600">Domain coverage: {knowledgeVerification.coveredDomains}/{knowledgeVerification.totalDomains} with sourced evidence ({knowledgeVerification.coverageStatus}). {knowledgeVerification.gaps.length} evidence gap{knowledgeVerification.gaps.length === 1 ? "" : "s"} to challenge.</p>}
              <details className="cortex-inset mt-3 p-3" open>
                <summary className="cursor-pointer text-xs font-semibold text-slate-800">Add evidence entry</summary>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <select aria-label="Knowledge domain" value={activeKnowledgeDomain} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, domain: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none">
                    {knowledgeDomains.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                  <input placeholder="Title" value={knowledgeForm.title} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, title: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <input placeholder="Source organisation or URL" value={knowledgeForm.source} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, source: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <textarea placeholder="Explanation or extracted finding" rows={2} value={knowledgeForm.content} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, content: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none sm:col-span-2" />
                  <input placeholder="Source date (optional)" value={knowledgeForm.sourceDate} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, sourceDate: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <input placeholder="Jurisdiction (optional)" value={knowledgeForm.jurisdiction} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, jurisdiction: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <select value={knowledgeForm.level} onChange={(e) => setKnowledgeForm({ ...knowledgeForm, level: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none">
                    {["VERIFIED", "CORROBORATED", "INDICATIVE", "ASSUMED", "UNKNOWN"].map((level) => <option key={level}>{level}</option>)}
                  </select>
                  <button disabled={busy || !knowledgeForm.title || !knowledgeForm.source || !knowledgeForm.content} onClick={() => void submitKnowledge()} className="cortex-button-primary !min-h-8 !px-3 !text-[11px]">Store evidence</button>
                </div>
              </details>
              <details className="cortex-inset mt-2 p-3">
                <summary className="cursor-pointer text-xs font-semibold text-slate-800">Record value measurement</summary>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <input placeholder="Outcome label" value={measureForm.label} onChange={(e) => setMeasureForm({ ...measureForm, label: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <input placeholder="Unit (percent, hours, currency)" value={measureForm.unit} onChange={(e) => setMeasureForm({ ...measureForm, unit: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <input type="number" step="any" placeholder="Measured actual" value={measureForm.measured} onChange={(e) => setMeasureForm({ ...measureForm, measured: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <input type="number" step="any" placeholder="Estimated before outcome" value={measureForm.estimated} onChange={(e) => setMeasureForm({ ...measureForm, estimated: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <input type="number" min={0} max={100} placeholder="Confidence %" value={measureForm.confidencePct} onChange={(e) => setMeasureForm({ ...measureForm, confidencePct: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <input placeholder="Measurement method" value={measureForm.method} onChange={(e) => setMeasureForm({ ...measureForm, method: e.target.value })} className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-2 text-[11px] outline-none" />
                  <button disabled={busy || !measureForm.label || !measureForm.method} onClick={() => void submitMeasurement()} className="cortex-button-primary !min-h-8 !px-3 !text-[11px] sm:col-span-2">Record measurement</button>
                </div>
              </details>
              <div className="mt-3 space-y-1.5">
                {snapshot.measurements.slice(0, 4).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500"><span>{item.label} · {item.unit}</span><span className="tabular-nums">Measured {item.measured ?? "—"} / Estimated {item.estimated ?? "—"} · {item.confidencePct}% confidence · {item.method}</span></div>)}
                {snapshot.knowledge.slice(0, 4).map((item) => <div key={item.id} className="border-t border-slate-200/70 pt-2 text-[10.5px] text-slate-500"><span className="font-semibold text-slate-700">{item.title}</span> · <Badge tone={item.level === "VERIFIED" || item.level === "CORROBORATED" ? "emerald" : "gold"}>{item.level}</Badge> · {item.source}</div>)}
              </div>
            </div>
          </section>

          {division === "command" && visibleRecords.length > 0 && (
            <section className="cortex-panel mt-5 p-5">
              <p className="cortex-eyebrow">Recent organisation records</p>
              <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {visibleRecords.slice(0, 9).map((record) => (
                  <Link key={record.id} href={`/enterprise/${record.division}`} className="cortex-inset p-3 transition hover:border-emerald-500/25">
                    <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-slate-400">{record.division.replace(/_/g, " ")}</p>
                    <p className="mt-1 text-xs font-semibold text-slate-800">{record.title}</p>
                    <p className="mt-1 text-[10px] text-slate-500">{friendly(record.status)} · {record.evidence[0]?.level ?? "UNKNOWN"}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <p className="mt-6 text-center font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-400">
            CORTEX Enterprise · {org.currency} · deterministic formulas with recorded assumptions · <Link href="/tectum" className="underline">open TECTUM research</Link>
          </p>
        </main>
      </div>
    </div>
  );
}

function MetricCard({ metric, currency }: { metric: EnterpriseSnapshot["snapshot"]["metrics"][number]; currency: string }) {
  const value = formatMetric(metric.value, metric.unit, currency);
  return (
    <div className="cortex-panel p-4">
      <div className="flex items-start justify-between gap-2"><p className="text-[10.5px] font-medium text-slate-500">{metric.label}</p><Badge tone={metric.classification === "VERIFIED" ? "emerald" : metric.classification === "INDICATIVE" ? "gold" : "slate"}>{metric.classification}</Badge></div>
      <p className={cn("mt-2 text-[clamp(1.35rem,2.2vw,2rem)] font-semibold tracking-[-0.035em] tabular-nums", metric.value !== null && metric.value < 0 ? "text-red-700" : "text-slate-900")}>{value}</p>
      {metric.formula && <p className="mt-2 line-clamp-2 text-[9.5px] leading-4 text-slate-400" title={metric.formula}>{metric.formula}</p>}
      {metric.assumption && <p className="mt-1 text-[9.5px] leading-4 text-slate-400">{metric.assumption}</p>}
    </div>
  );
}
