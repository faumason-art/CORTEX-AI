/**
 * Deterministic enterprise regression suite. Run:
 *   ENTERPRISE_DATA_DIR=/tmp/cortex-enterprise-test npx tsx scripts/verify-enterprise-system.ts
 */
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CortexIdentity } from "../src/lib/cortex/server/identity";
import { applyEnterpriseAction, EnterpriseError, getEnterpriseSnapshot } from "../src/lib/enterprise/engine";
import { ingestDocument, MAX_DOCUMENT_BYTES } from "../src/lib/enterprise/documents";
import { readEnterpriseState, mutateEnterpriseState, readOriginalDocument } from "../src/lib/enterprise/store";
import { enterpriseKnowledgeDomains, verifyEnterpriseKnowledge } from "../src/lib/tectum/enterprise";
import { ENTERPRISE_CORTEX_AGENTS, enterpriseAgentPlan } from "../src/lib/enterprise/agents";

let passed = 0;
async function check(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}
function metric(snapshot: { metrics: Array<{ key: string; value: number | null }> }, key: string) {
  const found = snapshot.metrics.find((item) => item.key === key);
  assert.ok(found, `Missing metric ${key}`);
  return found.value;
}
function identityFor(userId: string): CortexIdentity {
  return { userId } as CortexIdentity;
}

