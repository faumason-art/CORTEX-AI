import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  DivisionId,
  EnterpriseOrganisation,
  EnterpriseRecord,
  EnterpriseState,
} from "./types";

const SCHEMA_VERSION = 1 as const;
const LOCK_TTL_MS = 30_000;
const LOCK_WAIT_MS = 10_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function enterpriseDataRoot(): string {
  const configured = process.env.ENTERPRISE_DATA_DIR?.trim();
  return configured && configured.length > 0
    ? path.resolve(configured)
    : path.join(process.cwd(), ".cortex-data", "enterprise");
}

export function tenantKey(userId: string): string {
  return createHash("sha256").update(`enterprise:${userId}`).digest("hex").slice(0, 40);
}

export function tenantDirectory(userId: string): string {
  return path.join(enterpriseDataRoot(), "tenants", tenantKey(userId));
}

export function tenantStatePath(userId: string): string {
  return path.join(tenantDirectory(userId), "state.json");
}

export function tenantDocumentsDirectory(userId: string): string {
  return path.join(tenantDirectory(userId), "documents");
}

function stateFilePath(): string {
  return path.join(enterpriseDataRoot(), "state.json");
}

function sharedDocumentsDirectory(): string {
  return path.join(enterpriseDataRoot(), "documents");
}

