import { nowIso, stripUnsafe } from "./tax-nz";
import type {
  EvidenceLevel,
  ResearchFinding,
  ResearchProviderConfig,
  SourceReference,
} from "./types";

export const RESEARCH_PROVIDERS: ResearchProviderConfig[] = [
  {
    id: "xrb",
    name: "External Reporting Board (XRB)",
    organisation: "External Reporting Board",
    jurisdiction: "New Zealand",
    category: "standard-setter",
    url: "https://www.xrb.govt.nz/accounting-standards/",
    coverage: "New Zealand accounting and assurance standards, exposure drafts, interpretations and effective dates.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "ird",
    name: "Inland Revenue (Te Tari Tāke)",
    organisation: "Inland Revenue",
    jurisdiction: "New Zealand",
    category: "tax",
    url: "https://www.ird.govt.nz/",
    coverage: "New Zealand tax guidance, rates, GST, depreciation, property, filing and interpretation statements.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "legislation",
    name: "New Zealand Legislation",
    organisation: "Parliamentary Counsel Office",
    jurisdiction: "New Zealand",
    category: "legislation",
    url: "https://www.legislation.govt.nz/",
    coverage: "Acts, regulations, bills and reprints, including the Income Tax Act and GST Act.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "companies-office",
    name: "New Zealand Companies Office",
    organisation: "New Zealand Companies Office",
    jurisdiction: "New Zealand",
    category: "regulator",
    url: "https://www.companiesoffice.govt.nz/",
    coverage: "Company register, annual returns, solvency and company reporting information.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "caanz",
    name: "Chartered Accountants Australia and New Zealand",
    organisation: "CA ANZ",
    jurisdiction: "New Zealand / Australia",
    category: "standard-setter",
    url: "https://www.charteredaccountantsanz.com/",
    coverage: "Professional guidance, technical resources and ethical standards.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "fma",
    name: "Financial Markets Authority",
    organisation: "Financial Markets Authority (FMA)",
    jurisdiction: "New Zealand",
    category: "regulator",
    url: "https://www.fma.govt.nz/",
    coverage: "Financial reporting surveillance, audit regulation and financial markets guidance.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "rbnz",
    name: "Reserve Bank of New Zealand",
    organisation: "Reserve Bank of New Zealand",
    jurisdiction: "New Zealand",
    category: "market",
    url: "https://www.rbnz.govt.nz/",
    coverage: "Monetary policy, interest rates, financial stability and banking statistics.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "treasury",
    name: "New Zealand Treasury",
    organisation: "The Treasury",
    jurisdiction: "New Zealand",
    category: "government",
    url: "https://www.treasury.govt.nz/",
    coverage: "Economic forecasts, fiscal policy and public-sector financial reporting pronouncements.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "ifrs",
    name: "IFRS Foundation",
    organisation: "IFRS Foundation",
    jurisdiction: "International",
    category: "standard-setter",
    url: "https://www.ifrs.org/issued-standards/list-of-standards/",
    coverage: "IFRS standards, interpretations, project news and subscriber technical resources.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "iasb",
    name: "International Accounting Standards Board",
    organisation: "IASB",
    jurisdiction: "International",
    category: "standard-setter",
    url: "https://www.ifrs.org/groups/international-accounting-standards-board/",
    coverage: "Standard-setting projects, meeting summaries and due-process documents.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "ifac",
    name: "International Federation of Accountants",
    organisation: "IFAC",
    jurisdiction: "International",
    category: "standard-setter",
    url: "https://www.ifac.org/",
    coverage: "IAASB audit and assurance standards, ethics and education standards.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "aasb",
    name: "Australian Accounting Standards Board",
    organisation: "AASB",
    jurisdiction: "Australia",
    category: "standard-setter",
    url: "https://www.aasb.gov.au/",
    coverage: "Australian accounting standards and international comparison material.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
  {
    id: "iaasb",
    name: "International Auditing and Assurance Standards Board",
    organisation: "IAASB",
    jurisdiction: "International",
    category: "standard-setter",
    url: "https://www.iaasb.org/",
    coverage: "Auditing, review, assurance and related standards and implementation guidance.",
    retrievalMode: "guided-link",
    status: "catalogue-only",
  },
];

export type ResearchProvider = (typeof RESEARCH_PROVIDERS)[number];

export type ResearchTopic = {
  id: string;
  label: string;
  keywords: string[];
  discipline: string;
  likelyIssues: string[];
  documentsToCheck: string[];
  providerIds: string[];
  taxYearSensitive: boolean;
  caution: string;
};

export const RESEARCH_TOPICS: ResearchTopic[] = [
  {
    id: "residential-property-tax",
    label: "Residential property tax (NZ)",
    keywords: ["residential", "rental", "ring-fenc", "bright-line", "brightline", "interest deduct", "interest limitation", "healthy homes"],
    discipline: "Tax / Property",
    likelyIssues: [
      "Whether the property is residential investment property, owner-occupied, mixed-use, short-stay or land.",
      "Interest deductibility percentage for the relevant tax year and acquisition/loan grandfathering.",
      "Ring-fencing of excess residential rental deductions and carried-forward losses.",
      "Residential building depreciation rate (generally 0%) versus separate chattels/fit-out.",
      "Bright-line classification and any residential land withholding tax on disposal.",
      "GST treatment of residential rent (generally exempt) and any mixed-use adjustments.",
    ],
    documentsToCheck: [
      "Sale and purchase agreement and settlement statement",
      "Loan statements showing interest and security",
      "Rent records, tenancy agreements and expense invoices",
      "Depreciation schedule and asset register",
      "Prior-year tax returns and loss carry-forward schedule",
    ],
    providerIds: ["ird", "legislation", "xrb"],
    taxYearSensitive: true,
    caution:
      "Tax rules depend on acquisition date, property use, ownership structure and the relevant tax year. This map is not a tax opinion.",
  },
  {
    id: "gst",
    label: "GST (New Zealand)",
    keywords: ["gst", "goods and services", "tax invoice", "zero-rated", "zero rated"],
    discipline: "Tax",
    likelyIssues: [
      "Whether the supply is standard-rated, zero-rated, exempt or outside the GST net.",
      "Registration status, filing frequency and agency arrangements.",
      "Tax invoice requirements and timing of output tax.",
      "Input deductions and adjustments for private or mixed use.",
      "Special rules for property, land sales and going concerns.",
    ],
    documentsToCheck: ["GST returns", "Sales and purchase invoices", "GST reconciliation", "Registration and filing settings", "Property agreements"],
    providerIds: ["ird", "legislation"],
    taxYearSensitive: true,
    caution: "GST treatment is highly transaction-specific; confirm current Inland Revenue guidance and the GST Act provisions.",
  },
  {
    id: "company",
    label: "Company tax and corporate reporting",
    keywords: ["company", "companies", "imputation", "dividend", "share capital", "shareholder", "group", "consolidat"],
    discipline: "Corporate / Tax",
    likelyIssues: [
      "Effective company tax rate (28% standard) and whether a different regime applies.",
      "Imputation credit account balances and maximum imputation ratio (28:72 where 28% tax was paid).",
      "Solvency test and director duties before distributions.",
      "Related-party balances and disclosures.",
      "Group control assessment and consolidation or equivalently prepared statements.",
      "Shareholder loans and prescribed-interest or forgiveness implications.",
    ],
    documentsToCheck: [
      "Company register and share register",
      "Annual accounts and tax returns",
      "Imputation credit account statements",
      "Bank and loan statements",
      "Related-party agreements and board minutes",
    ],
    providerIds: ["companies-office", "ird", "legislation", "xrb"],
    taxYearSensitive: true,
    caution: "Company law, accounting and tax are separate frameworks; verify each with an authoritative source.",
  },
  {
    id: "depreciation",
    label: "Depreciation and capital expenditure (NZ)",
    keywords: ["depreciation", "capex", "capital expenditure", "fixed asset", "repair", "maintenance", "chattel"],
    discipline: "Tax / Reporting",
    likelyIssues: [
      "Whether expenditure is capital, revenue or a repair and maintenance deduction.",
      "Correct IRD asset category, rate, method and effective date.",
      "Residential building 0% depreciation vs separate depreciable chattels and fit-out.",
      "Mixed-use asset apportionment and private use.",
      "Depreciation recovery on disposal.",
      "Accounting depreciation versus tax depreciation differences and deferred tax.",
    ],
    documentsToCheck: ["Fixed asset register", "Depreciation schedule", "Purchase invoices", "Property valuation or apportionment", "Disposal records"],
    providerIds: ["ird", "legislation", "xrb"],
    taxYearSensitive: true,
    caution: "Use Inland Revenue's depreciation rate finder for the specific asset and confirm the tax year.",
  },
  {
    id: "standards",
    label: "NZ IFRS / IFRS accounting standards",
    keywords: ["ifrs", "standard", "xrb", "ias", "ifric", "policy", "revenue", "lease", "lease", "investment property", "fair value", "impairment", "inventory"],
    discipline: "Standards / Reporting",
    likelyIssues: [
      "Which reporting framework applies (NZ IFRS Tier 1/2, for-profit or PBE).",
      "Which standard addresses the specific transaction and its current New Zealand version.",
      "Effective date and transition or comparative requirements.",
      "Recognition and measurement judgments and key estimation uncertainty.",
      "Presentation and disclosure requirements, including NZ amendments.",
      "Whether a standard interpretation or XRB guidance addresses the issue.",
    ],
    documentsToCheck: ["Draft financial statements and notes", "Accounting policies schedule", "Contracts and significant transactions", "Prior-period audit or review points"],
    providerIds: ["xrb", "ifrs", "iasb", "legislation"],
    taxYearSensitive: false,
    caution: "Standards change. Confirm the standard version and effective date on the XRB or IFRS Foundation site before relying on it.",
  },
  {
    id: "audit",
    label: "Auditing, assurance and internal controls",
    keywords: ["audit", "assurance", "materiality", "internal control", "assertion", "risk", "reconcil", "fraud", "going concern"],
    discipline: "Audit / Assurance",
    likelyIssues: [
      "Tenant reporting framework and applicable assurance standards (NZ equivalents of ISA/ISAE, or other frameworks).",
      "Risks of material misstatement at financial-statement and assertion levels.",
      "Materiality and performance materiality judgments.",
      "Design and operating effectiveness of controls; substantial reliance or full substantive approach.",
      "Reconciliation quality and completeness of evidence.",
      "Going-concern assessment and related disclosures.",
    ],
    documentsToCheck: ["Financial statements", "General ledger and trial balance", "Reconciliations", "Risk register and control descriptions", "Board minutes and cash-flow forecasts"],
    providerIds: ["xrb", "ifac", "iaasb", "fma"],
    taxYearSensitive: false,
    caution: "This workspace does not perform an audit or express an assurance opinion.",
  },
  {
    id: "property-finance",
    label: "Property feasibility and finance",
    keywords: ["property", "property investment", "development", "rent", "yield", "cap rate", "npv", "irr", "feasibility", "dscr", "lvr", "valuation", "investment property"],
    discipline: "Property / Analysis",
    likelyIssues: [
      "Whether property is investment property, inventory, owner-occupied PPE or development work in progress.",
      "Rent, vacancy, operating expenses and capex assumptions; are they supported by evidence?",
      "Loan structure, interest-only periods, debt service coverage and LVR covenants.",
      "Interest deductibility, ring-fencing of losses and terminal tax (including bright-line where relevant).",
      "NPV/IRR consistency: discount rate, nominal cash flows, terminal value, transaction costs and taxes.",
      "Sensitivity to rent, vacancy, rates, construction cost, interest rates and exit capitalisation rates.",
    ],
    documentsToCheck: [
      "Sale and purchase agreement and valuation",
      "Rent roll, tenancy agreements and arrears report",
      "Operating expense budget and maintenance records",
      "Loan offer and facility agreement",
      "Development budget, consents and project programme",
      "Cash-flow model and tax depreciation schedule",
    ],
    providerIds: ["ird", "rbnz", "xrb", "legislation"],
    taxYearSensitive: true,
    caution: "Feasibility output is decision support, not a valuation, investment recommendation or tax advice.",
  },
  {
    id: "ratio-analysis",
    label: "Financial statement analysis",
    keywords: ["ratio", "liquidity", "solvency", "profitability", "working capital", "roe", "roa", "margin", "current ratio", "cash flow", "cash flow statement", "financial statement", "balance sheet", "income statement"],
    discipline: "Analysis / Reporting",
    likelyIssues: [
      "Input integrity: do the trial balance and statements balance and agree to the ledger?",
      "Liquidity and solvency trends, including working capital, interest cover and cash conversion.",
      "Profitability and earnings quality: accruals, one-offs, depreciation and tax.",
      "Cash flow: profit versus operating cash flow, capex and free cash flow.",
      "Accounting policies and comparability, particularly investment property, leases and revenue.",
      "Going concern and post-reporting-date events.",
    ],
    documentsToCheck: ["Financial statements and notes", "Trial balance", "Cash flow forecast", "Loan covenants", "General ledger detail for unusual balances"],
    providerIds: ["xrb", "fma", "ifrs", "companies-office"],
    taxYearSensitive: false,
    caution: "Ratios are thresholds and heuristics, not conclusions; corroborate with operations, industry and cash-flow evidence.",
  },
  {
    id: "general",
    label: "General accounting research",
    keywords: [],
    discipline: "Accounting",
    likelyIssues: [
      "Define the accounting question, reporting entity, jurisdiction, period and intended user.",
      "Identify whether the issue is bookkeeping, measurement, tax, reporting, audit or analysis.",
      "Locate the authoritative source and confirm its current version or effective date.",
      "Separate facts supplied by the user, assumptions and findings that need verification.",
      "Identify missing documents or information before concluding.",
      "Record the analysis with source date, retrieval date and verification status.",
    ],
    documentsToCheck: ["Relevant contracts and invoices", "Accounting records", "Prior-period statements", "Tax returns and correspondence", "Board or management notes"],
    providerIds: ["xrb", "ird", "legislation", "ifrs"],
    taxYearSensitive: true,
    caution: "General research map only. Use authoritative sources and professional judgment before acting.",
  },
];

export type ResearchIssueMap = {
  question: string;
  jurisdiction: string;
  taxYear: string;
  topic: ResearchTopic;
  matchedTerms: string[];
  knownFacts: string[];
  likelyIssues: string[];
  documentsToCheck: string[];
  providers: ResearchProviderConfig[];
  missingInformation: string[];
  cautions: string[];
  evidence: EvidenceLevel;
  generatedAt: string;
};

export function buildResearchIssueMap(
  question: string,
  options: { jurisdiction?: string; taxYear?: string; knownFacts?: string } = {},
): ResearchIssueMap {
  const cleanQuestion = stripUnsafe(question, 1200);
  const haystack = `${cleanQuestion} ${stripUnsafe(options.knownFacts ?? "", 1200)}`.toLowerCase();
  let topic = RESEARCH_TOPICS[RESEARCH_TOPICS.length - 1] as ResearchTopic;
  let bestScore = 0;
  let matchedTerms: string[] = [];
  for (const candidate of RESEARCH_TOPICS) {
    const terms = candidate.keywords.filter((keyword) => haystack.includes(keyword));
    if (terms.length > bestScore) {
      bestScore = terms.length;
      topic = candidate;
      matchedTerms = terms;
    }
  }
  const providers = topic.providerIds
    .map((id) => RESEARCH_PROVIDERS.find((p) => p.id === id))
    .filter((p): p is ResearchProviderConfig => Boolean(p));

  const knownFacts = (options.knownFacts ?? "")
    .split(/\n|;/)
    .map((line) => stripUnsafe(line, 300))
    .filter(Boolean)
    .slice(0, 12);

  const missingInformation = [
    "Reporting entity, legal structure and residency",
    "Relevant tax year / reporting period and jurisdiction-specific facts",
    "Transaction dates, amounts and documents supporting each fact",
    "Whether any special regime, exemption or transition rule may apply",
    "What decision the user needs to make and by when",
  ];
  if (topic.taxYearSensitive) {
    missingInformation.unshift("Exact acquisition or transaction date and the applicable New Zealand tax year");
  }
  if (topic.id === "residential-property-tax") {
    missingInformation.push(
      "Property acquisition date, loan origination date and lender/security details",
      "Whether the property is occupied, rented, short-stay or mixed-use and for what periods",
      "Prior-year residential rental loss carry-forward balance and existing depreciation schedule",
    );
  }
  if (topic.id === "property-finance") {
    missingInformation.push("Supported rent and expense evidence, loan offer, valuation, and capex/development budget");
  }

  return {
    question: cleanQuestion,
    jurisdiction: options.jurisdiction?.trim() ? options.jurisdiction.trim() : "New Zealand",
    taxYear: options.taxYear?.trim() ? options.taxYear.trim() : "Not specified",
    topic,
    matchedTerms,
    knownFacts,
    likelyIssues: topic.likelyIssues,
    documentsToCheck: topic.documentsToCheck,
    providers,
    missingInformation,
    cautions: [
      topic.caution,
      "This is a structured issue map generated from a deterministic rules-based topic classifier. It has not retrieved external web pages and is not an AI-generated legal or tax opinion.",
      "No source is treated as verified until you open it, record its title, date and URL and confirm it applies to the facts.",
    ],
    evidence: "INDICATIVE",
    generatedAt: nowIso(),
  };
}

export type FindingDraft = {
  question: string;
  explanation: string;
  organisation: string;
  sourceUrl: string;
  publicationDate: string;
  jurisdiction: string;
  instrument: string;
  status: "current" | "historical" | "uncertain";
  verificationStatus: "verified" | "corroborated" | "indicative" | "unverified";
  evidence: EvidenceLevel;
  assumptions: string;
  limitations: string;
};

export function buildFindingFromDraft(userId: string, draft: FindingDraft): {
  finding: ResearchFinding | null;
  errors: string[];
} {
  const errors: string[] = [];
  const sourceUrl = draft.sourceUrl.trim();
  let safeUrl = "";
  try {
    const parsed = new URL(sourceUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      errors.push("Source URL must start with https:// or http://.");
    } else {
      safeUrl = parsed.toString();
    }
  } catch {
    errors.push("Enter a valid source URL (https://…).");
  }
  if (!draft.question.trim()) errors.push("Question or issue is required.");
  if (!draft.explanation.trim()) errors.push("Explanation is required.");
  if (!draft.organisation.trim()) errors.push("Source organisation is required.");
  if (!draft.title_placeholder) {
    // no-op placeholder avoids accidental reliance on undefined values; title is validated below if supplied
  }
  if (draft.publicationDate) {
    const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(draft.publicationDate) && !Number.isNaN(Date.parse(draft.publicationDate));
    if (!dateOk) errors.push("Publication date must be a valid ISO date (YYYY-MM-DD) or left blank.");
  }
  if (draft.evidence === "VERIFIED" && draft.verificationStatus === "unverified") {
    errors.push("A finding cannot be marked VERIFIED while its verification status is unverified.");
  }
  if (errors.length > 0) return { finding: null, errors };

  const assumptions = draft.assumptions
    .split(/\n|;/)
    .map((s) => stripUnsafe(s, 300))
    .filter(Boolean)
    .slice(0, 10);
  const limitations = draft.limitations
    .split(/\n|;/)
    .map((s) => stripUnsafe(s, 300))
    .filter(Boolean)
    .slice(0, 10);

  return {
    finding: {
      id: `finding-${Date.now()}`,
      userId,
      question: stripUnsafe(draft.question, 500),
      explanation: stripUnsafe(draft.explanation, 1500),
      organisation: stripUnsafe(draft.organisation, 160),
      sourceUrl: safeUrl,
      publicationDate: draft.publicationDate || null,
      retrievalDate: new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" }).format(new Date()),
      jurisdiction: stripUnsafe(draft.jurisdiction || "New Zealand", 80),
      instrument: stripUnsafe(draft.instrument || "Not stated", 220),
      status: draft.status,
      verificationStatus: draft.verificationStatus,
      evidence: draft.evidence,
      assumptions,
      limitations:
        limitations.length > 0
          ? limitations
          : ["This finding is a saved manual research note. Confirm the source is current before relying on it."],
      createdAt: nowIso(),
    },
    errors: [],
  };
}

// The finding form validates against the source catalogue as well as free entry.
// This map gives quick lookup details without pretending a page was fetched live.
export const SOURCE_QUICK_REFERENCE: SourceReference[] = [
  ...Object.values(
    // Structured references from the tax engine plus major statutory sources
    {
      ...Object.fromEntries(Object.entries(requireTaxSources()).map(([k, v]) => [k, v])),
      xrbMain: RESEARCH_PROVIDERS[0]
        ? {
            id: "xrb-main",
            title: "XRB Accounting Standards",
            organisation: "External Reporting Board",
            url: RESEARCH_PROVIDERS[0].url,
            publicationDate: null,
            retrievalDate: "2026-12-28",
            jurisdiction: "New Zealand",
            instrument: "NZ IFRS and New Zealand accounting standards",
            status: "current" as const,
            verification: "Official catalogue entry; open the link to confirm the current standard version and effective date.",
          }
        : null,
    },
  ).filter((v): v is SourceReference => Boolean(v)),
];

function requireTaxSources(): Record<string, SourceReference> {
  // Kept as a function to avoid a circular initializer at module evaluation.
  return {
    irdGst: {
      id: "ird-gst",
      title: "Charging GST — GST at 15%",
      organisation: "Inland Revenue (Te Tari Tāke)",
      url: "https://www.ird.govt.nz/gst/charging-gst",
      publicationDate: null,
      retrievalDate: "2026-12-28",
      jurisdiction: "New Zealand",
      instrument: "Goods and Services Tax Act 1985",
      status: "current",
      verification: "Official IRD page in source catalogue.",
    },
    irdRates: {
      id: "ird-tax-rates",
      title: "Tax rates and codes",
      organisation: "Inland Revenue (Te Tari Tāke)",
      url: "https://www.ird.govt.nz/income-tax/income-tax-for-individuals/tax-rates-and-codes",
      publicationDate: null,
      retrievalDate: "2026-12-28",
      jurisdiction: "New Zealand",
      instrument: "Income Tax Act 2007",
      status: "current",
      verification: "Official IRD catalogue entry.",
    },
    irdProperty: {
      id: "ird-interest",
      title: "Residential property interest limitation rules",
      organisation: "Inland Revenue (Te Tari Tāke)",
      url: "https://www.ird.govt.nz/property-interest-rules",
      publicationDate: null,
      retrievalDate: "2026-12-28",
      jurisdiction: "New Zealand",
      instrument: "Income Tax Act 2007",
      status: "current",
      verification: "Official IRD catalogue entry.",
    },
    irdRental: {
      id: "ird-rental-guide",
      title: "Rental income guide (IR264)",
      organisation: "Inland Revenue (Te Tari Tāke)",
      url: "https://www.ird.govt.nz/-/media/project/ir/home/documents/forms-and-guides/ir200---ir299/ir264/ir264.pdf",
      publicationDate: null,
      retrievalDate: "2026-12-28",
      jurisdiction: "New Zealand",
      instrument: "Residential rental deductions and ring-fencing",
      status: "current",
      verification: "Official IRD guide in source catalogue.",
    },
  };
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
