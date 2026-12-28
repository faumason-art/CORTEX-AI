import type { FutureAgent } from "./types";

export const FUTURE_AGENTS: FutureAgent[] = [
  {
    id: "financial-accounting",
    name: "Financial Accounting Agent",
    responsibility: "Classify transactions, propose double-entry journals, and prepare trial balances and primary financial statements.",
    inputs: ["Ledger exports", "Trial balances", "Accounting policies", "Prior-period statements"],
    outputs: ["Journal proposals", "Trial balance", "Income statement", "Balance sheet", "Review points"],
    services: ["journal-engine", "statement-builder", "document-extraction"],
    status: "architecture-only",
  },
  {
    id: "tax-research",
    name: "Tax Research Agent",
    responsibility: "Identify New Zealand tax issues, retrieve current IRD and legislation guidance, and document dates and verification status.",
    inputs: ["Tax question", "Jurisdiction", "Entity structure", "Transaction facts"],
    outputs: ["Issue map", "Sourced findings", "Open questions", "Effective-date checks"],
    services: ["research-connector", "source-registry", "knowledge-library"],
    status: "architecture-only",
  },
  {
    id: "management-accounting",
    name: "Management Accounting Agent",
    responsibility: "Support costing, budgets, contribution analysis, break-even and variance investigation.",
    inputs: ["Cost data", "Budget", "Actuals", "Activity drivers"],
    outputs: ["Variance analysis", "Break-even calculations", "Cost allocations", "Management commentary"],
    services: ["calculator-engine", "document-extraction"],
    status: "architecture-only",
  },
  {
    id: "audit-assurance",
    name: "Audit and Assurance Agent",
    responsibility: "Prepare risk assessments, assertion mapping, materiality calculations and evidence checklists; never issue an audit opinion.",
    inputs: ["Financial statements", "Risk notes", "Internal-control descriptions", "Evidence schedules"],
    outputs: ["Risk register", "Materiality worksheet", "Evidence requests", "Findings log"],
    services: ["statement-builder", "document-extraction", "research-connector"],
    status: "architecture-only",
  },
  {
    id: "property-accounting",
    name: "Property Accounting Agent",
    responsibility: "Analyse property cash flows, feasibility, interest deductibility, ring-fenced losses and portfolio reporting.",
    inputs: ["Purchase price", "Rent roll", "Operating costs", "Loan terms", "Ownership structure"],
    outputs: ["Property cash-flow model", "Feasibility metrics", "Tax-sensitive review points"],
    services: ["property-engine", "tax-rules", "calculator-engine"],
    status: "architecture-only",
  },
  {
    id: "financial-analysis",
    name: "Financial Analysis Agent",
    responsibility: "Interpret ratios, assess liquidity and solvency, and structure scenario and sensitivity analysis.",
    inputs: ["Financial statements", "Market data", "Forecast assumptions"],
    outputs: ["Ratio analysis", "Scenario table", "NPV/IRR", "Interpretation with caveats"],
    services: ["ratio-engine", "property-engine", "statement-builder"],
    status: "architecture-only",
  },
  {
    id: "standards-research",
    name: "Accounting Standards Research Agent",
    responsibility: "Map issues to NZ IFRS / IFRS and XRB pronouncements, record standard version and verification status.",
    inputs: ["Accounting issue", "Reporting entity profile", "Relevant standard"],
    outputs: ["Standards map", "Source citations", "Application cautions"],
    services: ["research-connector", "source-registry", "knowledge-library"],
    status: "architecture-only",
  },
  {
    id: "independent-verification",
    name: "Independent Verification Agent",
    responsibility: "Re-perform calculations, challenge assumptions, detect inconsistencies and record verification outcomes independently of the first agent.",
    inputs: ["Agent outputs", "Input documents", "Calculation transcripts"],
    outputs: ["Re-performance report", "Inconsistency log", "Evidence level review"],
    services: ["calculator-engine", "document-extraction", "mathjs-verification"],
    status: "architecture-only",
  },
];

export const ENGINE_BOUNDARIES = [
  {
    layer: "Presentation",
    paths: ["src/components/accountant", "src/app/accountant"],
    responsibility: "Forms, tables and result cards. No accounting logic.",
  },
  {
    layer: "Deterministic engines",
    paths: ["src/lib/accountant/calculators.ts", "src/lib/accountant/tax-nz.ts", "src/lib/accountant/statements.ts"],
    responsibility: "Auditable calculation, tax and statement logic with step-by-step outputs.",
  },
  {
    layer: "Knowledge & research",
    paths: ["src/lib/accountant/knowledge.ts", "src/lib/accountant/research.ts"],
    responsibility: "Discipline catalogue, authoritative source registry and dated manual research findings.",
  },
  {
    layer: "Document processing",
    paths: ["src/lib/accountant/documents.ts", "src/lib/accountant/document-store.ts"],
    responsibility: "Client-side PDF, XLSX, CSV, DOCX and text extraction; original files retained in IndexedDB.",
  },
  {
    layer: "Persistence",
    paths: ["src/lib/accountant/storage.ts", "src/lib/accountant/storage-hooks.ts"],
    responsibility: "User-scoped workspace records and saved calculations; no cross-user access.",
  },
  {
    layer: "Future AI services",
    paths: ["src/lib/accountant/architecture.ts"],
    responsibility: "Agent contracts and service boundaries. AI providers are not connected in this phase.",
  },
];

export const KNOWLEDGE_LIBRARY_NOTE =
  "The knowledge library explains established accounting concepts and links to authoritative sources. It is not a live legal database: entries are general explanations, and applicable standards and effective dates must be verified for each engagement.";
