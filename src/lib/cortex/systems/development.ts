/**
 * CORTEX Development Intelligence — land, planning and project feasibility.
 */
import type { CalculationResult, DomainFinding, EvidenceRecord, PropertyFacts, ResearchSnippet } from "./types";
import { assumedInputEvidence, createId, evidenceFromResearch, makeEvidence, sanitizeExternalText, unknownEvidence } from "./evidence";
import { feasibilityFromFacts, round } from "./finance";

export function landCapacityMetric(facts: PropertyFacts): CalculationResult | null {
  if (typeof facts.landAreaSqm !== "number" || facts.landAreaSqm <= 0) return null;
  const dwellings = facts.potentialDwellings;
  const coverage = typeof facts.floorAreaSqm === "number" && facts.floorAreaSqm > 0 ? (facts.floorAreaSqm / facts.landAreaSqm) * 100 : null;
  return {
    id: createId("calc"),
    system: "development",
    title: "Site area, capacity and coverage",
    formula: "Site coverage = Floor area ÷ Land area × 100; Site area per dwelling = Land area ÷ Potential dwellings",
    inputs: {
      landAreaSqm: facts.landAreaSqm,
      floorAreaSqm: facts.floorAreaSqm ?? null,
      potentialDwellings: dwellings ?? null,
      zoning: facts.zoning ?? "unknown",
    },
    assumptions: [
      "Land area is user-supplied and not surveyed.",
      "Potential dwelling count is a user assumption; no district plan density rule has been applied by CORTEX.",
    ],
    steps: [
      { label: "Site coverage", expression: coverage !== null ? `${facts.floorAreaSqm} ÷ ${facts.landAreaSqm} × 100` : "Floor area not supplied", value: coverage !== null ? round(coverage, 2) : "N/A" },
      { label: "Area per dwelling", expression: dwellings ? `${facts.landAreaSqm} ÷ ${dwellings}` : "Potential dwellings not supplied", value: dwellings ? round(facts.landAreaSqm / dwellings, 2) : "N/A" },
    ],
    outputs: {
      siteCoveragePct: coverage !== null ? round(coverage, 2) : null,
      areaPerDwellingSqm: dwellings ? round(facts.landAreaSqm / dwellings, 2) : null,
    },
    units: { siteCoveragePct: "%", areaPerDwellingSqm: "m²" },
    evidenceLevel: "VERIFIED",
    computedAt: new Date().toISOString(),
    warnings: ["Floor-area coverage must be checked against the operative district plan (yard, recession plane, height and density rules are not modelled)."],
  };
}

