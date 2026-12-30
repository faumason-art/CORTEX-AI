import { randomUUID } from "node:crypto";
import type { CortexIdentity } from "@/lib/cortex/server/identity";
import { isDivisionId, kindDefinition } from "./catalog";
import { enterpriseCommandSnapshot, summarizeDivision } from "./calculations";
import { DIVISION_DEFINITIONS } from "./catalog";
import { mutateEnterpriseState, organisationForMember, readEnterpriseState } from "./store";
import { enterpriseDomainDefinition, enterpriseKnowledgeDomains, verifyEnterpriseKnowledge } from "@/lib/tectum/enterprise";
import type {
  DivisionId,
  EnterpriseAction,
  EnterpriseApproval,
  EnterpriseAuditEvent,
  EnterpriseFields,
  EnterpriseOrganisation,
  EnterpriseRecord,
  EnterpriseRole,
  EnterpriseSnapshot,
  EnterpriseState,
  EvidenceLevel,
} from "./types";

export class EnterpriseError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const roleRank: Record<EnterpriseRole, number> = {
  VIEWER: 1,
  ANALYST: 2,
  MANAGER: 3,
  EXECUTIVE: 4,
  OWNER: 5,
};

const DIVISION_IDS: DivisionId[] = ["property", "construction", "finance_insurance", "manufacturing", "logistics", "energy", "enterprise"];
const EVIDENCE_LEVELS: EvidenceLevel[] = ["VERIFIED", "CORROBORATED", "INDICATIVE", "ASSUMED", "UNKNOWN"];

function nowIso(): string {
  return new Date().toISOString();
}

function text(value: unknown, field: string, max = 240): string {
  if (typeof value !== "string" || value.trim().length === 0) throw new EnterpriseError("INVALID_FIELD", 400, `${field} is required.`);
  if (value.length > max) throw new EnterpriseError("INVALID_FIELD", 400, `${field} exceeds ${max} characters.`);
  return value.trim();
}

function optionalText(value: unknown, field: string, max = 4000): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new EnterpriseError("INVALID_FIELD", 400, `${field} must be text.`);
  if (value.length > max) throw new EnterpriseError("INVALID_FIELD", 400, `${field} exceeds ${max} characters.`);
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
}

function numberOrUndefined(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) throw new EnterpriseError("INVALID_FIELD", 400, `${field} must be a finite number.`);
  return n;
}

function memberRole(org: EnterpriseOrganisation, userId: string): EnterpriseRole {
  const member = org.members.find((item) => item.userId === userId);
  if (!member) throw new EnterpriseError("FORBIDDEN", 403, "You are not a member of this organisation.");
  return member.role;
}

function requireRole(org: EnterpriseOrganisation, userId: string, minimum: EnterpriseRole): EnterpriseRole {
  const role = memberRole(org, userId);
  if (roleRank[role] < roleRank[minimum]) {
    throw new EnterpriseError("FORBIDDEN", 403, `This action requires ${minimum} access or higher. Your role is ${role}.`);
  }
  return role;
}

function requireOrganisation(state: EnterpriseState, userId: string, requestedOrgId?: string): EnterpriseOrganisation {
  const org = organisationForMember(state, userId, requestedOrgId);
  if (!org) {
    if (requestedOrgId) throw new EnterpriseError("FORBIDDEN", 403, "You do not have access to the requested organisation.");
    throw new EnterpriseError("NO_ORGANISATION", 404, "Create an organisation to begin.");
  }
  return org;
}

function sanitiseFields(raw: unknown, division: DivisionId, kind: string): EnterpriseFields {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new EnterpriseError("INVALID_FIELD", 400, "fields must be an object.");
  const definition = kindDefinition(division, kind);
  if (!definition) throw new EnterpriseError("INVALID_KIND", 400, "Unknown record kind for this division.");
  const allowed = new Map(definition.fields.map((field) => [field.key, field]));
  const result: EnterpriseFields = {};
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > 40) throw new EnterpriseError("INVALID_FIELD", 400, "Too many fields.");
  for (const [key, input] of entries) {
    const schema = allowed.get(key);
    if (!schema) throw new EnterpriseError("INVALID_FIELD", 400, `Unknown field: ${key}`);
    if (input === undefined || input === null || input === "") { result[key] = null; continue; }
    if (schema.type === "number") {
      const n = typeof input === "number" ? input : Number(input);
      if (!Number.isFinite(n)) throw new EnterpriseError("INVALID_FIELD", 400, `${schema.label} must be a finite number.`);
      result[key] = n;
    } else {
      if (typeof input !== "string") throw new EnterpriseError("INVALID_FIELD", 400, `${schema.label} must be text.`);
      if (input.length > 1000) throw new EnterpriseError("INVALID_FIELD", 400, `${schema.label} exceeds 1,000 characters.`);
      result[key] = input.trim();
    }
  }
  for (const field of definition.fields) {
    if (field.required && (result[field.key] === null || result[field.key] === undefined)) {
      throw new EnterpriseError("INVALID_FIELD", 400, `${field.label} is required.`);
    }
  }
  return result;
}

