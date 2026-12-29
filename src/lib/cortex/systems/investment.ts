/**
 * CORTEX Investment Intelligence — combines outputs from the other systems,
 * compares opportunities with transparent criteria and produces investment reports.
 */
import type {
  CalculationResult,
  Disagreement,
  DomainFinding,
  EvidenceRecord,
  InvestigationInput,
  PropertyFacts,
} from "./types";
import {
  analysePropertyIncome,
  annualRentFromFacts,
  effectiveGrossIncome,
  investmentNpvAndIrr,
  round,
} from "./finance";
import { assumedInputEvidence, createId, deterministicEvidence, makeEvidence, unknownEvidence } from "./evidence";

export interface InvestmentScenario {
  id: string;
  name: string;
  initialInvestment: number;
  annualCashFlows: number[];
  discountRatePct: number;
  npv: number;
  irrPct: number | null;
  roiPct: number;
  score: number;
  annualOperatingCashFlow?: number;
  netExitProceeds?: number;
  assumptions: string[];
  source: "subject" | "alternative";
}

function scoreScenario(input: {
  npv: number;
  irrPct: number | null;
  initialInvestment: number;
  discountRatePct: number;
  risks: number;
}): number {
  // Transparent, bounded 0–100 heuristic. Not a substitute for investor judgement.
  const irrComponent = input.irrPct === null ? 0 : Math.max(0, Math.min(100, ((input.irrPct - input.discountRatePct) / 15) * 100));
  const npvComponent = input.initialInvestment > 0 ? Math.max(0, Math.min(100, (input.npv / input.initialInvestment) * 100)) : 0;
  const riskPenalty = Math.min(40, input.risks * 8);
  const raw = 0.5 * irrComponent + 0.5 * npvComponent - riskPenalty;
  return round(Math.max(0, Math.min(100, raw)), 1);
}

export function modelSubjectInvestment(
  facts: PropertyFacts,
  currency = "NZD",
): { scenario: InvestmentScenario | null; calculations: CalculationResult[]; missing: string[] } {
  const calculations: CalculationResult[] = [];
  const missing: string[] = [];
  const price = facts.askingPrice ?? facts.marketValue;
  const rent = annualRentFromFacts(facts);
  if (!price || price <= 0) missing.push("Acquisition price is required for an investment return model.");
  if (!rent) missing.push("Annual or weekly rent is required for a hold investment model.");
  if (missing.length > 0 || !price || !rent) return { scenario: null, calculations, missing };

  const acquisitionCosts = price * ((facts.acquisitionCostsPct ?? 0) / 100) + (facts.acquisitionCostsFixed ?? 0);
  const loanAmount = typeof facts.loanAmount === "number" && facts.loanAmount > 0 ? facts.loanAmount : 0;
  const initialInvestment = round(price + acquisitionCosts - loanAmount, 2);
  const annualDebtService =
    facts.loanAmount && facts.interestRatePct
      ? facts.interestOnly
        ? facts.loanAmount * (facts.interestRatePct / 100)
        : (() => {
            const rate = facts.interestRatePct / 100 / 12;
            const months = (facts.loanTermYears ?? 25) * 12;
            return rate > 0 ? ((facts.loanAmount * rate) / (1 - (1 + rate) ** -months)) * 12 : facts.loanAmount / (months / 12);
          })()
      : 0;
  const egi = effectiveGrossIncome(rent, facts.vacancyRatePct ?? 0);
  const annualOperatingCashFlow = round(egi - (facts.annualOperatingExpenses ?? 0) - annualDebtService, 2);
  const holdYears = facts.holdingMonths ? Math.max(1, Math.round(facts.holdingMonths / 12)) : 5;
  const exitGross = facts.expectedSalePrice ?? facts.marketValue ?? price;
  const sellingCosts = exitGross * ((facts.sellingCostsPct ?? 0) / 100);
  const loanBalance = loanAmount; // conservative: assumes interest-only balance unless amortisation explicitly modelled
  const netExitProceeds = round(exitGross - sellingCosts - loanBalance, 2);
  const flows = Array.from({ length: holdYears }, () => annualOperatingCashFlow);
  flows[holdYears - 1] = round(flows[holdYears - 1] + netExitProceeds, 2);
  const discountRate = facts.discountRatePct ?? 8;
  const model = investmentNpvAndIrr(initialInvestment, flows, discountRate, "investment");
  calculations.push(model);

  const income = analysePropertyIncome(facts, currency);
  for (const item of income) calculations.push({ ...item, system: "investment", id: createId("calc") });

  const warnings = [
    ...(loanAmount > 0
      ? [
          "Levered equity model: initial investment is purchase price plus acquisition costs less the supplied loan amount; annual cash flows are after debt service and exit cash flow repays the full loan balance. Amortisation of the loan balance over the hold period is not modelled.",
        ]
      : []),
    ...(initialInvestment <= 0 ? ["Initial equity is zero or negative: the supplied loan amount is equal to or greater than the acquisition cost; verify financing assumptions."] : []),
    ...(annualDebtService === 0 ? ["No financing cost included — this is an unlevered model."] : []),
    ...(facts.discountRatePct === undefined ? ["Discount rate defaulted to 8% because none was supplied."] : []),
    ...(facts.annualOperatingExpenses === undefined ? ["Operating expenses were not supplied; set to zero."] : []),
  ];
  model.warnings = [...model.warnings, ...warnings];
  model.assumptions = [...model.assumptions, `Hold period ${holdYears} year(s); exit price ${exitGross}; selling costs ${facts.sellingCostsPct ?? 0}% of exit price.`];

  const riskPenalty = (facts.vacancyRatePct !== undefined ? 1 : 0) + (facts.loanAmount ? 1 : 0) + (facts.comparableCount !== undefined && (facts.verifiedComparableCount ?? 0) < 3 ? 1 : 0);
  return {
    scenario: {
      id: "subject",
      name: facts.address ? `Subject property — ${facts.address}` : "Subject property",
      initialInvestment,
      annualCashFlows: flows,
      annualOperatingCashFlow,
      netExitProceeds,
      discountRatePct: discountRate,
      npv: Number(model.outputs.npv),
      irrPct: typeof model.outputs.irrPct === "number" ? model.outputs.irrPct : null,
      roiPct: Number(model.outputs.roiPct),
      score: scoreScenario({ npv: Number(model.outputs.npv), irrPct: typeof model.outputs.irrPct === "number" ? model.outputs.irrPct : null, initialInvestment, discountRatePct: discountRate, risks: riskPenalty }),
      assumptions: model.assumptions,
      source: "subject",
    },
    calculations,
    missing: [],
  };
}

