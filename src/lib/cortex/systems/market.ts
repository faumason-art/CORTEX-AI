/**
 * CORTEX Market Intelligence — deterministic market appraisal.
 */
import type { CalculationResult, DomainFinding, EvidenceRecord, PropertyFacts, ResearchSnippet } from "./types";
import { assumedInputEvidence, createId, deterministicEvidence, evidenceFromResearch, makeEvidence, sanitizeExternalText, unknownEvidence } from "./evidence";
import { round } from "./finance";

export function calculateMarketMetrics(facts: PropertyFacts, currency = "NZD"): CalculationResult[] {
  const results: CalculationResult[] = [];
  if (
    typeof facts.comparableMedianPrice === "number" &&
    typeof facts.comparableCount === "number" &&
    facts.comparableCount > 0
  ) {
    const price = facts.marketValue ?? facts.askingPrice;
    const diff = price ? round(((price - facts.comparableMedianPrice) / facts.comparableMedianPrice) * 100, 2) : null;
    const verifiedRatio = round(((facts.verifiedComparableCount ?? 0) / facts.comparableCount) * 100, 2);
    const rangeSpread =
      facts.comparableLowPrice && facts.comparableHighPrice
        ? round(((facts.comparableHighPrice - facts.comparableLowPrice) / facts.comparableMedianPrice) * 100, 2)
        : null;
    results.push({
      id: createId("calc"),
      system: "market",
      title: "Comparable evidence strength and asking-price positioning",
      formula: "Price premium/discount = (Subject − Comparable median) ÷ Comparable median; Verified ratio = verified comparables ÷ total; Range spread = (High − Low) ÷ Median",
      inputs: {
        comparableMedianPrice: facts.comparableMedianPrice,
        comparableCount: facts.comparableCount,
        verifiedComparableCount: facts.verifiedComparableCount ?? 0,
        askedOrValue: price ?? null,
      },
      assumptions: [
        "Comparable data are user-supplied; CORTEX has not independently inspected sales records.",
        "Verified comparables are those the user states are confirmed against a primary source.",
      ],
      steps: [
        { label: "Premium/discount to median", expression: price ? `(${price} − ${facts.comparableMedianPrice}) ÷ ${facts.comparableMedianPrice} × 100` : "No subject price", value: diff ?? "N/A" },
        { label: "Verification ratio", expression: `${facts.verifiedComparableCount ?? 0} ÷ ${facts.comparableCount} × 100`, value: verifiedRatio },
        { label: "Comparable range spread", expression: rangeSpread !== null ? `Range ÷ median × 100` : "Low/high not supplied", value: rangeSpread ?? "N/A" },
      ],
      outputs: { priceDifferencePct: diff, verifiedRatioPct: verifiedRatio, rangeSpreadPct: rangeSpread },
      units: { priceDifferencePct: "%", verifiedRatioPct: "%", rangeSpreadPct: "%" },
      evidenceLevel: "VERIFIED",
      computedAt: new Date().toISOString(),
      warnings: [
        ...((facts.verifiedComparableCount ?? 0) < 3 ? ["Fewer than 3 verified comparables: market value is INDICATIVE at best."] : []),
        ...(rangeSpread !== null && rangeSpread > 35 ? ["Comparable range is unusually wide (>35% of median)."] : []),
      ],
    });
  }

  if (
    typeof facts.rentalComparableWeeklyRent === "number" &&
    typeof facts.weeklyRent === "number" &&
    facts.rentalComparableWeeklyRent > 0
  ) {
    const diff = round(((facts.weeklyRent - facts.rentalComparableWeeklyRent) / facts.rentalComparableWeeklyRent) * 100, 2);
    results.push({
      id: createId("calc"),
      system: "market",
      title: "Rental positioning against comparables",
      formula: "Rent difference = (Subject weekly rent − Comparable rent) ÷ Comparable rent × 100",
      inputs: {
        weeklyRent: facts.weeklyRent,
        rentalComparableWeeklyRent: facts.rentalComparableWeeklyRent,
        rentalComparableCount: facts.rentalComparableCount ?? 0,
      },
      assumptions: ["Comparable rents are user-supplied point estimates and may not be on identical terms (furnishing, lease length, inclusions)."],
      steps: [
        { label: "Rent premium/discount", expression: `(${facts.weeklyRent} − ${facts.rentalComparableWeeklyRent}) ÷ ${facts.rentalComparableWeeklyRent} × 100`, value: diff },
      ],
      outputs: { rentDifferencePct: diff },
      units: { rentDifferencePct: "%" },
      evidenceLevel: "VERIFIED",
      computedAt: new Date().toISOString(),
      warnings: (facts.rentalComparableCount ?? 0) < 3 ? ["Rental comparable count below 3 — rent evidence is INDICATIVE."] : [],
    });
  }

  if (
    typeof facts.comparableMedianPrice === "number" &&
    facts.comparableMedianPrice > 0 &&
    typeof facts.annualRent === "number" ||
    typeof facts.weeklyRent === "number"
  ) {
    const price = facts.marketValue ?? facts.askingPrice;
    const rent = facts.annualRent ?? (typeof facts.weeklyRent === "number" ? facts.weeklyRent * 52 : null);
    if (price && price > 0 && rent) {
      results.push({
        id: createId("calc"),
        system: "market",
        title: "Yield implied by market rent",
        formula: "Implied gross yield = Annual market rent ÷ Price",
        inputs: { price, annualRent: round(rent, 2), currency },
        assumptions: ["Uses observed/expected market rent, not actual tenanted rent."],
        steps: [{ label: "Implied gross yield", expression: `${round(rent)} ÷ ${price} × 100`, value: round((rent / price) * 100, 2) }],
        outputs: { impliedGrossYieldPct: round((rent / price) * 100, 2) },
        units: { impliedGrossYieldPct: "%" },
        evidenceLevel: "VERIFIED",
        computedAt: new Date().toISOString(),
        warnings: [],
      });
    }
  }
  return results;
}

