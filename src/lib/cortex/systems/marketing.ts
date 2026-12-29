/**
 * CORTEX Marketing Intelligence — buyer/tenant positioning and campaign planning.
 * Never invents audience volumes, enquiry rates or advertising results.
 */
import type { CalculationResult, DomainFinding, EvidenceRecord, PropertyFacts, ResearchSnippet } from "./types";
import { assumedInputEvidence, createId, evidenceFromResearch, sanitizeExternalText, unknownEvidence } from "./evidence";
import { annualRentFromFacts, round } from "./finance";

export function marketingMetrics(facts: PropertyFacts, currency = "NZD"): CalculationResult[] {
  const results: CalculationResult[] = [];
  const rent = annualRentFromFacts(facts);
  if (typeof facts.weeklyRent === "number" && facts.weeklyRent > 0) {
    const requiredIncome = round((facts.weeklyRent * 52) / 0.3, 2);
    results.push({
      id: createId("calc"),
      system: "marketing",
      title: "Tenant affordability screen (30% rent-to-income benchmark)",
      formula: "Required annual household income = Annual rent ÷ 0.30",
      inputs: { weeklyRent: facts.weeklyRent, annualRent: round(facts.weeklyRent * 52, 2), rentToIncomeRule: 0.3 },
      assumptions: [
        "Uses a 30% gross rent-to-income benchmark as a marketing screen, not a lender or tenancy eligibility test.",
        "Household size, income source and market convention vary; validate against local letting practice.",
      ],
      steps: [
        { label: "Annual rent", expression: `${facts.weeklyRent} × 52`, value: round(facts.weeklyRent * 52, 2) },
        { label: "Required household income", expression: `${round(facts.weeklyRent * 52, 2)} ÷ 0.30`, value: requiredIncome },
      ],
      outputs: { annualRent: round(facts.weeklyRent * 52, 2), requiredHouseholdIncome: requiredIncome },
      units: { annualRent: currency, requiredHouseholdIncome: currency },
      evidenceLevel: "VERIFIED",
      computedAt: new Date().toISOString(),
      warnings: ["A single 30% benchmark may exclude tenants in high-cost markets or larger households; use as a directional screen."],
    });
  }

  const price = facts.askingPrice ?? facts.marketValue;
  if (typeof price === "number" && price > 0) {
    const deposit20 = round(price * 0.2, 2);
    results.push({
      id: createId("calc"),
      system: "marketing",
      title: "Buyer entry hurdle (20% illustrative deposit)",
      formula: "Indicative deposit = Price × 20%; Loan required = Price × 80%",
      inputs: { price, depositPct: 20, currency },
      assumptions: ["20% is an illustrative deposit benchmark; actual LVR limits depend on lender, buyer circumstances and jurisdiction."],
      steps: [
        { label: "Indicative deposit", expression: `${price} × 20%`, value: deposit20 },
        { label: "Illustrative loan", expression: `${price} × 80%`, value: round(price * 0.8, 2) },
      ],
      outputs: { indicativeDeposit: deposit20, illustrativeLoan: round(price * 0.8, 2) },
      units: { indicativeDeposit: currency, illustrativeLoan: currency },
      evidenceLevel: "VERIFIED",
      computedAt: new Date().toISOString(),
      warnings: [],
    });
  }

  if (typeof rent === "number" && rent > 0 && typeof facts.askingPrice === "number" && facts.askingPrice > 0) {
    const rentPerSqm = facts.floorAreaSqm && facts.floorAreaSqm > 0 ? round(rent / facts.floorAreaSqm, 2) : null;
    const pricePerSqm = facts.floorAreaSqm && facts.floorAreaSqm > 0 ? round(facts.askingPrice / facts.floorAreaSqm, 2) : null;
    results.push({
      id: createId("calc"),
      system: "marketing",
      title: "Campaign unit-value framing",
      formula: "Rent per m² = Annual rent ÷ Floor area; Price per m² = Price ÷ Floor area",
      inputs: { annualRent: rent, floorAreaSqm: facts.floorAreaSqm ?? null, price: facts.askingPrice },
      assumptions: ["Floor area must be verified against marketing measurements; rounding can materially affect $/m² claims."],
      steps: [
        ...(rentPerSqm !== null ? [{ label: "Rent per m²", expression: `${round(rent, 2)} ÷ ${facts.floorAreaSqm}`, value: rentPerSqm }] : []),
        ...(pricePerSqm !== null ? [{ label: "Price per m²", expression: `${facts.askingPrice} ÷ ${facts.floorAreaSqm}`, value: pricePerSqm }] : []),
      ],
      outputs: { rentPerSqm, pricePerSqm },
      units: { rentPerSqm: `${currency}/m²/year`, pricePerSqm: `${currency}/m²` },
      evidenceLevel: "VERIFIED",
      computedAt: new Date().toISOString(),
      warnings: facts.floorAreaSqm === undefined ? ["Floor area not supplied — $/m² metrics unavailable."] : [],
    });
  }
  return results;
}