export function modelAlternatives(facts: PropertyFacts): InvestmentScenario[] {
  return (facts.alternatives ?? []).map((alt, idx) => {
    const rate = alt.discountRatePct ?? 8;
    const years = Math.max(1, alt.holdYears ?? 5);
    const annual = round(effectiveGrossIncome(alt.annualRent ?? 0, 0) - (alt.annualOperatingExpenses ?? 0), 2);
    const flows = Array.from({ length: years }, () => annual);
    const growth = alt.growthRatePct ?? 0;
    const exit = round(alt.price * (1 + growth / 100) ** years, 2);
    flows[years - 1] = round(flows[years - 1] + exit, 2);
    const model = investmentNpvAndIrr(alt.price, flows, rate, "investment");
    const irrPct = typeof model.outputs.irrPct === "number" ? model.outputs.irrPct : null;
    return {
      id: `alternative_${idx + 1}`,
      name: alt.name || `Alternative ${idx + 1}`,
      initialInvestment: alt.price,
      annualCashFlows: flows,
      discountRatePct: rate,
      npv: Number(model.outputs.npv),
      irrPct,
      roiPct: Number(model.outputs.roiPct),
      score: scoreScenario({ npv: Number(model.outputs.npv), irrPct, initialInvestment: alt.price, discountRatePct: rate, risks: 0 }),
      assumptions: [
        "Alternative is user-supplied; CORTEX has not verified price, rent, expenses or growth.",
        `Hold ${years} year(s), growth ${growth}% p.a., discount rate ${rate}%.`,
      ],
      source: "alternative",
    };
  });
}

export function compareInvestments(facts: PropertyFacts, currency = "NZD"): {
  ranking: InvestmentScenario[];
  subject: InvestmentScenario | null;
  calculations: CalculationResult[];
  missing: string[];
  disagreements: Disagreement[];
} {
  const { scenario: subject, calculations, missing } = modelSubjectInvestment(facts, currency);
  const alternatives = modelAlternatives(facts);
  const all = [...(subject ? [subject] : []), ...alternatives].sort((a, b) => b.score - a.score || b.npv - a.npv);
  const disagreements: Disagreement[] = [];
  if (subject && alternatives.length > 0) {
    const bestAltNpv = Math.max(...alternatives.map((a) => a.npv));
    const bestAltIrr = Math.max(...alternatives.map((a) => a.irrPct ?? -Infinity));
    if (subject.npv > bestAltNpv && (subject.irrPct ?? -Infinity) < bestAltIrr) {
      disagreements.push({
        id: createId("dis"),
        between: ["investment"],
        topic: "NPV versus IRR ranking",
        positions: [
          { system: "investment", position: `Subject has higher NPV (${subject.npv}) than alternatives.` },
          { system: "investment", position: `An alternative has higher IRR (${bestAltIrr}%) than the subject (${subject.irrPct}%).` },
        ],
        resolution:
          "NPV and IRR disagree because of scale and timing. For absolute value creation under a fixed discount rate, prefer NPV; confirm the investor's capital constraint and reinvestment assumption before choosing.",
        status: "UNRESOLVED",
      });
    }
  }
  return { ranking: all, subject, calculations, missing, disagreements };
}