export function buildMarketFinding(input: {
  objective: string;
  facts: PropertyFacts;
  jurisdiction: string;
  currency: string;
  research: ResearchSnippet[];
}): DomainFinding {
  const { facts, jurisdiction, currency, research, objective } = input;
  const evidence: EvidenceRecord[] = [];
  const unknowns: string[] = [];
  const insights: string[] = [];
  const risks: DomainFinding["risks"] = [];
  const recommendations: string[] = [];
  const calculations = calculateMarketMetrics(facts, currency);

  if (facts.comparableCount) {
    evidence.push(assumedInputEvidence("market", `${facts.comparableCount} comparables supplied with median ${facts.comparableMedianPrice ?? "unknown"}`, jurisdiction, "Comparable set was provided by the user, not independently verified sales data."));
  } else {
    unknowns.push("No comparable sales data supplied; no market value estimate can be made.");
    evidence.push(unknownEvidence("market", "Market value cannot be established without local comparable evidence", jurisdiction, "No primary sales evidence was supplied and no live market data source was available."));
    recommendations.push("Obtain a local sales-evidence pack (recent verified sales, property characteristics, sale dates) before making a pricing decision.");
  }

  if (facts.askingPrice && facts.marketValue) {
    const gap = round(((facts.askingPrice - facts.marketValue) / facts.marketValue) * 100, 2);
    insights.push(`Asking price is ${gap >= 0 ? "above" : "below"} the stated market value by ${Math.abs(gap)}%.`);
    if (gap > 10) risks.push({ title: "Asking price above stated value", severity: "HIGH", explanation: `Asking price exceeds the supplied market value by ${gap}%.`, mitigation: "Test against verified comparables and negotiation leverage." });
  }

  if (facts.daysOnMarket !== undefined) {
    insights.push(`Property reported at ${facts.daysOnMarket} days on market${facts.daysOnMarket > 60 ? " — consistent with weak demand or mispricing" : ""}.`);
  }

  const comparableEvidence = facts.verifiedComparableCount ?? 0;
  const marketEvidenceStrength = comparableEvidence >= 3 ? "INDICATIVE" : "UNKNOWN";
  if (comparableEvidence >= 3) {
    evidence.push(makeEvidence({
      system: "market",
      claim: "Market value is supported by at least three verified comparables (user-attested).",
      level: "INDICATIVE",
      jurisdiction,
      explanation: "User-supplied comparable count supports an indicative value; independent verification is still required.",
      confidence: "MEDIUM",
      limitations: ["Comparable quality, exact sale dates and condition adjustments are unverified."],
    }));
  }

  for (const snippet of research) {
    evidence.push(evidenceFromResearch("market", snippet, { jurisdiction, claim: `Approved-source market context: ${snippet.title}` }));
    const clean = sanitizeExternalText(snippet.snippet, 300);
    if (clean.text) insights.push(`Research (${snippet.sourceName}): ${clean.text}`);
  }

  if (typeof facts.populationGrowthPct === "number") {
    insights.push(`User-supplied population growth: ${facts.populationGrowthPct}% — verify whether this is regional or suburb-level and its period.`);
  }

  if (insights.length === 0) {
    insights.push("No market-direction evidence was available; treat any market view as an open question rather than a conclusion.");
  }

  return {
    system: "market",
    agentName: "Market Intelligence",
    objective,
    status: unknowns.length > 0 ? "limited" : "completed",
    summary:
      unknowns.length > 0
        ? "Market appraisal is incomplete because essential primary market evidence was not supplied."
        : `Market appraisal assessed ${facts.comparableCount ?? 0} comparables with user-supplied inputs and ${research.length} approved-source research item(s).`,
    insights,
    risks,
    unknowns,
    evidence,
    calculations,
    recommendations,
    dataSources: research.length > 0 ? research.map((r) => `${r.sourceName} (${r.url})`) : ["User-supplied property inputs only"],
    handoffs: [
      { to: "financial", question: "Validate the valuation and rent assumptions against cash-flow and yield calculations." },
      { to: "challenge", question: "Is the market evidence strong enough to support the valuation conclusion?" },
    ],
    confidence: comparableEvidence >= 3 && research.length > 0 ? "MEDIUM" : "LOW",
    limitations: ["No direct access to paid MLS or council valuation databases was configured; market evidence depends on user inputs and approved-source research."],
    generatedAt: new Date().toISOString(),
    ...(marketEvidenceStrength === "UNKNOWN" && comparableEvidence === 0 ? {} : {}),
  };
}
