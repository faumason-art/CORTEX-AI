/**
 * CORTEX Legal & Regulatory Intelligence — issue-spotting, not legal advice.
 * Never invents legislation, clauses or regulatory requirements.
 */
import type { DomainFinding, EvidenceRecord, PropertyFacts, ResearchSnippet } from "./types";
import { assumedInputEvidence, evidenceFromResearch, makeEvidence, sanitizeExternalText, unknownEvidence } from "./evidence";

const LEGAL_CHECKLIST: Array<{ key: keyof PropertyFacts | "unknown"; issue: string; question: string }> = [
  { key: "titleStatus", issue: "Title and ownership", question: "Is the title freehold, leasehold or unit title, and are there ownership, boundary or covenant issues?" },
  { key: "easementOrEncumbrance", issue: "Easements, covenants and encumbrances", question: "Are there registered easements, covenants, encumbrances or caveats affecting use or value?" },
  { key: "zoning", issue: "District plan zoning and overlays", question: "What is the operative district plan zoning and what designation, heritage or hazard overlays apply?" },
  { key: "heritageListed", issue: "Heritage protection", question: "Does heritage listing restrict demolition, alteration or redevelopment?" },
  { key: "tenancyType", issue: "Occupation and tenancy", question: "Is the property tenanted or owner-occupied, and do tenancy protections limit vacant possession or rent increases?" },
  { key: "hasResourceConsent", issue: "Resource consents", question: "Do existing activities or development works require resource consent?" },
  { key: "hasBuildingConsent", issue: "Building consents and code compliance", question: "Were works built under building consent with a code compliance certificate, or are there unconsented works?" },
  { key: "floodHazardKnown", issue: "Natural hazards and insurance", question: "Are flood, landslide or coastal hazards known and how does that affect insurability and development?" },
  { key: "suburb", issue: "Local authority jurisdiction", question: "Which territorial authority and regional council govern this site, and which plan rules apply?" },
];

export function buildLegalFinding(input: {
  objective: string;
  facts: PropertyFacts;
  jurisdiction: string;
  research: ResearchSnippet[];
}): DomainFinding {
  const { facts, jurisdiction, research, objective } = input;
  const system = "legal" as const;
  const evidence: EvidenceRecord[] = [];
  const unknowns: string[] = [];
  const risks: DomainFinding["risks"] = [];
  const insights: string[] = [];
  const recommendations: string[] = [];

  for (const item of LEGAL_CHECKLIST) {
    if (item.key === "unknown") continue;
    const value = facts[item.key as keyof PropertyFacts];
    if (value === undefined || value === null || value === "") {
      unknowns.push(`${item.issue}: ${item.question}`);
    } else if (typeof value === "boolean") {
      insights.push(`${item.issue}: input states ${value ? "yes" : "no"}. ${item.question}`);
      if (item.issue === "Heritage protection" && value) {
        risks.push({ title: "Heritage listing", severity: "HIGH", explanation: "Heritage listing may restrict alterations, require resource/earthquake-strength consents or increase cost.", mitigation: "Obtain council heritage status and a heritage architect assessment." });
      }
      if (item.issue === "Natural hazards and insurance" && value && facts.inFloodHazardArea) {
        risks.push({ title: "Flood hazard", severity: "HIGH", explanation: "In a known flood hazard area; insurance, financing and subdivision consent may be materially affected.", mitigation: "Commission a flood assessment and check insurer/financier acceptance." });
      }
      if (item.issue === "Resource consents" && !value) {
        risks.push({ title: "Potential missing resource consent", severity: "MEDIUM", explanation: "No resource consent is recorded for existing or proposed activity; permitted activity status must be confirmed.", mitigation: "Obtain a planning report or council property file." });
      }
    } else {
      insights.push(`${item.issue}: input records "${String(value)}".`);
    }
  }

  if (facts.tenancyType === "tenancy" || facts.tenancyType === "lease") {
    insights.push(`Occupation is "${facts.tenancyType}" — residential tenancy termination, rent review and healthy-home obligations are jurisdiction-specific and require a tenancy agreement review.`);
    risks.push({ title: "Tenancy constraints on possession", severity: "MEDIUM", explanation: "Existing tenancy or lease may restrict vacant possession or development timing.", mitigation: "Review the tenancy/lease agreement and applicable residential/tenancy law." });
  }

  for (const snippet of research) {
    evidence.push(evidenceFromResearch(system, snippet, { jurisdiction, claim: `Approved-source legal context: ${snippet.title}` }));
    const text = sanitizeExternalText(snippet.snippet, 280);
    insights.push(`Legal research (${snippet.sourceName}): ${text.text}`);
  }

  evidence.push(makeEvidence({
    system,
    claim: "Legal issue-spotting only; conclusions require inspection of title, plans and executed agreements by a licensed lawyer or planner.",
    level: "UNKNOWN",
    jurisdiction,
    explanation: "CORTEX did not inspect primary title, council property file, covenants, consents or contracts for this property.",
    confidence: "LOW",
    limitations: [
      `Jurisdiction recorded as ${jurisdiction}; legislation and plan rules are date-sensitive and were not automatically applied.`,
      "No lawyer-client relationship exists.",
    ],
  }));

  if (unknowns.length > 0) {
    evidence.push(unknownEvidence(system, "Unresolved legal information remains", jurisdiction, `${unknowns.length} legal checklist items have no supplied answer.`));
  }

  const flagsCount = unknowns.length;
  recommendations.push("Order a registered title search, LIM/council property file and relevant consent records before becoming unconditionally committed.");
  if (jurisdiction !== "NZ") {
    recommendations.push("Confirm the governing jurisdiction and local authority; legal research is configured primarily for New Zealand sources.");
  }

  return {
    system,
    agentName: "Legal & Regulatory Intelligence",
    objective,
    status: flagsCount > 0 ? "limited" : "completed",
    summary: `Issue-spotting checked ${LEGAL_CHECKLIST.filter((i) => i.key !== "unknown").length} legal categories; ${flagsCount} remain unknown and ${risks.length} risk flag(s) were identified.`,
    insights,
    risks,
    unknowns,
    evidence,
    calculations: [],
    recommendations,
    dataSources: research.length > 0 ? research.map((r) => `${r.sourceName} (${r.url})`) : ["User-supplied property inputs only"],
    handoffs: [
      { to: "development", question: "Do the planning and consent constraints affect the development potential?" },
      { to: "market", question: "How do tenancy, consent and hazard restrictions affect market value and buyer pool?" },
      { to: "challenge", question: "Are any legal conclusions overstating certainty without primary documents?" },
    ],
    confidence: research.length > 0 ? "LOW" : "LOW",
    limitations: [
      "Provides legal issue-spotting and regulatory research orientation only — not legal advice.",
      "CORTEX has not inspected primary legislation, district plan rules, title or contracts.",
      `Recorded jurisdiction: ${jurisdiction}; enforceability and rules may have changed after retrieved source dates.`,
    ],
    generatedAt: new Date().toISOString(),
  };
}
