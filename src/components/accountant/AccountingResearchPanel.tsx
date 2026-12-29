"use client";

import { useState } from "react";
import { Search, Save } from "lucide-react";
import {
  buildFindingFromDraft,
  buildResearchIssueMap,
  RESEARCH_PROVIDERS,
  type FindingDraft,
  type ResearchIssueMap,
} from "@/lib/accountant/research";
import type { EvidenceLevel } from "@/lib/accountant/types";
import {
  Callout,
  EvidenceBadge,
  Panel,
  PrimaryButton,
  SectionIntro,
  SelectField,
  TextAreaField,
  TextField,
} from "./ui";
import { useAccountantWorkspace } from "./workspace-context";

const EMPTY_DRAFT: FindingDraft = {
  question: "",
  explanation: "",
  organisation: "",
  sourceUrl: "",
  publicationDate: "",
  jurisdiction: "New Zealand",
  instrument: "",
  status: "current",
  verificationStatus: "unverified",
  evidence: "INDICATIVE",
  assumptions: "",
  limitations: "",
};

export function AccountingResearchPanel() {
  const { addRecord, userId } = useAccountantWorkspace();
  const [question, setQuestion] = useState(
    "Are interest costs on this New Zealand residential rental deductible in the current tax year?",
  );
  const [jurisdiction, setJurisdiction] = useState("New Zealand");
  const [taxYear, setTaxYear] = useState("2026–27");
  const [knownFacts, setKnownFacts] = useState("");
  const [issueMap, setIssueMap] = useState<ResearchIssueMap | null>(null);
  const [savedMap, setSavedMap] = useState<string | null>(null);

  const [draft, setDraft] = useState<FindingDraft>(EMPTY_DRAFT);
  const [draftErrors, setDraftErrors] = useState<string[]>([]);
  const [savedFinding, setSavedFinding] = useState<string | null>(null);

  const updateDraft = <K extends keyof FindingDraft>(key: K, value: FindingDraft[K]) => {
    setDraftErrors([]);
    setSavedFinding(null);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const runResearch = () => {
    const clean = question.trim();
    if (!clean) {
      setIssueMap(null);
      setSavedMap("Enter a focused accounting or tax question first.");
      return;
    }
    setIssueMap(buildResearchIssueMap(clean, { jurisdiction, taxYear, knownFacts }));
    setSavedMap(null);
  };

  const saveIssueMap = () => {
    if (!issueMap) return;
    const id = addRecord({
      kind: "research",
      title: `Research issue map — ${issueMap.topic.label}`,
      summary: `Question: ${issueMap.question.slice(0, 180)} · ${issueMap.providers.length} sources suggested`,
      data: issueMap,
    });
    setSavedMap(id ? "Issue map saved to your workspace." : "Nothing was saved — check the workspace notice.");
  };

  const saveFinding = () => {
    const built = buildFindingFromDraft(userId || "local-user", draft);
    if (!built.finding) {
      setDraftErrors(built.errors);
      setSavedFinding(null);
      return;
    }
    const finding = built.finding;
    const id = addRecord({
      kind: "research",
      title: `Research finding — ${finding.organisation || "Manual source record"}`,
      summary: finding.question.slice(0, 180),
      data: finding,
    });
    setDraftErrors([]);
    setSavedFinding(id ? "Finding saved with its source, date and evidence classification." : "Nothing was saved — check the workspace notice.");
    if (id) setDraft(EMPTY_DRAFT);
  };

  return (
    <div>
      <SectionIntro
        eyebrow="Accounting Research"
        title="Source-aware accounting research and evidence capture"
        description="Build a structured issue map for a New Zealand accounting or tax question, then record a finding against a real authoritative source. The issue map is a deterministic planning aid; it does not fetch web pages or claim a source has been verified until you open it and record the details."
      />

      <div className="space-y-5">
        <Panel title="Research issue map" subtitle="Describe the question, jurisdiction, period and any known facts.">
          <div className="grid gap-3 lg:grid-cols-[1fr_180px_150px]">
            <TextField
              label="Accounting question"
              value={question}
              onChange={setQuestion}
              placeholder="e.g. How should a residential rental loss be treated?"
            />
            <TextField label="Jurisdiction" value={jurisdiction} onChange={setJurisdiction} />
            <TextField label="Tax year / period" value={taxYear} onChange={setTaxYear} />
          </div>
          <div className="mt-3">
            <TextAreaField
              label="Known facts"
              value={knownFacts}
              onChange={setKnownFacts}
              rows={3}
              placeholder="One fact per line: entity structure, acquisition date, amounts, loan details, intended use…"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <PrimaryButton onClick={runResearch}>
              <Search className="h-3.5 w-3.5" /> Build issue map
            </PrimaryButton>
            {issueMap && (
              <button
                type="button"
                onClick={saveIssueMap}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[12px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
              >
                <Save className="h-3.5 w-3.5" /> Save issue map
              </button>
            )}
            {savedMap && (
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-700">
                {savedMap}
              </span>
            )}
          </div>
        </Panel>

        {issueMap && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceBadge level={issueMap.evidence} />
              <span className="text-[12px] text-slate-500">
                Topic classification: {issueMap.topic.label} · generated {issueMap.generatedAt.slice(0, 10)}
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Likely issues to investigate">
                <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-600">
                  {issueMap.likelyIssues.map((item, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-emerald-600">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Panel>

              <Panel title="Documents to check">
                <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-600">
                  {issueMap.documentsToCheck.map((item, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-champagne-600">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Panel>

              <Panel title="Information still missing">
                <ul className="space-y-2 text-[12.5px] leading-relaxed text-slate-600">
                  {issueMap.missingInformation.map((item, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-slate-400">–</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Panel>

              <Panel title="Authoritative sources to consult">
                <div className="space-y-2.5">
                  {issueMap.providers.map((provider) => (
                    <div
                      key={provider.id}
                      className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[12.5px] font-semibold text-slate-800">{provider.name}</p>
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500">
                          {provider.jurisdiction}
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                        {provider.coverage}
                      </p>
                      <a
                        href={provider.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="mt-2 inline-block break-all text-[12px] text-emerald-700 underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-800"
                      >
                        Open {provider.name}
                      </a>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>

            <Callout tone="info" title="Cautions and limits">
              <ul className="space-y-1">
                {issueMap.cautions.map((caution, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span>•</span>
                    <span>{caution}</span>
                  </li>
                ))}
              </ul>
            </Callout>
          </>
        )}

        <Panel
          title="Record a research finding"
          subtitle="Use this after you have opened a primary source. Record the organisation, URL, date, status and evidence classification so the finding remains traceable."
        >
          <div className="grid gap-3 lg:grid-cols-2">
            <TextField
              label="Question / topic"
              value={draft.question}
              onChange={(v) => updateDraft("question", v)}
              placeholder="What question does this source answer?"
            />
            <TextField
              label="Organisation"
              value={draft.organisation}
              onChange={(v) => updateDraft("organisation", v)}
              placeholder="e.g. Inland Revenue / XRB / IASB"
            />
            <TextField
              label="Source URL"
              value={draft.sourceUrl}
              onChange={(v) => updateDraft("sourceUrl", v)}
              placeholder="https://www.ird.govt.nz/…"
            />
            <TextField
              label="Instrument / standard / legislation"
              value={draft.instrument}
              onChange={(v) => updateDraft("instrument", v)}
              placeholder="e.g. Income Tax Act 2007 s CB 6A"
            />
            <TextField
              label="Publication date"
              value={draft.publicationDate}
              onChange={(v) => updateDraft("publicationDate", v)}
              placeholder="YYYY-MM-DD (optional)"
            />
            <TextField
              label="Jurisdiction"
              value={draft.jurisdiction}
              onChange={(v) => updateDraft("jurisdiction", v)}
            />
            <SelectField
              label="Current / historical status"
              value={draft.status}
              onChange={(v) => updateDraft("status", v as FindingDraft["status"])}
              options={[
                { value: "current", label: "Current" },
                { value: "historical", label: "Historical" },
                { value: "uncertain", label: "Uncertain" },
              ]}
            />
            <SelectField
              label="Verification status"
              value={draft.verificationStatus}
              onChange={(v) =>
                updateDraft("verificationStatus", v as FindingDraft["verificationStatus"])
              }
              options={[
                { value: "verified", label: "Verified against primary source" },
                { value: "corroborated", label: "Corroborated by multiple sources" },
                { value: "indicative", label: "Indicative only" },
                { value: "unverified", label: "Unverified" },
              ]}
            />
            <SelectField
              label="Evidence classification"
              value={draft.evidence}
              onChange={(v) => updateDraft("evidence", v as EvidenceLevel)}
              options={[
                { value: "VERIFIED", label: "VERIFIED" },
                { value: "CORROBORATED", label: "CORROBORATED" },
                { value: "INDICATIVE", label: "INDICATIVE" },
                { value: "ASSUMED", label: "ASSUMED" },
                { value: "UNKNOWN", label: "UNKNOWN" },
              ]}
            />
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <TextAreaField
              label="Explanation"
              value={draft.explanation}
              onChange={(v) => updateDraft("explanation", v)}
              rows={3}
              placeholder="What does the source say, in your own words?"
            />
            <div className="grid gap-3">
              <TextAreaField
                label="Assumptions"
                value={draft.assumptions}
                onChange={(v) => updateDraft("assumptions", v)}
                rows={2}
                placeholder="One assumption per line"
              />
              <TextAreaField
                label="Limitations"
                value={draft.limitations}
                onChange={(v) => updateDraft("limitations", v)}
                rows={2}
                placeholder="One limitation per line"
              />
            </div>
          </div>
          {draftErrors.length > 0 && (
            <div className="mt-3">
              <Callout tone="warn" title="Correct these before saving">
                <ul className="space-y-1">
                  {draftErrors.map((error, i) => (
                    <li key={i}>• {error}</li>
                  ))}
                </ul>
              </Callout>
            </div>
          )}
          {savedFinding && (
            <p className="mt-3.5 font-mono text-[10px] font-medium uppercase tracking-[0.11em] text-emerald-700">
              {savedFinding}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <PrimaryButton onClick={saveFinding}>
              <Save className="h-3.5 w-3.5" /> Save finding
            </PrimaryButton>
            <span className="text-[12px] text-slate-500">
              {RESEARCH_PROVIDERS.length} authoritative providers are catalogued for source selection. No source is auto-verified.
            </span>
          </div>
        </Panel>
      </div>
    </div>
  );
}