export function buildInvestmentFinding(input: {
  objective: string;
  facts: PropertyFacts;
  jurisdiction: string;
  currency: string;
  priorFindings: DomainFinding[];
  selectedSystems: string[];
}): DomainFinding {
  const { facts, jurisdiction, currency, objective, priorFindings } = input;
  const system = "investment" as const;
  const evidence: EvidenceRecord[] = [];
  const unknowns: string[] = [];
  const insights: string[] = [];
  const risks: DomainFinding["risks"] = [];
  const recommendations: string[] = [];
  const { ranking, subject, calculations, missing } = compareInvestments(facts, currency);
  unknowns.push(...missing);

  const systemic = priorFindings.filter((f) => f.system !== "investment" && f.system !== "challenge");
  const completed = systemic.filter((f) => f.status !== "failed").length;
  insights.push(`Investment view combines ${completed} specialist system(s): ${systemic.map((f) => f.agentName).join(", ") || "none yet"}.`);
  for (const finding of systemic) {
    const highUnknowns = finding.unknowns.length;
    for (const risk of finding.risks.slice(0, 3)) {
      risks.push({ ...risk, title: `${finding.agentName}: ${risk.title}` });
    }
    if (highUnknowns > 0) {
      insights.push(`${finding.agentName} reported ${highUnknowns} unresolved unknown(s), which limits investment confidence.`);
    }
  }

  if (!subject) {
    unknowns.push("Subject property cannot be scored: investment requires an acquisition price and annual/weekly rent.");
    evidence.push(unknownEvidence(system, "Investment return is UNKNOWN without price and rent inputs", jurisdiction, missing.join(" ")));
  } else {
    if (ranking[0]?.id === subject.id) {
      insights.push(`Subject property ranks first of ${ranking.length} supplied opportunity/opportunities on the transparent score of ${subject.score}/100.`);
    } else if (ranking.length > 1) {
      insights.push(`Subject property ranks ${ranking.findIndex((r) => r.id === subject.id) + 1} of ${ranking.length}; highest-scoring supplied alternative is ${ranking[0].name} (${ranking[0].score}/100).`);
    } else {
      insights.push(`No alternative investment projects were supplied, so no opportunity ranking can be made. Subject score is ${subject.score}/100.`);
    }
    insights.push(`Subject modelled NPV at ${subject.discountRatePct}% is ${currency} ${subject.npv.toLocaleString()}; IRR ${subject.irrPct === null ? "not determinable" : `${subject.irrPct}%`}; ROI ${subject.roiPct}%.`);
    if (subject.npv < 0) {
      risks.push({ title: "Negative net present value", severity: "HIGH", explanation: `Modelled NPV is ${subject.npv} at a ${subject.discountRatePct}% discount rate.`, mitigation: "Improve income or entry price, reduce financing/operating cost, or evidence a higher exit value." });
    }
    if (subject.irrPct !== null && subject.irrPct < subject.discountRatePct) {
      risks.push({ title: "Return below hurdle rate", severity: "HIGH", explanation: `IRR ${subject.irrPct}% is below the ${subject.discountRatePct}% discount rate.`, mitigation: "Reject or renegotiate unless non-financial strategic value is quantified." });
    }
    evidence.push(assumedInputEvidence(system, "Investment cash-flow forecast is based on user-supplied rent, cost, debt and exit assumptions", jurisdiction, `NPV ${subject.npv}, IRR ${subject.irrPct}, ROI ${subject.roiPct}% are deterministic outputs from assumed cash flows.`));
    evidence.push(deterministicEvidence(system, `Deterministic NPV/IRR calculation (${currency} ${subject.npv})`, jurisdiction, "Arithmetic result from the disclosed model; inputs remain assumed or user-supplied."));
  }

  const dev = systemic.find((f) => f.system === "development");
  const fin = systemic.find((f) => f.system === "financial");
  if (dev && subject && systemic.some((f) => f.calculations.some((c) => c.title.includes("Development feasibility")))) {
    insights.push("Development-vs-hold view: development feasibility was modelled separately; compare its profit margin on GDV against the hold strategy's NPV/IRR before choosing. No fabricated ground-rent or land-value inputs were introduced.");
    risks.push({ title: "Development execution risk", severity: "MEDIUM", explanation: "Development strategy introduces consent, construction, financing and sale-timing risk absent from a simple hold.", mitigation: "Compare development feasibility against hold NPV/IRR using the Financial and Development outputs." });
  } else {
    unknowns.push("Development-vs-hold comparison is incomplete because no development feasibility calculation was available.");
  }
  if (fin && subject) {
    const incomeCalc = fin.calculations.find((c) => c.title.includes("Property income"));
    if (incomeCalc) {
      insights.push(`Financial Intelligence net yield (${String(incomeCalc.outputs.netYieldPct ?? "N/A")}%) and DSCR (${String(incomeCalc.outputs.dscr ?? "N/A")}) feed the risk assessment.`);
    }
  }
  const legal = systemic.find((f) => f.system === "legal");
  if (legal && (legal.risks.some((r) => r.severity === "HIGH" || r.severity === "CRITICAL"))) {
    risks.push({ title: "Investment subject to regulatory/legal risk", severity: "HIGH", explanation: "Legal Intelligence flagged high-severity legal or regulatory issues; an apparently attractive financial return may not be achievable.", mitigation: "Resolve legal and planning issues before committing funds." });
  }

  evidence.push(makeEvidence({
    system,
    claim: "No live comparables, REIT/ETF alternatives or market prices were fetched for opportunity ranking.",
    level: "UNKNOWN",
    jurisdiction,
    explanation: "Ranking only includes the subject and any alternatives explicitly supplied by the user.",
    confidence: "LOW",
    limitations: ["External investment product research and live market monitoring are not configured."],
  }));

  recommendations.push("Before investing, resolve every UNKNOWN and HIGH-severity risk flagged by the specialist systems and re-run the model with verified inputs.");

  return {
    system,
    agentName: "Investment Intelligence",
    objective,
    status: subject && missing.length === 0 && systemic.length > 0 ? "completed" : "limited",
    summary: subject
      ? `Investment appraisal scored ${ranking.length} opportunity/opportunities; subject ranks ${ranking.findIndex((r) => r.id === subject.id) + 1}. NPV ${currency} ${subject.npv}, IRR ${subject.irrPct ?? "N/A"}%, combined ${systemic.length} specialist view(s).`
      : `Investment appraisal could not be completed because ${missing.join(" ") || "required cash-flow inputs are missing."}`,
    insights,
    risks,
    unknowns: Array.from(new Set(unknowns)),
    evidence,
    calculations,
    recommendations,
    dataSources: ["Financial calculation engine", ...systemic.map((f) => `${f.agentName} structured findings`)],
    handoffs: [
      { to: "challenge", question: "Stress-test the NPV, IRR and ranking and identify which assumptions most affect the decision." },
      { to: "financial", question: "Validate the income, debt and exit assumptions feeding the investment model." },
    ],
    confidence: subject && systemic.length >= 3 ? "MEDIUM" : "LOW",
    limitations: [
      "Opportunity ranking is a transparent, local heuristic restricted to the subject and user-supplied alternatives — not an investment recommendation.",
      "No live market intelligence, property transaction data or alternative asset prices were accessed by this module.",
    ],
    generatedAt: new Date().toISOString(),
    ...( { } as Record<string, never>),
  };
}