async function main() {
const root = await fs.mkdtemp(path.join(os.tmpdir(), "cortex-enterprise-"));
process.env.ENTERPRISE_DATA_DIR = root;
const ownerId = "enterprise-owner-test";
const colleagueId = "enterprise-colleague-test";
const outsiderId = "enterprise-outsider-test";

try {
  const initial = await getEnterpriseSnapshot(ownerId);
  assert.equal(initial.organisation.isSample, true, "Fresh workspace must be labelled sample");
  assert.ok(initial.records.length >= 9, "Sample data must span every division");
  for (const division of ["property", "construction", "finance_insurance", "manufacturing", "logistics", "energy", "enterprise"] as const) {
    const detail = initial.divisions.find((item) => item.division === division);
    assert.ok(detail, `Missing division ${division}`);
    assert.ok(detail.metrics.length >= 2, `${division} must calculate metrics`);
    assert.ok(detail.metrics.every((item) => item.value === null || Number.isFinite(item.value)), `${division} has invalid number`);
    assert.ok(detail.alerts.every((item) => (item.recordId ?? "").length > 0 && item.detail.length > 0), `${division} alert must trace to record`);
  }
  await check("sample property calculations use deterministic formulas", () => {
    const property = initial.divisions.find((item) => item.division === "property")!;
    assert.equal(metric(property, "noi"), 56380);
    assert.equal(metric(property, "totalCost"), 1310000);
    assert.equal(metric(property, "capRatePct"), 4.3);
    assert.ok((property.metrics.find((item) => item.key === "capRatePct")?.formula ?? "").includes("NOI"));
  });
  await check("sample finance calculations and forecasts", () => {
    const finance = initial.divisions.find((item) => item.division === "finance_insurance")!;
    assert.equal(metric(finance, "netProfit"), 1100000);
    assert.equal(metric(finance, "currentRatio"), 1.55);
    assert.equal(metric(finance, "quickRatio"), 1.27);
    assert.equal(metric(finance, "netCashMovement"), 300000);
    assert.equal(finance.metrics.find((item) => item.key === "netProfit")?.formula, "revenue − expenses");
  });
  await check("sample manufacturing OEE combines availability, performance and quality", () => {
    const manufacturing = initial.divisions.find((item) => item.division === "manufacturing")!;
    const availability = 9400 / 12000 * 100;
    const performance = (4 * 1150) / (9400 * 60) * 100;
    const quality = 1100 / 1150 * 100;
    const expected = Math.round(availability / 100 * performance / 100 * quality / 100 * 100 * 100) / 100;
    const actual = metric(manufacturing, "oeePct");
    assert.equal(actual, expected);
    assert.ok(initial.divisions.find((item) => item.division === "energy")!.metrics.some((m) => m.key === "scope2EmissionsTonnes"));
    assert.ok(initial.divisions.find((item) => item.division === "logistics")!.metrics.some((m) => m.key === "stockCoverDays") || initial.records.some((r) => r.division === "logistics"));
  });

  await check("organisation isolation and active organisation", async () => {
    await applyEnterpriseAction(ownerId, { type: "create_organisation", name: "Acme Holdings", industry: "Mixed enterprise", currency: "NZD" });
    const owned = await getEnterpriseSnapshot(ownerId);
    assert.equal(owned.organisation.isSample, false);
    assert.equal(owned.organisation.name, "Acme Holdings");
    assert.equal(owned.records.length, 0, "Owned organisation must not inherit sample records");
    await assert.rejects(
      () => getEnterpriseSnapshot(outsiderId, owned.organisation.id),
      (error: unknown) => error instanceof EnterpriseError && error.status === 403,
    );
    assert.notEqual((await getEnterpriseSnapshot(outsiderId)).organisation.id, owned.organisation.id);
  });

  const orgId = (await getEnterpriseSnapshot(ownerId)).organisation.id;
  await check("enterprise record creation across all seven divisions", async () => {
    const inputs = [
      ["property", "property_investment", { purchasePrice: 1000000, annualRent: 80000, operatingExpenses: 20000, vacancyRatePct: 5, loanAmount: 0, expectedGrowthPct: 3 }],
      ["construction", "construction_project", { contractValue: 5000000, budgetCost: 4000000, actualCost: 1000000, plannedProgressPct: 25, actualProgressPct: 20, elapsedDays: 100, approvedDays: 400, variationAmount: 50000 }],
      ["finance_insurance", "financial_period", { revenue: 1200000, expenses: 1000000, currentAssets: 800000, inventory: 100000, currentLiabilities: 500000, receivables: 150000, payables: 90000, debt: 400000, equity: 700000, cash: 300000, operatingCashFlow: 210000, investingCashFlow: -80000, financingCashFlow: -50000 }],
      ["manufacturing", "production_run", { plannedMinutes: 9000, runTimeMinutes: 7000, idealCycleSeconds: 5, unitsProduced: 850, goodUnits: 820, capacityUnits: 1000, downtimeMinutes: 2000, scrapCost: 10000 }],
      ["logistics", "shipment", { plannedDays: 20, actualDays: 24, freightCost: 32000, budgetFreight: 30000, cargoValue: 500000, disruptionProbabilityPct: 25 }],
      ["energy", "energy_consumption", { kwh: 250000, baselineKwh: 200000, costPerKwh: 0.3, renewableKwh: 100000, emissionsFactorKgPerKwh: 0.15 }],
      ["enterprise", "capital_request", { investmentAmount: 2000000, annualNetCashFlow: 300000, expectedLifeYears: 10, discountRatePct: 10, terminalValue: 800000 }],
    ] as const;
    for (const [division, kind, fields] of inputs) {
      const result = await applyEnterpriseAction(ownerId, {
        type: "create_record", organisationId: orgId, division, kind,
        title: `${division} imported fact`, fields, status: "RECORDED", evidenceLevel: "VERIFIED", source: "Owner worksheet",
      });
      assert.equal(result.organisationId, orgId);
      assert.ok(result.snapshot.records.some((record) => record.title === `${division} imported fact`));
    }
    const snapshot = await getEnterpriseSnapshot(ownerId);
    assert.ok(snapshot.snapshot.alerts.length > 0, "Command snapshot should aggregate material alerts");
    assert.ok(snapshot.snapshot.metrics.length >= 3, "Command snapshot should expose portfolio metrics");
  });

  await check("input validation rejects unknown fields and invalid numbers", async () => {
    await assert.rejects(
      () => applyEnterpriseAction(ownerId, { type: "create_record", organisationId: orgId, division: "property", kind: "property_investment", title: "Bad", fields: { injectedField: 4 } }),
      (error: unknown) => error instanceof EnterpriseError && error.status === 400,
    );
    await assert.rejects(
      () => applyEnterpriseAction(ownerId, { type: "create_record", organisationId: orgId, division: "property", kind: "property_investment", title: "Bad", fields: { purchasePrice: "not-a-number" } }),
      (error: unknown) => error instanceof EnterpriseError,
    );
  });

  await check("role permissions, approval request and executive decision", async () => {
    await mutateEnterpriseState(ownerId, (state) => {
      const org = state.organisations.find((item) => item.id === orgId)!;
      org.members.push({ userId: colleagueId, role: "VIEWER", joinedAt: new Date().toISOString() });
    });
    const record = (await getEnterpriseSnapshot(ownerId)).records[0];
    await assert.rejects(
      () => applyEnterpriseAction(colleagueId, { type: "create_record", organisationId: orgId, division: "property", kind: "property_investment", title: "Viewer attempt", fields: {} }),
      (error: unknown) => error instanceof EnterpriseError && error.status === 403,
    );
    await mutateEnterpriseState(ownerId, (state) => {
      const org = state.organisations.find((item) => item.id === orgId)!;
      const member = org.members.find((item) => item.userId === colleagueId)!;
      member.role = "MANAGER";
    });
    const approvalResult = await applyEnterpriseAction(colleagueId, {
      type: "request_approval", organisationId: orgId, recordId: record.id,
      title: "Capital approval", description: "Approve capital allocation", amount: 250000,
    });
    const pending = approvalResult.snapshot.approvals.find((item) => item.status === "PENDING");
    assert.ok(pending, "Approval should be pending");
    await assert.rejects(
      () => applyEnterpriseAction(colleagueId, { type: "decide_approval", organisationId: orgId, approvalId: pending.id, decision: "APPROVED" }),
      (error: unknown) => error instanceof EnterpriseError && error.status === 403,
    );
    const decided = await applyEnterpriseAction(ownerId, { type: "decide_approval", organisationId: orgId, approvalId: pending.id, decision: "APPROVED", note: "Approved by owner" });
    assert.equal(decided.snapshot.approvals.find((item) => item.id === pending.id)?.status, "APPROVED");
    assert.equal(decided.snapshot.records.find((item) => item.id === record.id)?.status, "APPROVED");
  });

  await check("knowledge, measurement ledger and audit trail", async () => {
    const knowledge = await applyEnterpriseAction(ownerId, {
      type: "add_knowledge", organisationId: orgId, division: "property", domain: "valuation_market",
      title: "Site note", content: "Council constraints must be independently verified.", source: "Owner upload",
      sourceDate: "2026-12-20", jurisdiction: "New Zealand", level: "INDICATIVE",
    });
    assert.ok(knowledge.snapshot.knowledge.some((item) => item.title === "Site note" && item.level === "INDICATIVE"));
    const verification = knowledge.snapshot.knowledgeVerification.property;
    assert.equal(verification?.totalDomains, enterpriseKnowledgeDomains("property").length);
    assert.equal(verification?.coveredDomains, 1);
    assert.equal(verification?.coverageStatus, "PARTIAL");
    assert.ok((verification?.gaps.length ?? 0) > 0);
    assert.ok((verification?.challengeQuestions.length ?? 0) > 0);
    for (const division of ["command", "property", "construction", "finance_insurance", "manufacturing", "logistics", "energy", "enterprise"] as const) {
      const domains = enterpriseKnowledgeDomains(division);
      assert.ok(domains.length >= 4);
      assert.equal(new Set(domains.map((item) => item.id)).size, domains.length);
      const plan = enterpriseAgentPlan(division);
      assert.ok(ENTERPRISE_CORTEX_AGENTS.some((agent) => agent.id === plan.primary));
      assert.equal(plan.collaborators[0], plan.primary);
      assert.ok(plan.collaborators.includes(plan.challengeAgentId));
    }
    assert.equal(verifyEnterpriseKnowledge("energy", []).coverageStatus, "NONE");
    await assert.rejects(
      () => applyEnterpriseAction(ownerId, {
        type: "add_knowledge", organisationId: orgId, division: "property", domain: "property",
        title: "Legacy free-form domain", content: "This domain id is not part of the property taxonomy.", source: "Test fixture", level: "UNKNOWN",
      }),
      (error: unknown) => error instanceof EnterpriseError && error.code === "INVALID_DOMAIN",
    );
    const measured = await applyEnterpriseAction(ownerId, {
      type: "add_measurement", organisationId: orgId, division: "enterprise", label: "Underwriting accuracy",
      measured: 94.5, estimated: 6.1, unit: "%", confidencePct: 80, method: "Measured against actual outcomes over two quarters.",
    });
    assert.ok(measured.snapshot.measurements.some((item) => item.label === "Underwriting accuracy" && item.measured === 94.5));
    const state = await readEnterpriseState(ownerId);
    assert.ok(state.audits.some((event) => event.action === "knowledge.add"));
    assert.ok(state.audits.some((event) => event.action === "approval.APPROVED"));
  });

  await check("CSV document extracted, quoted as indicative, and original preserved", async () => {
    const bytes = new TextEncoder().encode("property,market,rent\nAuckland,residential,78000\n");
    const uploaded = await ingestDocument(identityFor(ownerId), {
      organisationId: orgId,
      requestedDivision: "property",
      filename: "property data.csv",
      mimeType: "text/csv",
      bytes,
    });
    assert.equal(uploaded.document.status, "EXTRACTED");
    assert.equal(uploaded.document.division, "property");
    assert.ok(uploaded.document.text.includes("78000"));
    assert.ok(uploaded.document.evidence.length > 0);
    assert.ok(uploaded.document.evidence.every((item) => item.level === "INDICATIVE" && item.source === "property data.csv"));
    const original = await readOriginalDocument(ownerId, uploaded.document.id);
    assert.equal(original.toString(), "property,market,rent\nAuckland,residential,78000\n");

    const outsiderState = await readEnterpriseState(outsiderId);
    assert.ok(!outsiderState.documents.some((doc) => doc.id === uploaded.document.id));
    await assert.rejects(
      () => readOriginalDocument(outsiderId, uploaded.document.id),
      (error: unknown) => Boolean(error),
    );
  });

  await check("document limits and unsupported formats are enforced", async () => {
    await assert.rejects(
      () => ingestDocument(identityFor(ownerId), { organisationId: orgId, filename: "script.exe", mimeType: "application/octet-stream", bytes: new Uint8Array([1, 2, 3]) }),
      (error: unknown) => error instanceof EnterpriseError && error.status === 415,
    );
    await assert.rejects(
      () => ingestDocument(identityFor(ownerId), { organisationId: orgId, filename: "large.txt", mimeType: "text/plain", bytes: new Uint8Array(MAX_DOCUMENT_BYTES + 1) }),
      (error: unknown) => error instanceof EnterpriseError && error.status === 413,
    );
    await assert.rejects(
      () => ingestDocument(identityFor(outsiderId), { organisationId: orgId, filename: "x.csv", mimeType: "text/csv", bytes: new TextEncoder().encode("x\n1") }),
      (error: unknown) => error instanceof EnterpriseError && error.status === 403,
    );
  });

  console.log(`\n${passed} enterprise checks passed.`);
} finally {
  delete process.env.ENTERPRISE_DATA_DIR;
  await fs.rm(root, { recursive: true, force: true });
}
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
