export type DivisionId =
  | "command"
  | "property"
  | "construction"
  | "finance_insurance"
  | "manufacturing"
  | "logistics"
  | "energy"
  | "enterprise";

export type EnterpriseRole = "OWNER" | "EXECUTIVE" | "MANAGER" | "ANALYST" | "VIEWER";

export type EvidenceLevel = "VERIFIED" | "CORROBORATED" | "INDICATIVE" | "ASSUMED" | "UNKNOWN";

export type EvidenceItem = {
  id: string;
  claim: string;
  level: EvidenceLevel;
  source?: string;
  sourceDate?: string;
  retrievedAt: string;
  explanation?: string;
  jurisdiction?: string;
};

export type FieldValue = string | number | boolean | null;
export type EnterpriseFields = Record<string, FieldValue>;

export type MetricClassification = "VERIFIED" | "INDICATIVE" | "ASSUMED" | "UNKNOWN";

export type EnterpriseMetric = {
  key: string;
  label: string;
  value: number | null;
  unit: "currency" | "percent" | "ratio" | "days" | "count" | "number" | "text";
  classification: MetricClassification;
  formula?: string;
  assumption?: string;
};

export type EnterpriseAlert = {
  id: string;
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  detail: string;
  recordId?: string;
  division: DivisionId;
};

export type EnterpriseRecord = {
  id: string;
  orgId: string;
  division: DivisionId;
  kind: string;
  title: string;
  status: string;
  fields: EnterpriseFields;
  evidence: EvidenceItem[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type EnterpriseApproval = {
  id: string;
  orgId: string;
  division: DivisionId;
  recordId: string;
  title: string;
  description: string;
  amount: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedBy: string;
  decidedBy?: string;
  decisionNote?: string;
  createdAt: string;
  decidedAt?: string;
};

export type EnterpriseOrganisation = {
  id: string;
  name: string;
  industry: string;
  currency: string;
  location: string;
  createdAt: string;
  members: Array<{ userId: string; role: EnterpriseRole; joinedAt: string }>;
  isSample: boolean;
};

export type EnterpriseDocument = {
  id: string;
  orgId: string;
  division: DivisionId;
  title: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  format: string;
  status: "EXTRACTED" | "PRESERVED_ONLY";
  extractedCharacters: number;
  text: string;
  summary: string;
  evidence: EvidenceItem[];
  uploadedBy: string;
  uploadedAt: string;
};

export type EnterpriseKnowledge = {
  id: string;
  orgId: string;
  division: DivisionId;
  domain: string;
  title: string;
  content: string;
  source: string;
  sourceDate?: string;
  retrievedAt: string;
  jurisdiction: string;
  status: "current" | "historical" | "unknown";
  level: EvidenceLevel;
};

export type EnterpriseKnowledgeVerification = {
  division: DivisionId;
  domains: Array<{ id: string; label: string; description: string; sourceGuidance: string; challengeQuestions: string[] }>;
  totalDomains: number;
  coveredDomains: number;
  coverageStatus: "COVERED" | "PARTIAL" | "NONE";
  levels: Record<EvidenceLevel, number>;
  missingSourceCount: number;
  gaps: Array<{ domain: string; label: string; reason: string }>;
  challengeQuestions: string[];
  policy: { readonly note: string; readonly rules: readonly string[]; readonly levels: readonly EvidenceLevel[] };
  retrievedAt: string;
};

export type EnterpriseMeasurement = {
  id: string;
  orgId: string;
  division: DivisionId;
  label: string;
  measured: number | null;
  estimated: number | null;
  unit: string;
  confidencePct: number;
  method: string;
  updatedAt: string;
};

export type EnterpriseInsight = {
  id: string;
  orgId: string;
  division: DivisionId;
  question: string;
  answer: string;
  provider: string;
  model: string;
  status: "COMPLETED" | "PROVIDER_NOT_CONFIGURED" | "FAILED";
  toolActivity: string[];
  createdAt: string;
  createdBy: string;
};

export type EnterpriseAuditEvent = {
  id: string;
  orgId: string;
  userId: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
};

export type EnterpriseState = {
  schemaVersion: 1;
  activeOrgId: string | null;
  activeOrgByUser: Record<string, string | null>;
  organisations: EnterpriseOrganisation[];
  records: EnterpriseRecord[];
  approvals: EnterpriseApproval[];
  documents: EnterpriseDocument[];
  knowledge: EnterpriseKnowledge[];
  measurements: EnterpriseMeasurement[];
  insights: EnterpriseInsight[];
  audits: EnterpriseAuditEvent[];
  createdAt: string;
  updatedAt: string;
};

export type DivisionSnapshot = {
  division: DivisionId;
  metrics: EnterpriseMetric[];
  alerts: EnterpriseAlert[];
  forecasts: EnterpriseMetric[];
  recordCount: number;
};

export type EnterpriseSnapshot = {
  organisation: EnterpriseOrganisation;
  organisations: Array<{ id: string; name: string; industry: string; role: EnterpriseRole }>;
  snapshot: DivisionSnapshot;
  divisions: DivisionSnapshot[];
  records: EnterpriseRecord[];
  approvals: EnterpriseApproval[];
  documents: EnterpriseDocument[];
  knowledge: EnterpriseKnowledge[];
  knowledgeVerification: Partial<Record<DivisionId, EnterpriseKnowledgeVerification>>;
  measurements: EnterpriseMeasurement[];
  insights: EnterpriseInsight[];
};

export type EnterpriseAction =
  | { type: "create_organisation"; name: string; industry?: string; currency?: string; location?: string }
  | { type: "switch_organisation"; organisationId: string }
  | { type: "create_record"; division: DivisionId; kind: string; title: string; fields: EnterpriseFields; status?: string; evidenceLevel?: EvidenceLevel; source?: string }
  | { type: "update_record"; recordId: string; fields?: EnterpriseFields; status?: string; title?: string }
  | { type: "delete_record"; recordId: string }
  | { type: "request_approval"; recordId: string; title: string; description: string; amount?: number }
  | { type: "decide_approval"; approvalId: string; decision: "APPROVED" | "REJECTED"; note?: string }
  | { type: "add_knowledge"; division: DivisionId; domain: string; title: string; content: string; source: string; sourceDate?: string; jurisdiction?: string; level?: EvidenceLevel }
  | { type: "add_measurement"; division: DivisionId; label: string; measured?: number | null; estimated?: number | null; unit: string; confidencePct: number; method: string };
