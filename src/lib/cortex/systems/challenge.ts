/**
 * CORTEX Challenge Intelligence — seventh adversarial reviewer.
 * Finds wrong assumptions, stress-tests conclusions and reports disagreements.
 */
import type {
  CalculationResult,
  ChallengeItem,
  ChallengeReport,
  Disagreement,
  DomainFinding,
  PropertyFacts,
} from "./types";
import {
  calculateFeasibility,
  feasibilityFromFacts,
  independentFeasibilityCheck,
  investmentNpvAndIrr,
  modelSubjectInvestmentForChallenge,
  type SubjectChallengeInput,
} from "./finance-challenge";
import { assumedInputEvidence, createId, deterministicEvidence, makeEvidence, unknownEvidence } from "./evidence";
import { modelSubjectInvestment } from "./investment";
import { decode } from "node:punycode";

export function stressTestFeasibility(facts: PropertyFacts): { calculation: CalculationResult | null; base: ReturnType<typeof calculateFeasibility> | null } {
  const base = feasibilityFromFacts(facts);
  if (!base) return { calculation: null, base: null };
  const area = facts.floorAreaSqm && facts.floorAreaSqm > 0 ? facts.floorAreaSqm : (facts.potentialDwellings ?? 1) * (facts.averageDwellingSizeSqm ?? 0);
  const buildRate = facts.constructionCostPerSqm ?? facts.buildCostPerSqm ?? 0;
  const gdv = facts.grossDevelopmentValue ?? facts.expectedSalePrice ?? 0;
  const purchase = (facts.askingPrice ?? facts.marketValue) ?? 0;
  const buildCost = buildRate * area;
  const stressInput = {
    grossDevelopmentValue: gdv,
    purchasePrice: purchase,
    buildCost: buildCost * 1.2,
    professionalFeesPct: facts.professionalFeesPct ?? 8,
    consentCost: facts.consentCost ?? 0,
    infrastructureCost: facts.infrastructureCost ?? 0,
    contingencyPct: Math.max(15, facts.contingencyPct ?? 10),
    financeCost: (facts.financeCost ?? 0) * 1.5,
    sellingCostsPct: facts.sellingCostsPct ?? 3,
    targetProfitAmount: facts.targetProfitAmount,
    targetProfitMarginPct: facts.targetProfitMarginPct,
    acquisitionCostsPct: facts.acquisitionCostsPct,
    acquisitionCostsFixed: facts.acquisitionCostsFixed,
  };
  const stressed = calculateFeasibility({ ...stressInput, grossDevelopmentValue: gdv * 0.9 });
  const stress = {
    id: createId("calc"),
    system: "challenge" as const,
    title: "Development stress test: GDV −10%, construction +20%, finance +50%, contingency ≥15%",
    formula: "Recompute feasibility under adverse assumptions",
    inputs: {
      baseProfit: base.profit,
      stressedProfit: stressed.profit,
      baseMarginPct: base.marginOnGdvPct,
      stressedMarginPct: stressed.marginOnGdvPct,
    },
    assumptions: [
      "Stress assumptions are illustrative adverse cases, not forecasts.",
      "Build cost includes a 20% overrun over the user-supplied rate; finance cost is 1.5x; contingency is floored at 15%.",
      "GDV is reduced by 10%, reflecting an adverse end-value environment.",
    ],
    steps: [
      { label: "Base profit", expression: `${gdv} − base costs`, value: base.profit },
      { label: "Stressed profit", expression: `(${gdv} × 0.9) − stressed costs`, value: stressed.profit },
      { label: "Stressed margin", expression: `${stressed.profit} ÷ (${gdv} × 0.9) × 100`, value: stressed.marginOnGdvPct },
    ],
    outputs: {
      baseProfit: base.profit,
      stressedProfit: stressed.profit,
      baseMarginPct: base.marginOnGdvPct,
      stressedMarginPct: stressed.marginOnGdvPct,
      survivesPositiveProfit: stressed.profit > 0,
    },
    units: { baseProfit: "currency", stressedProfit: "currency", baseMarginPct: "%", stressedMarginPct: "%", survivesPositiveProfit: "boolean" },
    evidenceLevel: "VERIFIED" as const,
    computedAt: new Date().toISOString(),
    warnings: stressed.profit <= 0
      ? ["The development does NOT remain profitable under the combined stress case."]
      : ["Stress case remains profitable, but other risks such as consent delay or interest-rate reset are not combined."],
  };
  return { calculation: stress, base };
}

