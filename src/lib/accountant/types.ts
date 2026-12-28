export const EVIDENCE_LEVELS = [
  "VERIFIED",
  "CORROBORATED",
  "INDICATIVE",
  "ASSUMED",
  "UNKNOWN",
] as const;

export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export const EVIDENCE_DESCRIPTIONS: Record<EvidenceLevel, string> = {
  VERIFIED:
    "Directly confirmed against a primary authoritative source or a deterministic calculation checked by the software.",
  CORROBORATED:
    "Supported by more than one independent reliable source or by a primary source together with a consistent secondary source.",
  INDICATIVE:
    "A useful signal or catalogue entry that has not been confirmed for the specific facts or date of the user's matter.",
  ASSUMED:
    "An input, estimate or simplification declared by the user or required to complete a model. It is not a finding of fact.",
  UNKNOWN:
    "Not established. Further information or verification is required.",
};

export type SourceReference = {
  id: string;
  title: string;
  organisation: string;
  url: string;
  publicationDate: string | null;
  retrievalDate: string | null;
  jurisdiction: string;
  instrument: string;
  status: "current" | "historical" | "reference";
  verification: string;
};

export type DisciplineId =
  | "financial"
  | "management"
  | "tax"
  | "corporate"
  | "audit"
  | "analysis"
  | "property"
  | "standards"
  | "reporting"
  | "business";

export type AccountingDiscipline = {
  id: DisciplineId;
  numeral: string;
  name: string;
  description: string;
  scope: string[];
  tools: string[];
};

export type KnowledgeEntry = {
  id: string;
  discipline: DisciplineId;
  title: string;
  explanation: string;
  keyPoints: string[];
  treatment: string;
  example?: string;
  standards: string[];
  sources: SourceReference[];
  evidence: EvidenceLevel;
  assumptions?: string[];
  limitations?: string[];
};

export type CalculationStep = {
  label: string;
  formula: string;
  substituted: string;
  result: string;
};

export type CalculationResult = {
  id: string;
  kind: string;
  title: string;
  inputs: Record<string, unknown>;
  steps: CalculationStep[];
  result: Record<string, string | number | boolean | null>;
  assumptions: string[];
  limitations: string[];
  evidence: EvidenceLevel;
  performedAt: string;
};

export type JournalLine = {
  id: string;
  account: string;
  narration: string;
  debit: number;
  credit: number;
};

export type TrialBalanceRow = {
  id: string;
  account: string;
  category: "current_asset" | "non_current_asset" | "current_liability" | "non_current_liability" | "equity" | "income" | "expense" | "other";
  debit: number;
  credit: number;
};

export type StatementLine = {
  label: string;
  amount: number;
  note?: string;
};

export type FinancialStatements = {
  profitAndLoss: {
    income: StatementLine[];
    expenses: StatementLine[];
    totalIncome: number;
    totalExpenses: number;
    netProfit: number;
  };
  balanceSheet: {
    currentAssets: StatementLine[];
    nonCurrentAssets: StatementLine[];
    currentLiabilities: StatementLine[];
    nonCurrentLiabilities: StatementLine[];
    equity: StatementLine[];
    totalCurrentAssets: number;
    totalNonCurrentAssets: number;
    totalAssets: number;
    totalCurrentLiabilities: number;
    totalNonCurrentLiabilities: number;
    totalLiabilities: number;
    totalEquity: number;
    totalEquityAndLiabilities: number;
    difference: number;
    balanced: boolean;
  };
  trialBalanceDebits: number;
  trialBalanceCredits: number;
  trialBalanceBalanced: boolean;
  findings: string[];
};

export type DocumentRecord = {
  id: string;
  userId: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "pdf" | "xlsx" | "csv" | "docx" | "text" | "unsupported";
  uploadedAt: string;
  extractedText: string;
  sheets: SheetSummary[];
  pages: number | null;
  numericSummary: NumericSummary;
  signals: string[];
  warnings: string[];
  truncated: boolean;
};

export type SheetSummary = {
  name: string;
  rowCount: number;
  columnCount: number;
  headers: string[];
  rows: Record<string, string | number | boolean | null>[];
  numericColumns: { column: string; count: number; total: number; minimum: number; maximum: number }[];
};

export type NumericSummary = {
  count: number;
  total: number;
  minimum: number | null;
  maximum: number | null;
  currencySymbols: string[];
};

export type ResearchFinding = {
  id: string;
  userId: string;
  question: string;
  explanation: string;
  organisation: string;
  sourceUrl: string;
  publicationDate: string | null;
  retrievalDate: string;
  jurisdiction: string;
  instrument: string;
  status: "current" | "historical" | "uncertain";
  verificationStatus: "verified" | "corroborated" | "indicative" | "unverified";
  evidence: EvidenceLevel;
  assumptions: string[];
  limitations: string[];
  createdAt: string;
};

export type SavedCalculation = {
  id: string;
  userId: string;
  title: string;
  kind: string;
  summary: string;
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
  assumptions: string[];
  createdAt: string;
};

export type WorkspaceData = {
  version: 1;
  findings: ResearchFinding[];
  calculations: SavedCalculation[];
  documents: Omit<DocumentRecord, "extractedText" | "sheets">[];
  updatedAt: string;
};

export type FutureAgent = {
  id: string;
  name: string;
  responsibility: string;
  inputs: string[];
  outputs: string[];
  services: string[];
  status: "architecture-only";
};

export type ResearchProviderConfig = {
  id: string;
  name: string;
  organisation: string;
  jurisdiction: string;
  category: "legislation" | "standard-setter" | "regulator" | "tax" | "government" | "market";
  url: string;
  coverage: string;
  retrievalMode: "guided-link" | "manual-import";
  status: "catalogue-only";
};

export type PropertyInputs = {
  purchasePrice: number;
  acquisitionCosts: number;
  loanAmount: number;
  interestRatePct: number;
  loanTermYears: number;
  interestOnly: boolean;
  weeklyRent: number;
  vacancyPct: number;
  annualOperatingExpenses: number;
  annualCapexReserve: number;
  rentGrowthPct: number;
  expenseGrowthPct: number;
  capitalGrowthPct: number;
  holdYears: number;
  sellingCostsPct: number;
  taxRatePct: number;
  depreciationAnnual: number;
  interestDeductiblePct: number;
  discountRatePct: number;
  brightLineApplies: boolean;
  ownershipStructure: "individual" | "company" | "trust" | "look_through_company" | "partnership";
  propertyType: "residential_rental" | "commercial" | "short_stay" | "development";
};