export function buildMarketingFinding(input: {
  objective: string;
  facts: PropertyFacts;
  jurisdiction: string;
  currency: string;
  research: ResearchSnippet[];
}): DomainFinding {
  const { facts, jurisdiction, currency, research, objective } = input;
  const system = "marketing" as const;
  const evidence: EvidenceRecord[] = [];
  const unknowns: string[] = [];
  const insights: string[] = [];
  const risks: DomainFinding["risks"] = [];
  const recommendations: string[] = [];
  const calculations = marketingMetrics(facts, currency);

  const propertyType = facts.propertyType ?? "unknown";
  const isCommercial = ["commercial", "mixed-use", "industrial"].includes(propertyType);
  const isDevelopment = facts.isVacantLand || facts.planningStatus === "consent-required" || Boolean(facts.potentialDwellings);
  const tenure = facts.tenancyType ?? "unknown";
  const strategy = facts.isVacantLand || Boolean(facts.potentialDwellings) ? "development-sale" : tenure === "tenancy" || tenure === "lease" ? "investment-hold" : "owner-occupier-or-investor";

  insights.push(`Likely go-to-market track: ${strategy}. Offered track: ${isCommercial ? "commercial/tenant or investor" : "residential"}, property type recorded as ${propertyType}.`);
  if (isCommercial) insights.push("Commercial marketing should present lease profile, rent review mechanism, tenant covenant strength and vacancy risk; these are mostly unknown unless supplied.");
  if (isDevelopment) insights.push("Development-site marketing should evidence the consent pathway and achievable yield with planner/architect drawings, not unverified works-and-areas promises.");

  if (!facts.propertyType) {
    unknowns.push("Property type not supplied — target buyer/tenant segmentation cannot be narrowed.");
  }
  if (!facts.weeklyRent && !facts.annualRent && tenure !== "owner-occupied") {
    unknowns.push("Expected or current rent not supplied — tenant demand/affordability positioning cannot be calculated.");
  }
  if (!facts.bedrooms && !facts.floorAreaSqm) {
    unknowns.push("Bedroom count and floor area not supplied — target household/occupier profile is incomplete.");
  }
  if (!facts.suburb && !facts.city) {
    unknowns.push("Location not supplied — local channel selection and audience targeting cannot be verified.");
  }

  if (facts.daysOnMarket !== undefined && facts.daysOnMarket > 60) {
    risks.push({ title: "Extended days on market", severity: facts.daysOnMarket > 120 ? "HIGH" : "MEDIUM", explanation: `At ${facts.daysOnMarket} days on market, stale listing and pricing signal may suppress enquiry.`, mitigation: "Refresh creative, confirm pricing against verified comparables, and test an adjusted marketing strategy." });
    insights.push("Re-launch recommendation: the observed days-on-market suggests campaign fatigue; a new launch window and verified pricing evidence are likely needed.");
  }
  if (facts.vacancyRatePct !== undefined && facts.vacancyRatePct > 10) {
    risks.push({ title: "High vacancy assumption", severity: "MEDIUM", explanation: `Assumed vacancy of ${facts.vacancyRatePct}% weakens the tenant-attraction case.`, mitigation: "Validate vacancy assumptions and consider rent incentives or a tenant-fit campaign." });
  }
  if (typeof facts.weeklyRent === "number" && typeof facts.rentalComparableWeeklyRent === "number" && facts.weeklyRent > facts.rentalComparableWeeklyRent * 1.1) {
    risks.push({ title: "Rent above rental comparables", severity: "MEDIUM", explanation: "Asking rent exceeds the supplied rental comparable by more than 10%.", mitigation: "Validate inclusions/condition or moderate rent to reduce vacancy duration." });
  }

  evidence.push(assumedInputEvidence(system, "Buyer/tenant profile assumes an owner-occupier or investor market without psychographic research", jurisdiction, "Segmentation is derived from property inputs; no consumer survey or listing-platform audience data was accessed."));
  for (const snippet of research) {
    evidence.push(evidenceFromResearch(system, snippet, { jurisdiction, claim: `Approved-source marketing/tenancy context: ${snippet.title}` }));
    insights.push(`Research (${snippet.sourceName}): ${sanitizeExternalText(snippet.snippet, 260).text}`);
  }
  if (unknowns.length > 0) {
    evidence.push(unknownEvidence(system, "Marketing segmentation has incomplete inputs", jurisdiction, `${unknowns.length} marketing input(s) missing.`));
  }

  recommendations.push("Confirm location, property type, verified floor/bedroom details, rent and vacancy expectations before approving a campaign budget or forecasts.");
  recommendations.push("Do not publish unverified consents, floor areas, school zones or return claims in marketing material.");
  if (isDevelopment) recommendations.push("Commission planning-prepared development visuals and a consent roadmap before taking the site to market.");
  if (isCommercial) recommendations.push("Prepare a tenant-focused information memorandum with lease, outgoings and occupancy evidence.");

  return {
    system,
    agentName: "Marketing Intelligence",
    objective,
    status: unknowns.length > 0 ? "limited" : "completed",
    summary: `Marketing analysis identified a ${strategy} positioning strategy with ${calculations.length} supporting metric(s) and ${unknowns.length} missing input(s). No audience size, click rate or conversion forecast was invented.`,
    insights,
    risks,
    unknowns,
    evidence,
    calculations,
    recommendations,
    dataSources: research.length > 0 ? research.map((r) => `${r.sourceName} (${r.url})`) : ["User-supplied property inputs only"],
    handoffs: [
      { to: "market", question: "Does the marketing positioning match current market demand and rental and sales evidence?" },
      { to: "challenge", question: "Are any buyer/tenant or campaign claims unsupported by evidence?" },
      { to: "financial", question: "Test whether marketing and letting incentives are reflected in the cash flow." },
    ],
    confidence: calculations.length > 0 && unknowns.length < 2 ? "MEDIUM" : "LOW",
    limitations: [
      "No live advertising, listing or demographic-data integration is connected; performance forecasts are intentionally not forecast.",
      "Audience and channel recommendations are strategic heuristics, not guaranteed results.",
    ],
    generatedAt: new Date().toISOString(),
  };
}