export function buildDevelopmentFinding(input: {
  objective: string;
  facts: PropertyFacts;
  jurisdiction: string;
  currency: string;
  research: ResearchSnippet[];
}): DomainFinding {
  const { facts, jurisdiction, currency, research, objective } = input;
  const system = "development" as const;
  const evidence: EvidenceRecord[] = [];
  const unknowns: string[] = [];
  const risks: DomainFinding["risks"] = [];
  const insights: string[] = [];
  const recommendations: string[] = [];
  const calculations: CalculationResult[] = [];

  const capacity = landCapacityMetric(facts);
  if (capacity) calculations.push(capacity);
  else {
    unknowns.push("Land area was not supplied; site capacity and site coverage cannot be calculated.");
    evidence.push(unknownEvidence(system, "Site area unknown", jurisdiction, "Land area is required for land assessment, density and site coverage."));
  }

  if (!facts.zoning) {
    unknowns.push("Zoning / district plan designation not supplied; permitted development potential cannot be established.");
  } else {
    insights.push(`Zoning recorded as "${facts.zoning}". Permitted activities, density and overlay rules have not been independently verified against the district plan.`);
    evidence.push(assumedInputEvidence(system, `Zoning recorded as ${facts.zoning}`, jurisdiction, "Zoning is a user-supplied summary, not a verified district plan extract."));
  }

  const planningStatus = String(facts.planningStatus ?? "unknown");
  if (planningStatus === "unknown") {
    unknowns.push("Planning status not supplied — whether development is permitted, discretionary or prohibited is unknown.");
  } else if (planningStatus === "consent-required") {
    insights.push("Planning status is consent-required: resource consent timing, notification risk and conditions must be assessed.");
    risks.push({ title: "Consent required", severity: "MEDIUM", explanation: "Development or proposed activity requires resource consent.", mitigation: "Obtain a planner's feasibility opinion and pre-application guidance." });
  } else if (planningStatus === "prohibited") {
    risks.push({ title: "Activity may be prohibited", severity: "CRITICAL", explanation: "Supplied planning status indicates the intended activity may not be permitted.", mitigation: "Do not proceed without planning advice and confirmation of controls." });
  } else if (planningStatus === "permitted") {
    insights.push("Supplied planning status says permitted; this has not been verified by CORTEX.");
  }

  if (facts.hasResourceConsent === false) risks.push({ title: "Resource consent not held", severity: "HIGH", explanation: "If the activity requires consent, proceeding without it risks enforcement and delay.", mitigation: "Confirm consent status with the territorial authority." });
  if (facts.hasBuildingConsent === false) risks.push({ title: "Building consent not held", severity: "HIGH", explanation: "Consent status for existing/proposed works is unconfirmed or absent.", mitigation: "Check council property file and code compliance." });
  if (facts.easementOrEncumbrance) risks.push({ title: "Easement/encumbrance", severity: "MEDIUM", explanation: "Registered encumbrance may limit building platform or access.", mitigation: "Review title and survey plan." });

  const feasibility = feasibilityFromFacts(facts);
  if (feasibility) {
    calculations.push(feasibility.calculation);
    insights.push(
      `Feasibility model returns ${currency} ${feasibility.profit.toLocaleString()} profit (${feasibility.marginOnGdvPct}% of GDV, ${feasibility.returnOnCostPct}% return on cost) from supplied inputs.`,
    );
    if (feasibility.marginOnGdvPct < 15) {
      risks.push({ title: "Thin development margin", severity: feasibility.marginOnGdvPct < 8 ? "HIGH" : "MEDIUM", explanation: `Modelled profit margin is ${feasibility.marginOnGdvPct}% of GDV, leaving limited buffer for cost overruns.`, mitigation: "Obtain fixed-price construction quotes and stress-test costs against the contingency and finance assumptions." });
    }
    if (feasibility.maximumPurchasePrice !== null) {
      insights.push(`At the supplied target profit, maximum acquisition price is ${currency} ${feasibility.maximumPurchasePrice.toLocaleString()}.`);
    }
    evidence.push(assumedInputEvidence(system, "Feasibility built from user-supplied GDV, build cost and professional/consent/finance assumptions", jurisdiction, "All feasibility inputs were supplied by the user or assumed; none are independently verified market quotes."));
  } else {
    unknowns.push("Development feasibility cannot be calculated: gross development value (or expected sale price), acquisition price, and construction cost per m² with floor area/potential dwellings are required.");
  }

  if (!facts.constructionCostPerSqm && !facts.buildCostPerSqm) {
    unknowns.push("Construction cost per m² was not supplied; no cost estimate can be made by CORTEX.");
  }
  if (!facts.developmentMonths && !facts.holdingMonths) {
    unknowns.push("Programme duration and holding-cost period were not supplied.");
  }

  for (const snippet of research) {
    evidence.push(evidenceFromResearch(system, snippet, { jurisdiction, claim: `Approved-source planning/development context: ${snippet.title}` }));
    const clean = sanitizeExternalText(snippet.snippet, 280);
    insights.push(`Planning research (${snippet.sourceName}): ${clean.text}`);
  }

  evidence.push(makeEvidence({
    system,
    claim: "Development potential depends on verified district plan rules, site conditions and consent outcomes",
    level: "UNKNOWN",
    jurisdiction,
    explanation: "CORTEX does not have authoritative district plan or site-survey data for this property.",
    confidence: "LOW",
    limitations: ["District plan rules, overlays, height/recession planes, infrastructure capacity and geotechnical conditions were not verified."],
  }));

  recommendations.push("Verify zoning/overlays against the operative district plan and obtain a development feasibility review covering infrastructure, geotechnical and consent risk.");

  return {
    system,
    agentName: "Development Intelligence",
    objective,
    status: unknowns.length > 0 || !feasibility ? "limited" : "completed",
    summary: feasibility
      ? `Development model evaluated site capacity and feasibility at a ${feasibility.marginOnGdvPct}% profit margin, with ${unknowns.length} unresolved site constraint(s).`
      : "Site and development assessment is limited by missing zoning, site area and cost inputs.",
    insights,
    risks,
    unknowns,
    evidence,
    calculations,
    recommendations,
    dataSources: research.length > 0 ? research.map((r) => `${r.sourceName} (${r.url})`) : ["User-supplied property inputs only"],
    handoffs: [
      { to: "legal", question: "Confirm the planning, consent, title and hazard constraints that could block development." },
      { to: "financial", question: "Stress-test the development feasibility against cost overruns and financing costs." },
      { to: "market", question: "Is the assumed end-sale value or GDV supported by comparable market evidence?" },
      { to: "challenge", question: "Which development assumptions have the largest impact on the feasibility conclusion?" },
    ],
    confidence: feasibility ? "MEDIUM" : "LOW",
    limitations: [
      "Proprietary district plan and engineering data are not connected; planning conclusions are issue-spotting from user inputs and approved-source research.",
      "Feasibility is a single-point deterministic model with explicit user inputs, not a quantity surveyor's estimate.",
    ],
    generatedAt: new Date().toISOString(),
  };
}