export function buildChallengeFinding(input: {
  objective: string;
  facts: PropertyFacts;
  jurisdiction: string;
  currency: string;
  findings: DomainFinding[];
  disagreements: Disagreement[];
}): DomainFinding {
  const { facts, jurisdiction, currency, findings, disagreements } = input;
  const system = "challenge" as const;
  const items: ChallengeItem[] = [];
  const evidence = [];
  const unknowns: string[] = [];
  const calculations: CalculationResult[] = [];
  const risks: DomainFinding["risks"] = [];

  const getFinding = (id: string) => findings.find((f) => f.system === id && f.status !== "failed");

  // 1. Independent arithmetic verification of development feasibility.
  const dev = getFinding("development");
  const feasibility = feasibilityFromFacts(facts);
  if (dev && feasibility) {
    const area = facts.floorAreaSqm && facts.floorAreaSqm > 0 ? facts.floorAreaSqm : (facts.potentialDwellings ?? 1) * (facts.averageDwellingSizeSqm ?? 0);
    const buildRate = facts.constructionCostPerSqm ?? facts.buildCostPerSqm ?? 0;
    const gdv = facts.grossDevelopmentValue ?? facts.expectedSalePrice ?? 0;
    const purchase = (facts.askingPrice ?? facts.marketValue) ?? 0;
    const independent = independentFeasibilityCheck({
      grossDevelopmentValue: gdv,
      purchasePrice: purchase,
      buildCost: buildRate * area,
      professionalFeesPct: facts.professionalFeesPct ?? 8,
      consentCost: facts.consentCost ?? 0,
      infrastructureCost: facts.infrastructureCost ?? 0,
      contingencyPct: facts.contingencyPct ?? 10,
      financeCost: facts.financeCost ?? 0,
      sellingCostsPct: facts.sellingCostsPct ?? 3,
      targetProfitAmount: facts.targetProfitAmount,
      targetProfitMarginPct: facts.targetProfitMarginPct,
      acquisitionCostsPct: facts.acquisitionCostsPct,
      acquisitionCostsFixed: facts.acquisitionCostsFixed,
    });
    calculations.push({
      id: createId("calc"),
      system: "challenge",
      title: "Independent feasibility arithmetic cross-check",
      formula: "Independent line-by-line cost decomposition compared with Development model",
      inputs: { developmentProfit: feasibility.profit, independentProfit: independent.profit },
      assumptions: ["Recomputes the same supplied cost lines using a separate implementation."],
      steps: [
        { label: "Development model profit", expression: "GDV − total cost", value: feasibility.profit },
        { label: "Independent profit", expression: "GDV − Σ independent line items", value: independent.profit },
        { label: "Difference", expression: "Independent profit − Development profit", value: Math.round((independent.profit - feasibility.profit) * 100) / 100 },
      ],
      outputs: { agreesWithinTolerance: independent.agreesWithinTolerance, difference: Math.round((independent.profit - feasibility.profit) * 100) / 100 },
      units: { agreesWithinTolerance: "boolean", difference: "currency" },
      evidenceLevel: "VERIFIED",
      computedAt: new Date().toISOString(),
      warnings: independent.agreesWithinTolerance ? [] : ["Arithmetic mismatch detected between Development model and independent recalculation."],
    });
    items.push({
      id: createId("ch"),
      challengedSystem: "development",
      claim: `Development feasibility shows a profit of ${currency} ${feasibility.profit} (${feasibility.marginOnGdvPct}% of GDV).`,
      challenge: independent.agreesWithinTolerance
        ? `Arithmetic reproduced exactly (${currency} ${independent.profit}). The material challenge is to the assumptions, not the sum.`
        : `Independent recalculation returned ${currency} ${independent.profit}, differing by ${Math.round((independent.profit - feasibility.profit) * 100) / 100}.`,
      why: independent.agreesWithinTolerance
        ? "A correct calculation built on optimistic build cost, finance and no delay is still an unreliable conclusion."
        : "Arithmetic discrepancy means one model path is wrong.",
      evidence: [assumedInputEvidence("challenge", "Feasibility inputs are user-supplied estimates, not quotes", jurisdiction, `Build rate, GDV, finance and contingency assumptions are not independently verified for ${currency}.`)],
      severity: independent.agreesWithinTolerance ? "MEDIUM" : "CRITICAL",
      originalSurvives: independent.agreesWithinTolerance ? "PARTIALLY" : "NO",
      furtherInvestigation: ["Obtain fixed-price construction quotes and reasonableness-test the construction rate.", "Obtain evidence for achievable end values and absorption time.", "Model consent delay and financing cost under an actual drawdown schedule."],
    });
  }

  // 2. Challenge optimistic development assumptions even when no source data exists.
  if (dev) {
    if (facts.contingencyPct !== undefined && facts.contingencyPct < 10) {
      items.push({
        id: createId("ch"),
        challengedSystem: "development",
        claim: `Feasibility relies on ${facts.contingencyPct}% contingency.`,
        challenge: `A ${facts.contingencyPct}% contingency is thin relative to typical development uncertainty (>10%).`,
        why: "Construction cost overruns, consent conditions and infrastructure works routinely exceed low contingencies.",
        evidence: [assumedInputEvidence("challenge", "Contingency below 10% is an optimistic assumption", jurisdiction, "A 20% build-cost stress should be tested.")],
        severity: "HIGH",
        originalSurvives: "PARTIALLY",
        furtherInvestigation: ["Stress-test construction cost at +20% and confirm contingency basis."],
      });
    }
    if ((facts.financeCost ?? 0) === 0) {
      items.push({
        id: createId("ch"),
        challengedSystem: "development",
        claim: "Development feasibility includes zero finance cost.",
        challenge: "A leveraged or staged development with no finance cost is implausible unless equity-funded and explicitly stated.",
        why: "Interest, fees and holding costs materially erode developer margin.",
        evidence: [assumedInputEvidence("challenge", "Zero finance cost is an assumption requiring verification", jurisdiction, "No finance cost was supplied.")],
        severity: "HIGH",
        originalSurvives: "PARTIALLY",
        furtherInvestigation: ["Confirm funding structure and model drawdown interest and establishment fees."],
      });
    }
    if (facts.buildCostPerSqm !== undefined && facts.buildCostPerSqm > 0) {
      items.push({
        id: createId("ch"),
        challengedSystem: "development",
        claim: `Construction cost is ${facts.buildCostPerSqm}/m².`,
        challenge: "Construction cost is a single unverified rate with no evidence for specification, site conditions or contractor pricing.",
        why: "Small changes in $/m² multiply across floor area and can flip the residual profit.",
        evidence: [unknownEvidence("challenge", "No construction quote or cost-source evidence was supplied", jurisdiction, "Construction cost rate is user-input only.")],
        severity: "MEDIUM",
        originalSurvives: "UNVERIFIED",
        furtherInvestigation: ["Obtain at least a quantity surveyor's preliminary estimate or multiple builder quotes."],
      });
    }
  }

  // 3. Challenge market conclusions.
  const market = getFinding("market");
  if (market) {
    const count = facts.verifiedComparableCount ?? 0;
    if (count < 3) {
      items.push({
        id: createId("ch"),
        challengedSystem: "market",
        claim: "Market value conclusion.",
        challenge: `Only ${count} comparable(s) were stated as verified; a reliable market value conclusion requires more evidence.`,
        why: "One or two comparables cannot establish value and are likely to be selected to support a preferred price.",
        evidence: [unknownEvidence("challenge", "Market value lacks enough verified comparable evidence", jurisdiction, "Comparable set is user-supplied and fewer than three verified comparables were stated.")],
        severity: count === 0 ? "HIGH" : "MEDIUM",
        originalSurvives: "NO",
        furtherInvestigation: ["Obtain at least three truly comparable, verified sales with dates and condition adjustments."],
      });
    }
    if (facts.comparableCount && facts.comparableCount > 0 && (facts.verifiedComparableCount ?? 0) < facts.comparableCount) {
      items.push({
        id: createId("ch"),
        challengedSystem: "market",
        claim: "Comparable set is adequate.",
        challenge: `${facts.comparableCount - (facts.verifiedComparableCount ?? 0)} of ${facts.comparableCount} comparables are unverified.`,
        why: "Unverified comparables may be asking prices, stale sales or mismatched properties.",
        evidence: [assumedInputEvidence("challenge", "Mix of verified and unverified comparables", jurisdiction, "Only user-stated verification status is available.")],
        severity: "MEDIUM",
        originalSurvives: "PARTIALLY",
        furtherInvestigation: ["Verify every sale against primary transaction evidence and adjust for property differences."],
      });
    }
    if (facts.askingPrice && facts.comparableMedianPrice && facts.askingPrice > facts.comparableMedianPrice * 1.15) {
      items.push({
        id: createId("ch"),
        challengedSystem: "market",
        claim: "Asking price is market-aligned.",
        challenge: "Asking price exceeds the supplied comparable median by more than 15%.",
        why: "The subject may be overpriced unless a documented premium justification exists.",
        evidence: [assumedInputEvidence("challenge", "High asking premium vs comparable median", jurisdiction, "Premium justification was not supplied.")],
        severity: "HIGH",
        originalSurvives: "PARTIALLY",
        furtherInvestigation: ["Document why the subject warrants a premium; test with negotiation feedback."],
      });
    }
    if (facts.comparableLowPrice && facts.comparableHighPrice && facts.comparableMedianPrice && (facts.comparableHighPrice - facts.comparableLowPrice) / facts.comparableMedianPrice > 0.35) {
      items.push({
        id: createId("ch"),
        challengedSystem: "market",
        claim: "Comparables indicate a precise market value.",
        challenge: "The comparable range is very wide; a point estimate implies false precision.",
        why: "Wide dispersion means the valuation uncertainty is material.",
        evidence: [deterministicEvidence("challenge", "Comparable range exceeds 35% of median", jurisdiction, "Range was computed from supplied comparable low/high/median.")],
        severity: "MEDIUM",
        originalSurvives: "PARTIALLY",
        furtherInvestigation: ["Investigate comparables at both extremes and adjust for condition, size and location."],
      });
    }
  }

  // 4. Challenge financial yield and rent assumptions.
  const fin = getFinding("financial");
  if (fin) {
    const income = fin.calculations.find((c) => c.title.startsWith("Property income"));
    if (income) {
      const opex = Number(income.inputs.annualOperatingExpenses ?? 0);
      const vacancy = Number(income.inputs.vacancyRatePct ?? 0);
      const grossYield = Number(income.outputs.grossYieldPct ?? 0);
      const netYield = Number(income.outputs.netYieldPct ?? 0);
      if (opex === 0) {
        items.push({
          id: createId("ch"),
          challengedSystem: "financial",
          claim: `Gross yield of ${grossYield}% and net yield of ${netYield}%.`,
          challenge: "Net yield is calculated with zero operating expenses; council rates, insurance, maintenance and property management are real holding costs.",
          why: "A zero-cost assumption produces a materially overstated net yield and cash flow.",
          evidence: [assumedInputEvidence("challenge", "Operating expenses assumed zero", jurisdiction, "No annual operating expenses were supplied.")],
          severity: "HIGH",
          originalSurvives: "NO",
          furtherInvestigation: ["Supply actual or market-estimated rates, insurance, management, maintenance and vacancy costs and rerun the yield."],
        });
      }
      if (grossYield > 0 && grossYield < 3) {
        items.push({
          id: createId("ch"),
          challengedSystem: "financial",
          claim: `Gross yield of ${grossYield}% supports the investment case.`,
          challenge: "Gross yield below 3% leaves very little margin above financing and holding costs.",
          why: "Net yield is normally significantly lower after expenses; financing at typical rates could make cash flow negative.",
          evidence: [deterministicEvidence("challenge", "Low gross yield sensitivity", jurisdiction, "Computed from supplied price and annual rent.")],
          severity: "MEDIUM",
          originalSurvives: "PARTIALLY",
          furtherInvestigation: ["Test debt-service coverage at a +2 percentage point interest-rate stress."],
        });
      }
    }
    const debt = fin.calculations.find((c) => c.title.startsWith("Debt service"));
    if (debt && debt.outputs.dscr !== null && typeof debt.outputs.dscr === "number" && debt.outputs.dscr < 1.25) {
      items.push({
        id: createId("ch"),
        challengedSystem: "financial",
        claim: `DSCR is ${debt.outputs.dscr}x.`,
        challenge: "DSCR is below 1.25x, meaning modest income or rate changes can make the property unable to service debt from operations.",
        why: "A common lender covenant threshold is 1.25x; breach can trigger default or refinancing risk.",
        evidence: [deterministicEvidence("challenge", "DSCR below 1.25x threshold", jurisdiction, "Computed from supplied NOI and annual debt service.")],
        severity: "HIGH",
        originalSurvives: "NO",
        furtherInvestigation: ["Stress-test interest rate +2 percentage points, rent −10% and vacancy +5%, then assess covenant headroom."],
      });
    }
  }

  // 5. Challenge legal certainty.
  const legal = getFinding("legal");
  if (legal && legal.unknowns.length > 0) {
    items.push({
      id: createId("ch"),
      challengedSystem: "legal",
      claim: "Legal and regulatory position has been considered.",
      challenge: `${legal.unknowns.length} legal checklist item(s) remain unknown; absence of a flagged issue is not confirmation that no legal risk exists.`,
      why: "Unknown title, zoning, consent, heritage or tenancy facts can invalidate value or development plans.",
      evidence: [unknownEvidence("challenge", "Legal position requires verification of primary documents", jurisdiction, "Title, council property file and consent records were not supplied.")],
      severity: "HIGH",
      originalSurvives: "PARTIALLY",
      furtherInvestigation: ["Order title search, LIM/council property file, consents and tenancy/lease documents; obtain legal advice."],
    });
  }

  // 6. Challenge marketing assumptions.
  const marketing = getFinding("marketing");
  if (marketing) {
    if (!facts.location && !facts.suburb && !facts.city) {
      items.push({
        id: createId("ch"),
        challengedSystem: "marketing",
        claim: "Marketing positioning is actionable.",
        challenge: "Marketing positioning was produced without a verified location or property-type profile.",
        why: "Buyer/tenant pool, channel selection and pricing are location-dependent.",
        evidence: [unknownEvidence("challenge", "Marketing lacks location evidence", jurisdiction, "Suburb/city not supplied.")],
        severity: "MEDIUM",
        originalSurvives: "PARTIALLY",
        furtherInvestigation: ["Supply verified location, property type and housing configuration before committing campaign spend."],
      });
    }
  }

  // 7. Challenge investment model defaults and stress test returns.
  const inv = getFinding("investment");
  if (inv) {
    const subjectModel = modelSubjectInvestment(facts, currency);
    if (subjectModel.scenario) {
      const flows = subjectModel.scenario.annualCashFlows;
      const stressFlows = flows.map((f, i) => (i === flows.length - 1 ? f * 0.9 : f * 0.85));
      const stress = investmentNpvAndIrrForChallenge(subjectModel.scenario.initialInvestment, stressFlows, subjectModel.scenario.discountRatePct + 2);
      calculations.push(stress);
      items.push({
        id: createId("ch"),
        challengedSystem: "investment",
        claim: `Subject investment has NPV ${currency} ${subjectModel.scenario.npv} and IRR ${subjectModel.scenario.irrPct ?? "N/A"}%.`,
        challenge: `Under rent/income −15%, exit value −10% and discount rate +2 percentage points, NPV becomes ${currency} ${stress.outputs.npv} and IRR ${String(stress.outputs.irrPct ?? "N/A")}%.`,
        why: "A single-point NPV is fragile; an investment case should survive plausible adverse scenarios.",
        evidence: [assumedInputEvidence("challenge", "Investment inputs are forecasts", jurisdiction, "Rent, operating expenses, financing and exit value are user-supplied assumptions.")],
        severity: Number(stress.outputs.npv) < 0 ? "HIGH" : "MEDIUM",
        originalSurvives: Number(stress.outputs.npv) >= 0 ? "PARTIALLY" : "NO",
        furtherInvestigation: ["Validate rent and exit value with independent market evidence and verify financing costs."],
      });
    }
    if (facts.discountRatePct === undefined) {
      items.push({
        id: createId("ch"),
        challengedSystem: "investment",
        claim: "Discount rate used for NPV.",
        challenge: "The investment model defaulted to an 8% discount rate instead of using an investor-verified hurdle rate.",
        why: "NPV is highly sensitive to the discount rate; an arbitrary rate can reverse the decision.",
        evidence: [assumedInputEvidence("challenge", "Default 8% discount rate is an assumption", jurisdiction, "No discountRatePct was supplied.")],
        severity: "MEDIUM",
        originalSurvives: "PARTIALLY",
        furtherInvestigation: ["Specify the investor's required return or build a WACC from verified capital structure."],
      });
    }
  }

  // 8. Unresolved disagreements from orchestration.
  for (const disagreement of disagreements) {
    items.push({
      id: createId("ch"),
      challengedSystem: disagreement.between[0] ?? "challenge",
      claim: disagreement.positions[0]?.position ?? disagreement.topic,
      challenge: disagreement.positions.slice(1).map((p) => p.position).join(" ") || "Systems report differing positions.",
      why: "Cross-system disagreement means the final conclusion cannot be presented as settled.",
      evidence: [unknownEvidence("challenge", disagreement.topic, jurisdiction, disagreement.resolution)],
      severity: "MEDIUM",
      originalSurvives: "UNVERIFIED",
      furtherInvestigation: [disagreement.resolution],
    });
  }

  const stressCalc = stressTestFeasibility(facts);
  if (stressCalc.calculation) calculations.push(stressCalc.calculation);
  if (stressCalc.base && stressCalc.calculation && stressCalc.calculation.outputs.survivesPositiveProfit === false) {
    items.push({
      id: createId("ch"),
      challengedSystem: "development",
      claim: "Development feasibility is profitable.",
      challenge: `Under a combined stress case (GDV −10%, construction +20%, finance +50%, contingency ≥15%), profit becomes ${currency} ${stressCalc.calculation.outputs.stressedProfit} (${stressCalc.calculation.outputs.stressedMarginPct}% of GDV).`,
      why: "If profit disappears under plausible adverse conditions, the project has insufficient margin of safety.",
      evidence: [deterministicEvidence("challenge", "Stress test result", jurisdiction, "Recomputed feasibility using the stressed assumptions disclosed in the calculation.")],
      severity: "CRITICAL",
      originalSurvives: "NO",
      furtherInvestigation: ["Re-price the acquisition, obtain fixed construction pricing, and quantify financing / consent delay costs."],
    });
  }

  if (items.length === 0) {
    items.push({
      id: createId("ch"),
      challengedSystem: "challenge",
      claim: "No material weakness identified.",
      challenge: "This does not establish that assumptions are correct; no testable inputs were supplied to challenge.",
      why: "Absence of detected assumptions is not evidence of quality.",
      evidence: [unknownEvidence("challenge", "No substantive facts supplied for adversarial review", jurisdiction, "Challenge confidence is low because there is nothing to test.")],
      severity: "MEDIUM",
      originalSurvives: "UNVERIFIED",
      furtherInvestigation: ["Supply full financial, market, planning and legal inputs to enable substantive review."],
    });
  }

  const highestSeverity = items.some((i) => i.severity === "CRITICAL")
    ? "CRITICAL"
    : items.some((i) => i.severity === "HIGH")
      ? "HIGH"
      : items.some((i) => i.severity === "MEDIUM")
        ? "MEDIUM"
        : "LOW";
  const unresolved = items.filter((i) => i.originalSurvives === "NO" || i.originalSurvives === "UNVERIFIED").length;
  const challengeReport: ChallengeReport = {
    items,
    alternativeConclusion:
      unresolved > 0
        ? "The original conclusions do not fully survive adversarial review. Treat the underwriting as conditional and resolve the listed weaknesses before committing capital."
        : "The original conclusions survive the arithmetic and stress checks performed, subject to the remaining assumption and evidence limitations.",
    unresolvedConflicts: unresolved,
    independentChecks: calculations.filter((c) => c.title.includes("Independent") || c.title.includes("stress") || c.title.includes("Stress") || c.title.includes("Discount")),
  };

  if (items.some((i) => i.severity === "CRITICAL" || i.severity === "HIGH")) {
    risks.push({ title: "Challenge identified high-severity weaknesses", severity: highestSeverity, explanation: `${items.filter((i) => i.severity === "HIGH" || i.severity === "CRITICAL").length} challenge item(s) rate HIGH or CRITICAL.`, mitigation: "Resolve before relying on the investment or development conclusion." });
  }

  return {
    system,
    agentName: "Challenge Intelligence",
    objective: input.objective,
    status: "completed",
    summary: `Adversarial review produced ${items.length} challenge item(s); ${unresolved} conclusion(s) failed to survive verification. Highest severity: ${highestSeverity}.`,
    insights: items.map((i) => `${i.severity}: ${i.challenge}`),
    risks,
    unknowns: unresolved > 0 ? [`${unresolved} challenged conclusion(s) remain unresolved or unverified.`] : [],
    evidence: [
      ...evidence,
      ...items.flatMap((i) => i.evidence),
      makeEvidence({
        system,
        claim: "Challenge review identifies weaknesses but does not replace due diligence.",
        level: "VERIFIED",
        jurisdiction,
        explanation: "All challenge logic above is deterministic and derived from supplied inputs; no new market evidence was acquired.",
        confidence: "MEDIUM",
        limitations: ["Adversarial review is bounded by the completeness and honesty of the inputs supplied."],
      }),
    ],
    calculations,
    recommendations: items.flatMap((i) => i.furtherInvestigation),
    dataSources: ["Independent deterministic recalculations", "Structured findings from systems " + findings.map((f) => f.system).join(", ")],
    handoffs: [{ to: "investment", question: "Re-underwrite the recommendation after resolving CRITICAL and HIGH challenge items." }],
    confidence: "HIGH",
    limitations: ["Challenge is a deterministic adversarial test of the inputs and assumptions supplied; it cannot detect unstated constraints unless data is provided."],
    generatedAt: new Date().toISOString(),
    ...( { } as Record<string, never>),
  };
}

/** Local helper kept here so Challenge stress does not mutate Investment model objects. */
function investmentNpvAndIrrForChallenge(initial: number, flows: number[], rate: number): CalculationResult {
  // Reuse calculation engine imported via finance-challenge wrapper.
  return investmentNpvAndIrrForChallengeRaw(initial, flows, rate);
}

import { investmentNpvAndIrr as investmentNpvAndIrrForChallengeRaw } from "./finance";