async function withLock<T>(_userId: string, task: () => Promise<T>): Promise<T> {
  const dir = enterpriseDataRoot();
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const lock = path.join(dir, "state.lock");
  const started = Date.now();
  let handle: Awaited<ReturnType<typeof fs.open>> | null = null;
  while (!handle) {
    try {
      handle = await fs.open(lock, "wx", 0o600);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      try {
        const stat = await fs.stat(lock);
        if (Date.now() - stat.mtimeMs > LOCK_TTL_MS) await fs.rm(lock, { force: true });
      } catch {
        // Lock may have been removed between stat and rm; retry acquisition.
      }
      if (Date.now() - started > LOCK_WAIT_MS) throw new Error("The enterprise workspace is busy. Please retry.");
      await sleep(35);
    }
  }
  try {
    await handle.writeFile(`${process.pid}:${Date.now()}`);
    return await task();
  } finally {
    await handle.close().catch(() => undefined);
    await fs.rm(lock, { force: true }).catch(() => undefined);
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function sampleRecord(
  orgId: string,
  userId: string,
  division: DivisionId,
  kind: string,
  title: string,
  fields: EnterpriseRecord["fields"],
  status = "SAMPLE",
): EnterpriseRecord {
  const time = nowIso();
  return {
    id: randomUUID(),
    orgId,
    division,
    kind,
    title,
    status,
    fields,
    evidence: [{
      id: randomUUID(),
      claim: `${title} is clearly marked sample workspace data.`,
      level: "ASSUMED",
      source: "CORTEX sample workspace",
      retrievedAt: time,
      explanation: "Illustrative figures created to demonstrate calculations. Replace with your own recorded data before relying on outputs.",
    }],
    createdBy: userId,
    createdAt: time,
    updatedAt: time,
  };
}

function createSampleState(userId: string): EnterpriseState {
  const time = nowIso();
  const orgId = randomUUID();
  const organisation: EnterpriseOrganisation = {
    id: orgId,
    name: "Northstar Sample Group",
    industry: "Multi-industry",
    currency: "NZD",
    location: "New Zealand",
    createdAt: time,
    members: [{ userId, role: "OWNER", joinedAt: time }],
    isSample: true,
  };
  const records: EnterpriseRecord[] = [
    sampleRecord(orgId, userId, "property", "property_investment", "Sample: Auckland investment property", {
      purchasePrice: 1250000, refurbishment: 60000, annualRent: 78000, operatingExpenses: 18500,
      vacancyRatePct: 4, loanAmount: 800000, interestRatePct: 6.45, loanTermYears: 30, expectedGrowthPct: 4.5,
    }),
    sampleRecord(orgId, userId, "property", "property_development", "Sample: Eight-unit development site", {
      landCost: 900000, constructionCost: 2400000, professionalFees: 180000, financeCost: 220000,
      contingencyPct: 8, grossRevenue: 4400000, units: 8, floorAreaSqm: 620,
    }),
    sampleRecord(orgId, userId, "property", "property_operations", "Sample: Managed rental portfolio", {
      scheduledRent: 410000, collectedRent: 389000, arrears: 21000, maintenanceCost: 48000, serviceCost: 57000, occupancyPct: 92,
    }),
    sampleRecord(orgId, userId, "construction", "construction_project", "Sample: Civic infrastructure programme", {
      contractValue: 12000000, budgetCost: 8000000, actualCost: 3100000, plannedProgressPct: 30,
      actualProgressPct: 27, variationAmount: 180000, retentionPct: 5, elapsedDays: 151, approvedDays: 420,
    }),
    sampleRecord(orgId, userId, "finance_insurance", "financial_period", "Sample: Trading group year to date", {
      revenue: 8200000, expenses: 7100000, currentAssets: 3400000, inventory: 600000,
      currentLiabilities: 2200000, receivables: 1300000, payables: 900000, debt: 2400000,
      equity: 3100000, cash: 1000000, operatingCashFlow: 800000, investingCashFlow: -300000,
      financingCashFlow: -200000, period: "Year to date (sample)",
    }),
    sampleRecord(orgId, userId, "finance_insurance", "insurance_policy", "Sample: Commercial property cover", {
      premium: 180000, annualLimit: 8000000, deductible: 25000, claimsCount: 4,
      paidClaims: 120000, reservedClaims: 65000, insuredValue: 10500000, insurer: "Sample placement", coverType: "Property",
    }),
    sampleRecord(orgId, userId, "manufacturing", "production_run", "Sample: Line 2 monthly run", {
      plannedMinutes: 12000, runTimeMinutes: 9400, idealCycleSeconds: 4, unitsProduced: 1150,
      goodUnits: 1100, capacityUnits: 1400, downtimeMinutes: 2600, scrapCost: 18500,
    }),
    sampleRecord(orgId, userId, "logistics", "supplier_terms", "Sample: Primary packaging supplier", {
      otdPct: 86, defectPpm: 800, leadTimeDays: 32, contractedLeadDays: 21, unitCost: 12.4, spend: 2100000,
    }),
    sampleRecord(orgId, userId, "logistics", "shipment", "Sample: Inbound component shipment", {
      plannedDays: 18, actualDays: 22, freightCost: 46000, budgetFreight: 38000,
      cargoValue: 640000, disruptionProbabilityPct: 20, origin: "Origin (sample)", destination: "Destination (sample)", supplier: "Sample supplier",
    }),
    sampleRecord(orgId, userId, "energy", "energy_consumption", "Sample: Primary site electricity", {
      kwh: 480000, baselineKwh: 410000, costPerKwh: 0.28, renewableKwh: 165000,
      emissionsFactorKgPerKwh: 0.12, site: "Primary site (sample)", period: "Latest reported month",
    }),
    sampleRecord(orgId, userId, "energy", "energy_asset", "Sample: Distribution asset", {
      capacityMw: 40, availableMw: 33, operatingHours: 690, periodHours: 720,
      downtimeHours: 92, maintenanceCost: 140000, ageYears: 18, failures: 3, generatedMwh: 21000,
    }),
    sampleRecord(orgId, userId, "enterprise", "capital_request", "Sample: Processing line expansion", {
      investmentAmount: 4000000, annualNetCashFlow: 620000, expectedLifeYears: 10,
      discountRatePct: 11, terminalValue: 2000000, strategicRiskPct: 5, sponsor: "Operations (sample)",
    }),
    sampleRecord(orgId, userId, "enterprise", "business_unit", "Sample: Distribution business unit", {
      revenue: 14200000, operatingProfit: 1680000, expenses: 12520000, cashFlow: 1510000,
      priorRevenue: 13700000, capitalEmployed: 9200000, riskScore: 44,
    }),
  ];
  return {
    schemaVersion: SCHEMA_VERSION,
    activeOrgId: orgId,
    activeOrgByUser: { [userId]: orgId },
    organisations: [organisation],
    records,
    approvals: [{
      id: randomUUID(),
      orgId,
      division: "enterprise",
      recordId: records[records.length - 2].id,
      title: "Sample approval: Processing line expansion",
      description: "Demonstration approval gate for a sample capital request. No real money is moved.",
      amount: 4000000,
      status: "PENDING",
      requestedBy: userId,
      createdAt: time,
    }],
    documents: [],
    knowledge: [{
      id: randomUUID(),
      orgId,
      division: "enterprise",
      domain: "enterprise",
      title: "Sample workspace note",
      content: "This workspace begins with clearly labelled sample records. Calculations run on those fields; they are not verified external facts.",
      source: "CORTEX sample workspace",
      retrievedAt: time,
      jurisdiction: "Not applicable",
      status: "current",
      level: "ASSUMED",
    }],
    measurements: [
      {
        id: randomUUID(),
        orgId,
        division: "property",
        label: "Sample underwriting accuracy",
        measured: null,
        estimated: 6.1,
        unit: "data completeness",
        confidencePct: 35,
        method: "Estimated from sample field coverage; no actual outcome has been measured.",
        updatedAt: time,
      },
    ],
    insights: [],
    audits: [],
    createdAt: time,
    updatedAt: time,
  };
}

export function emptyState(): EnterpriseState {
  const time = nowIso();
  return {
    schemaVersion: SCHEMA_VERSION,
    activeOrgId: null,
    activeOrgByUser: {},
    organisations: [],
    records: [],
    approvals: [],
    documents: [],
    knowledge: [],
    measurements: [],
    insights: [],
    audits: [],
    createdAt: time,
    updatedAt: time,
  };
}

function normaliseState(value: unknown): EnterpriseState {
  if (!value || typeof value !== "object") return emptyState();
  const candidate = value as Partial<EnterpriseState>;
  const rawActiveByUser = candidate.activeOrgByUser;
  const activeOrgByUser =
    rawActiveByUser && typeof rawActiveByUser === "object"
      ? Object.fromEntries(
          Object.entries(rawActiveByUser).filter(
            ([, value]) => typeof value === "string" || value === null,
          ),
        )
      : {};
  return {
    schemaVersion: 1,
    activeOrgId: candidate.activeOrgId ?? null,
    activeOrgByUser,
    organisations: Array.isArray(candidate.organisations) ? candidate.organisations : [],
    records: Array.isArray(candidate.records) ? candidate.records : [],
    approvals: Array.isArray(candidate.approvals) ? candidate.approvals : [],
    documents: Array.isArray(candidate.documents) ? candidate.documents : [],
    knowledge: Array.isArray(candidate.knowledge) ? candidate.knowledge : [],
    measurements: Array.isArray(candidate.measurements) ? candidate.measurements : [],
    insights: Array.isArray(candidate.insights) ? candidate.insights : [],
    audits: Array.isArray(candidate.audits) ? candidate.audits : [],
    createdAt: candidate.createdAt ?? nowIso(),
    updatedAt: candidate.updatedAt ?? nowIso(),
  };
}

function activeOrgForUser(state: EnterpriseState, userId: string): string | null {
  const memberOrgs = state.organisations.filter((org) =>
    org.members.some((member) => member.userId === userId),
  );
  const mapped = state.activeOrgByUser[userId];
  if (mapped && memberOrgs.some((org) => org.id === mapped)) return mapped;
  return memberOrgs[0]?.id ?? null;
}

function ensureUserWorkspace(state: EnterpriseState, userId: string): boolean {
  let changed = false;
  const hasMembership = state.organisations.some((org) =>
    org.members.some((member) => member.userId === userId),
  );
  if (!hasMembership) {
    const sample = createSampleState(userId);
    state.organisations.push(...sample.organisations);
    state.records.push(...sample.records);
    state.approvals.push(...sample.approvals);
    state.documents.push(...sample.documents);
    state.knowledge.push(...sample.knowledge);
    state.measurements.push(...sample.measurements);
    state.insights.push(...sample.insights);
    state.audits.push(...sample.audits);
    Object.assign(state.activeOrgByUser, sample.activeOrgByUser);
    changed = true;
  }
  const active = activeOrgForUser(state, userId);
  if (state.activeOrgByUser[userId] !== active) {
    state.activeOrgByUser[userId] = active;
    changed = true;
  }
  return changed;
}

function filterStateForUser(state: EnterpriseState, userId: string): EnterpriseState {
  const organisations = state.organisations.filter((org) =>
    org.members.some((member) => member.userId === userId),
  );
  const orgIds = new Set(organisations.map((org) => org.id));
  const activeOrgId = activeOrgForUser(state, userId);
  return {
    ...state,
    activeOrgId,
    activeOrgByUser: { [userId]: activeOrgId },
    organisations,
    records: state.records.filter((item) => orgIds.has(item.orgId)),
    approvals: state.approvals.filter((item) => orgIds.has(item.orgId)),
    documents: state.documents.filter((item) => orgIds.has(item.orgId)),
    knowledge: state.knowledge.filter((item) => orgIds.has(item.orgId)),
    measurements: state.measurements.filter((item) => orgIds.has(item.orgId)),
    insights: state.insights.filter((item) => orgIds.has(item.orgId)),
    audits: state.audits.filter((item) => orgIds.has(item.orgId)),
  };
}

async function loadUnlocked(userId: string): Promise<EnterpriseState> {
  let state: EnterpriseState;
  let changed = false;
  try {
    const raw = await fs.readFile(stateFilePath(), "utf8");
    state = normaliseState(JSON.parse(raw));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw error;
    state = emptyState();
    changed = true;
  }
  if (ensureUserWorkspace(state, userId)) changed = true;
  if (changed) await persistUnlocked(userId, state);
  return state;
}

async function persistUnlocked(_userId: string, state: EnterpriseState): Promise<void> {
  const dir = enterpriseDataRoot();
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  state.updatedAt = nowIso();
  const target = stateFilePath();
  const temp = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
  await fs.rename(temp, target);
}

export async function readEnterpriseState(userId: string): Promise<EnterpriseState> {
  return withLock(userId, async () => filterStateForUser(await loadUnlocked(userId), userId));
}

export async function mutateEnterpriseState<T>(
  userId: string,
  mutate: (state: EnterpriseState) => T | Promise<T>,
): Promise<T> {
  return withLock(userId, async () => {
    const state = await loadUnlocked(userId);
    state.activeOrgId = activeOrgForUser(state, userId);
    const result = await mutate(state);
    const currentActive = state.activeOrgId;
    const remainsMember =
      !!currentActive &&
      state.organisations.some(
        (org) => org.id === currentActive && org.members.some((member) => member.userId === userId),
      );
    const nextActive = remainsMember ? currentActive : activeOrgForUser(state, userId);
    state.activeOrgByUser[userId] = nextActive;
    state.activeOrgId = nextActive;
    state.updatedAt = nowIso();
    await persistUnlocked(userId, state);
    return result;
  });
}

export function organisationForMember(
  state: EnterpriseState,
  userId: string,
  requestedOrgId?: string | null,
): EnterpriseOrganisation | null {
  const candidates = state.organisations.filter((org) => org.members.some((member) => member.userId === userId));
  if (candidates.length === 0) return null;
  if (requestedOrgId) return candidates.find((org) => org.id === requestedOrgId) ?? null;
  const active = activeOrgForUser(state, userId);
  return candidates.find((org) => org.id === active) ?? candidates[0];
}

export async function saveOriginalDocument(_userId: string, documentId: string, bytes: Uint8Array): Promise<string> {
  const dir = sharedDocumentsDirectory();
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const filename = `${documentId}.bin`;
  await fs.writeFile(path.join(dir, filename), bytes, { mode: 0o600 });
  return filename;
}

export async function readOriginalDocument(userId: string, documentId: string): Promise<Buffer> {
  if (!/^[a-f0-9-]{16,64}$/i.test(documentId)) throw new Error("Invalid document id.");
  const state = await readEnterpriseState(userId);
  if (!state.documents.some((document) => document.id === documentId)) {
    throw new Error("Document not found or access denied for this organisation.");
  }
  return fs.readFile(path.join(sharedDocumentsDirectory(), `${documentId}.bin`));
}

export async function deleteOriginalDocument(_userId: string, documentId: string): Promise<void> {
  if (!/^[a-f0-9-]{16,64}$/i.test(documentId)) return;
  await fs.rm(path.join(sharedDocumentsDirectory(), `${documentId}.bin`), { force: true });
}