export function validateInvestigationInput(raw: unknown): {
  input: InvestigationInput;
  errors: string[];
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object") return { input: { question: "" }, errors: ["Request body must be a JSON object."] };
  const obj = raw as Record<string, unknown>;
  const question = typeof obj.question === "string" ? obj.question.trim() : "";
  if (!question) errors.push("question is required.");
  if (question.length > 3000) errors.push("question must be 3000 characters or fewer.");
  const facts =
    obj.facts && typeof obj.facts === "object" && !Array.isArray(obj.facts)
      ? (obj.facts as PropertyFacts)
      : undefined;
  if (obj.facts !== undefined && !facts) errors.push("facts must be an object when supplied.");
  if (facts) {
    const numericKeys = new Set([
      "askingPrice", "marketValue", "landAreaSqm", "floorAreaSqm", "bedrooms", "bathrooms", "yearBuilt",
      "weeklyRent", "annualRent", "vacancyRatePct", "annualOperatingExpenses", "constructionCostPerSqm",
      "professionalFeesPct", "consentCost", "infrastructureCost", "contingencyPct", "financeCost",
      "holdingMonths", "sellingCostsPct", "expectedSalePrice", "developmentMonths", "grossDevelopmentValue",
      "potentialDwellings", "averageDwellingSizeSqm", "buildCostPerSqm", "loanAmount", "interestRatePct",
      "loanTermYears", "marginalTaxRatePct", "companyTaxRatePct", "deductionAllowedPct", "discountRatePct",
      "targetIrrPct", "targetProfitMarginPct", "targetProfitAmount", "acquisitionCostsPct", "acquisitionCostsFixed",
      "comparableMedianPrice", "comparableCount", "verifiedComparableCount", "comparableLowPrice",
      "comparableHighPrice", "daysOnMarket", "rentalComparableWeeklyRent", "rentalComparableCount",
      "populationGrowthPct", "constructionCostIndexPct", "interestRateChangePct", "rentChangePct",
      "costOverrunPct", "exitCapRatePct",
    ]);
    const booleanKeys = new Set([
      "hasResourceConsent", "hasBuildingConsent", "isVacantLand", "interestOnly", "floodHazardKnown",
      "inFloodHazardArea", "heritageListed", "easementOrEncumbrance", "testFixture",
    ]);
    const stringKeys = new Set([
      "address", "suburb", "city", "region", "country", "propertyType", "zoning", "titleStatus",
      "planningStatus", "tenancyType",
    ]);
    for (const [key, value] of Object.entries(facts)) {
      if (value === undefined) continue;
      if (key === "alternatives") {
        if (!Array.isArray(value)) {
          errors.push("facts.alternatives must be an array.");
          continue;
        }
        if (value.length > 10) errors.push("facts.alternatives supports at most 10 entries.");
        value.forEach((entry, index) => {
          if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
            errors.push(`facts.alternatives.${index} must be an object.`);
            return;
          }
          const option = entry as Record<string, unknown>;
          if (typeof option.name !== "string" || !option.name.trim() || option.name.length > 200) {
            errors.push(`facts.alternatives.${index}.name must be a non-empty string.`);
          }
          if (typeof option.price !== "number" || !Number.isFinite(option.price) || option.price < 0 || option.price > 1e13) {
            errors.push(`facts.alternatives.${index}.price must be a finite non-negative number.`);
          }
          for (const numericKey of ["annualRent", "annualOperatingExpenses", "growthRatePct", "discountRatePct", "holdYears"]) {
            const numeric = option[numericKey];
            if (numeric !== undefined && (typeof numeric !== "number" || !Number.isFinite(numeric) || Math.abs(numeric) > 1e13)) {
              errors.push(`facts.alternatives.${index}.${numericKey} must be a finite, reasonable number.`);
            }
          }
        });
        continue;
      }
      if (numericKeys.has(key)) {
        if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1e13) {
          errors.push(`facts.${key} must be a finite, reasonable number.`);
        }
        continue;
      }
      if (booleanKeys.has(key)) {
        if (typeof value !== "boolean") errors.push(`facts.${key} must be true or false.`);
        continue;
      }
      if (stringKeys.has(key)) {
        if (typeof value !== "string") errors.push(`facts.${key} must be a string.`);
        else if (value.length > 400) errors.push(`facts.${key} is too long.`);
        continue;
      }
      errors.push(`facts.${key} is not a supported property field.`);
    }
  }
  const allowedSystems = ["market", "financial", "legal", "development", "marketing", "investment", "challenge"];
  let selectedSystems: InvestigationInput["selectedSystems"];
  if (obj.selectedSystems !== undefined) {
    if (!Array.isArray(obj.selectedSystems) || obj.selectedSystems.some((s) => typeof s !== "string" || !allowedSystems.includes(s))) {
      errors.push(`selectedSystems must be an array containing only: ${allowedSystems.join(", ")}.`);
    } else {
      selectedSystems = obj.selectedSystems as InvestigationInput["selectedSystems"];
    }
  }
  const jurisdiction = typeof obj.jurisdiction === "string" && obj.jurisdiction.trim() ? obj.jurisdiction.trim().toUpperCase().slice(0, 24) : "NZ";
  return {
    input: {
      question,
      jurisdiction,
      facts,
      selectedSystems,
      testFixture: obj.testFixture === true,
      currency: typeof obj.currency === "string" ? obj.currency.slice(0, 8) : jurisdiction === "NZ" ? "NZD" : "USD",
    },
    errors,
  };
}