function audit(state: EnterpriseState, orgId: string, event: Omit<EnterpriseAuditEvent, "id" | "orgId" | "createdAt">): void {
  state.audits.push({ id: randomUUID(), orgId, ...event, createdAt: nowIso() });
  if (state.audits.length > 2000) state.audits.splice(0, state.audits.length - 2000);
}

export function buildEnterpriseSnapshot(state: EnterpriseState, userId: string, requestedOrgId?: string): EnterpriseSnapshot {
  const organisation = requireOrganisation(state, userId, requestedOrgId);
  const records = state.records.filter((item) => item.orgId === organisation.id);
  const snapshot = enterpriseCommandSnapshot(records);
  const divisions = DIVISION_IDS.map((division) => summarizeDivision(division, records));
  const organisationKnowledge = state.knowledge.filter((item) => item.orgId === organisation.id);
  const knowledgeVerification = Object.fromEntries(
    DIVISION_IDS.map((division) => [
      division,
      verifyEnterpriseKnowledge(division, organisationKnowledge.filter((item) => item.division === division)),
    ]),
  ) as EnterpriseSnapshot["knowledgeVerification"];
  return {
    organisation,
    organisations: state.organisations
      .filter((org) => org.members.some((member) => member.userId === userId))
      .map((org) => ({
        id: org.id,
        name: org.name,
        industry: org.industry,
        role: org.members.find((member) => member.userId === userId)?.role ?? "VIEWER",
      })),
    snapshot,
    divisions,
    records: [...records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    approvals: state.approvals.filter((item) => item.orgId === organisation.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    documents: state.documents.filter((item) => item.orgId === organisation.id).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    knowledge: [...organisationKnowledge].sort((a, b) => b.retrievedAt.localeCompare(a.retrievedAt)),
    knowledgeVerification,
    measurements: state.measurements.filter((item) => item.orgId === organisation.id),
    insights: state.insights.filter((item) => item.orgId === organisation.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export async function getEnterpriseSnapshot(userId: string, organisationId?: string): Promise<EnterpriseSnapshot> {
  const state = await readEnterpriseState(userId);
  return buildEnterpriseSnapshot(state, userId, organisationId);
}

export async function applyEnterpriseAction(userId: string, raw: unknown): Promise<{ snapshot: EnterpriseSnapshot; organisationId: string }> {
  if (!raw || typeof raw !== "object") throw new EnterpriseError("INVALID_REQUEST", 400, "A valid action is required.");
  const action = raw as EnterpriseAction & { organisationId?: string };
  const org = await mutateEnterpriseState(userId, async (state) => {
    let currentOrg = requireOrganisation(state, userId, action.organisationId);

    switch (action.type) {
      case "create_organisation": {
        const name = text(action.name, "name", 160);
        const organisation: EnterpriseOrganisation = {
          id: randomUUID(),
          name,
          industry: optionalText(action.industry, "industry", 80) ?? "Multi-industry",
          currency: optionalText(action.currency, "currency", 8) ?? "NZD",
          location: optionalText(action.location, "location", 120) ?? "New Zealand",
          createdAt: nowIso(),
          members: [{ userId, role: "OWNER", joinedAt: nowIso() }],
          isSample: false,
        };
        state.organisations.push(organisation);
        state.activeOrgId = organisation.id;
        audit(state, organisation.id, { userId, action: "organisation.create", target: organisation.id, detail: `Created organisation ${name}` });
        return organisation;
      }
      case "switch_organisation": {
        const target = state.organisations.find((item) => item.id === action.organisationId && item.members.some((m) => m.userId === userId));
        if (!target) throw new EnterpriseError("FORBIDDEN", 403, "You cannot access that organisation.");
        state.activeOrgId = target.id;
        return target;
      }
      case "create_record": {
        requireRole(currentOrg, userId, "MANAGER");
        if (!isDivisionId(action.division)) throw new EnterpriseError("INVALID_DIVISION", 400, "Unknown division.");
        const kind = text(action.kind, "kind", 80);
        const fields = sanitiseFields(action.fields ?? {}, action.division, kind);
        const title = text(action.title, "title", 200);
        const level = action.evidenceLevel && EVIDENCE_LEVELS.includes(action.evidenceLevel) ? action.evidenceLevel : "ASSUMED";
        const now = nowIso();
        const record: EnterpriseRecord = {
          id: randomUUID(),
          orgId: currentOrg.id,
          division: action.division,
          kind,
          title,
          status: optionalText(action.status, "status", 60) ?? "RECORDED",
          fields,
          evidence: [{
            id: randomUUID(),
            claim: `Record "${title}" was entered manually from the workspace form.`,
            level,
            source: optionalText(action.source, "source", 300) ?? "Workspace user entry",
            retrievedAt: now,
            explanation: level === "VERIFIED" ? "Marked verified by the user with a named source; independently confirm before external reliance." : "Not independently verified.",
          }],
          createdBy: userId,
          createdAt: now,
          updatedAt: now,
        };
        state.records.push(record);
        audit(state, currentOrg.id, { userId, action: "record.create", target: record.id, detail: `${record.division}/${record.kind}: ${title}` });
        return currentOrg;
      }
      case "update_record": {
        requireRole(currentOrg, userId, "MANAGER");
        const record = state.records.find((item) => item.id === action.recordId && item.orgId === currentOrg.id);
        if (!record) throw new EnterpriseError("NOT_FOUND", 404, "Record not found in this organisation.");
        if (action.title !== undefined) record.title = text(action.title, "title", 200);
        if (action.status !== undefined) record.status = text(action.status, "status", 60);
        if (action.fields !== undefined) {
          record.fields = { ...sanitiseFields({ ...record.fields, ...action.fields }, record.division, record.kind), ...action.fields };
        }
        record.updatedAt = nowIso();
        audit(state, currentOrg.id, { userId, action: "record.update", target: record.id, detail: `Updated ${record.title}` });
        return currentOrg;
      }
      case "delete_record": {
        requireRole(currentOrg, userId, "OWNER");
        const index = state.records.findIndex((item) => item.id === action.recordId && item.orgId === currentOrg.id);
        if (index < 0) throw new EnterpriseError("NOT_FOUND", 404, "Record not found in this organisation.");
        const [removed] = state.records.splice(index, 1);
        state.approvals = state.approvals.filter((approval) => approval.recordId !== removed.id || approval.status !== "PENDING");
        audit(state, currentOrg.id, { userId, action: "record.delete", target: removed.id, detail: `Deleted ${removed.title}` });
        return currentOrg;
      }
      case "request_approval": {
        requireRole(currentOrg, userId, "MANAGER");
        const record = state.records.find((item) => item.id === action.recordId && item.orgId === currentOrg.id);
        if (!record) throw new EnterpriseError("NOT_FOUND", 404, "Record not found in this organisation.");
        const amount = numberOrUndefined(action.amount, "amount") ?? null;
        const approval: EnterpriseApproval = {
          id: randomUUID(),
          orgId: currentOrg.id,
          division: record.division,
          recordId: record.id,
          title: text(action.title, "title", 200),
          description: text(action.description, "description", 2000),
          amount,
          status: "PENDING",
          requestedBy: userId,
          createdAt: nowIso(),
        };
        state.approvals.push(approval);
        record.status = "PENDING APPROVAL";
        record.updatedAt = nowIso();
        audit(state, currentOrg.id, { userId, action: "approval.request", target: approval.id, detail: approval.title });
        return currentOrg;
      }
      case "decide_approval": {
        requireRole(currentOrg, userId, "EXECUTIVE");
        const approval = state.approvals.find((item) => item.id === action.approvalId && item.orgId === currentOrg.id);
        if (!approval) throw new EnterpriseError("NOT_FOUND", 404, "Approval not found in this organisation.");
        if (approval.status !== "PENDING") throw new EnterpriseError("INVALID_STATE", 409, "This approval has already been decided.");
        if (action.decision !== "APPROVED" && action.decision !== "REJECTED") throw new EnterpriseError("INVALID_FIELD", 400, "decision must be APPROVED or REJECTED.");
        approval.status = action.decision;
        approval.decidedBy = userId;
        approval.decisionNote = optionalText(action.note, "note", 1000);
        approval.decidedAt = nowIso();
        const record = state.records.find((item) => item.id === approval.recordId && item.orgId === currentOrg.id);
        if (record) { record.status = action.decision; record.updatedAt = nowIso(); }
        audit(state, currentOrg.id, { userId, action: `approval.${action.decision}`, target: approval.id, detail: `${approval.title}${approval.decisionNote ? ` — ${approval.decisionNote}` : ""}` });
        return currentOrg;
      }
      case "add_knowledge": {
        requireRole(currentOrg, userId, "ANALYST");
        if (!isDivisionId(action.division)) throw new EnterpriseError("INVALID_DIVISION", 400, "Unknown division.");
        const domain = enterpriseDomainDefinition(action.division, text(action.domain, "domain", 60));
        if (!domain) {
          const allowed = enterpriseKnowledgeDomains(action.division).map((item) => item.id).join(", ");
          throw new EnterpriseError("INVALID_DOMAIN", 400, `Unknown knowledge domain for this division. Use one of: ${allowed}`);
        }
        const level = action.level && EVIDENCE_LEVELS.includes(action.level) ? action.level : "UNKNOWN";
        state.knowledge.push({
          id: randomUUID(),
          orgId: currentOrg.id,
          division: action.division,
          domain: domain.id,
          title: text(action.title, "title", 200),
          content: text(action.content, "content", 8000),
          source: text(action.source, "source", 400),
          sourceDate: optionalText(action.sourceDate, "sourceDate", 40),
          retrievedAt: nowIso(),
          jurisdiction: optionalText(action.jurisdiction, "jurisdiction", 80) ?? "Not specified",
          status: "current",
          level,
        });
        audit(state, currentOrg.id, { userId, action: "knowledge.add", target: action.title, detail: `${domain.id} (${level})` });
        return currentOrg;
      }
      case "add_measurement": {
        requireRole(currentOrg, userId, "ANALYST");
        if (!isDivisionId(action.division)) throw new EnterpriseError("INVALID_DIVISION", 400, "Unknown division.");
        const confidence = numberOrUndefined(action.confidencePct, "confidencePct");
        if (confidence === undefined || confidence < 0 || confidence > 100) throw new EnterpriseError("INVALID_FIELD", 400, "confidencePct must be between 0 and 100.");
        state.measurements.push({
          id: randomUUID(),
          orgId: currentOrg.id,
          division: action.division,
          label: text(action.label, "label", 200),
          measured: numberOrUndefined(action.measured, "measured") ?? null,
          estimated: numberOrUndefined(action.estimated, "estimated") ?? null,
          unit: text(action.unit, "unit", 30),
          confidencePct: confidence,
          method: text(action.method, "method", 1000),
          updatedAt: nowIso(),
        });
        audit(state, currentOrg.id, { userId, action: "measurement.add", target: action.label, detail: `confidence ${confidence}%` });
        return currentOrg;
      }
      default:
        throw new EnterpriseError("INVALID_ACTION", 400, "Unknown enterprise action.");
    }

    return currentOrg;
  });

  const state = await readEnterpriseState(userId);
  return { snapshot: buildEnterpriseSnapshot(state, userId, org.id), organisationId: org.id };
}

export async function saveEnterpriseInsight(
  userId: string,
  input: { organisationId?: string; division: DivisionId; question: string; answer: string; provider: string; model: string; status: "COMPLETED" | "PROVIDER_NOT_CONFIGURED" | "FAILED"; toolActivity?: string[] },
): Promise<EnterpriseSnapshot> {
  const organisation = await mutateEnterpriseState(userId, (state) => {
    const org = requireOrganisation(state, userId, input.organisationId);
    requireRole(org, userId, "ANALYST");
    state.insights.push({
      id: randomUUID(),
      orgId: org.id,
      division: input.division,
      question: text(input.question, "question", 2000),
      answer: text(input.answer, "answer", 12000),
      provider: text(input.provider, "provider", 120),
      model: text(input.model, "model", 120),
      status: input.status,
      toolActivity: Array.isArray(input.toolActivity) ? input.toolActivity.slice(0, 20).map(String) : [],
      createdAt: nowIso(),
      createdBy: userId,
    });
    audit(state, org.id, { userId, action: "insight.create", target: input.division, detail: `${input.provider}: ${input.status}` });
    return org;
  });
  const state = await readEnterpriseState(userId);
  return buildEnterpriseSnapshot(state, userId, organisation.id);
}

export function requireWritingRole(identity: CortexIdentity, org: EnterpriseOrganisation, minimum: EnterpriseRole = "MANAGER"): EnterpriseRole {
  return requireRole(org, identity.userId, minimum);
}

export function enterpriseDivisionLabel(division: DivisionId): string {
  return division === "command" ? "Enterprise Command" : DIVISION_DEFINITIONS.find((item) => item.id === division)?.label ?? division;
}
