/**
 * Deterministic evaluation suite for the CORTEX intelligence layer.
 * Run with: tsx scripts/evaluate-cortex-intelligence.ts
 *
 * Uses no external provider, database or API key. The model-backed orchestration
 * test uses an explicit local fixture provider so it verifies the real engine
 * pipeline (analysis, plan, specialists, routing, verification, memory) end to end.
 */
import assert from "node:assert/strict";
import {
  CortexEngine,
  InMemoryCortexMemory,
  InMemoryCortexStorage,
  type CortexMemory,
  type CortexProvider,
  type CortexProviderRequest,
  type CortexProviderResult,
} from "../src/lib/cortex/core";
import {
  analyseFinances,
  irrCalculation,
  npvCalculation,
  npvSensitivity,
  waccCalculation,
} from "../src/lib/cortex/finance";
import {
  analyseTask,
  CortexModelRouter,
  createPlan,
  detectContradictions,
  extractStructuredMemories,
  formatMemoryContext,
  selectSpecialists,
  validateToolArguments,
} from "../src/lib/cortex/reasoning";

const results: Array<{ name: string; passed: boolean; detail?: string }> = [];

async function check(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({
      name,
      passed: false,
      detail: error instanceof Error ? error.message : String(error),
    });
    console.error(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function approx(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, received ${actual}`,
  );
}

const complexQuestion =
  "Assess whether I should buy a $1,200,000 Auckland rental property: calculate the after-tax cash flow under New Zealand tax rules, check the zoning and resource consent risk, and challenge the yield assumptions. What is the NPV and how do I structure the loan?";

async function main(): Promise<void> {
await check("task analysis detects a complex multi-domain property question", () => {
  const analysis = analyseTask(complexQuestion, "PROPERTY");
  assert.equal(analysis.complexity, 3);
  assert.ok(analysis.domains.length >= 2, "Expected at least two intelligence domains");
  assert.equal(analysis.requiresCalculation, true);
  assert.equal(analysis.requiresVerification, true);
  assert.ok(analysis.subQuestions.length > 0, "Expected decomposed sub-questions");
  assert.ok(Array.isArray(analysis.missingInformation));
  const vagueAnalysis = analyseTask(
    "Is this property viable? Calculate the yield and check the tax law.",
    "PROPERTY",
  );
  assert.ok(
    vagueAnalysis.missingInformation.length > 0,
    "Expected explicit missing-information warnings for an underspecified question",
  );

  const selection = selectSpecialists("PROPERTY", undefined, analysis);
  assert.ok(selection.specialists.length >= 2, "Expected specialist collaboration");

  const plan = createPlan(analysis, complexQuestion, "PROPERTY");
  assert.ok(plan.steps.some((step) => step.id === "step_verify"));
  assert.ok(plan.steps.some((step) => step.id === "step_challenge"));
  assert.ok(plan.steps.length >= 4);
});

await check("deterministic NPV, IRR, WACC and sensitivity calculations", () => {
  const flows = [-1000, 600, 600];
  const npv = npvCalculation(0.1, flows);
  approx(npv.result.npv, 41.322314, 0.0001, "NPV");
  assert.ok(npv.steps.length >= 3);
  assert.ok(npv.formula.includes("Σ") || npv.formula.includes("NPV"));

  const irr = irrCalculation([-100, 60, 60]);
  assert.ok(irr.result.irrPct !== null);
  approx(irr.result.irrPct ?? 0, 13.0662, 0.01, "IRR percentage");

  const wacc = waccCalculation({
    equityValue: 60,
    costOfEquityPct: 10,
    debtValue: 40,
    costOfDebtPct: 5,
    taxRatePct: 28,
  });
  approx(wacc.result.waccPct, 7.44, 0.0001, "WACC percentage");

  const sensitivity = npvSensitivity(flows, 0.1, [-2, 0, 2]);
  assert.equal(sensitivity.result.rows.length, 3);
  assert.ok(
    (sensitivity.result.rows[0].npv ?? 0) > (sensitivity.result.rows[2].npv ?? 0),
    "Higher discount rates should reduce NPV",
  );
});

await check("financial statement ratio analysis is transparent and numerically correct", () => {
  const report = analyseFinances({
    currentAssets: 2000,
    inventory: 500,
    currentLiabilities: 1000,
    totalAssets: 5000,
    totalLiabilities: 3000,
    totalEquity: 2000,
    revenue: 10000,
    costOfSales: 6000,
    operatingProfit: 1500,
    netIncome: 1000,
    interestExpense: 300,
  });
  approx(report.result.currentRatio ?? 0, 2, 0.0001, "Current ratio");
  approx(report.result.quickRatio ?? 0, 1.5, 0.0001, "Quick ratio");
  approx(report.result.workingCapital, 1000, 0.01, "Working capital");
  approx(report.result.debtToEquity ?? 0, 1.5, 0.0001, "Debt-to-equity");
  approx(report.result.interestCoverage ?? 0, 5, 0.0001, "Interest coverage");
  approx(report.result.grossMarginPct ?? 0, 40, 0.0001, "Gross margin");
  approx(report.result.netMarginPct ?? 0, 10, 0.0001, "Net margin");
  approx(report.result.returnOnEquityPct ?? 0, 50, 0.0001, "Return on equity");
  assert.ok(report.steps.length >= 4);
  assert.ok(report.limitations.length > 0);
});

await check("adaptive model router selects deep model and falls back after failure", async () => {
  const failingProvider: CortexProvider = {
    name: "fixture-failing",
    async complete(): Promise<CortexProviderResult> {
      throw new Error("primary model unavailable");
    },
  };
  const workingProvider: CortexProvider = {
    name: "fixture-working",
    async complete(): Promise<CortexProviderResult> {
      return { content: "fallback-ok" };
    },
  };

  const router = new CortexModelRouter()
    .register({ id: "deep", provider: failingProvider, model: "fixture-deep", tier: "deep", supportsTools: true })
    .register({ id: "balanced", provider: workingProvider, model: "fixture-balanced", tier: "all", supportsTools: true });

  const route = router.route({
    complexity: 3,
    mode: "PROPERTY",
    purpose: "main",
    needsTools: true,
  });
  assert.equal(route.tier, "deep");

  const outcome = await router.complete(
    { model: "ignored", messages: [{ role: "user", content: "fixture" }] },
    { complexity: 3, mode: "PROPERTY", purpose: "main", needsTools: true },
  );
  assert.equal(outcome.result.content, "fallback-ok");
  assert.equal(outcome.failedAttempts.length, 1);
  assert.equal(outcome.failedAttempts[0].profileId, "deep");
});

await check("tool argument schema validation reports type, range and unexpected arguments", () => {
  const errors = validateToolArguments(
    {
      type: "object",
      properties: {
        amount: { type: "number", minimum: 0 },
        name: { type: "string", minLength: 3 },
      },
      required: ["amount", "name"],
      additionalProperties: false,
    },
    { amount: -5, name: "x", unexpected: true },
  );
  assert.ok(errors.some((error) => error.includes("at least 0")));
  assert.ok(errors.some((error) => error.includes("at least 3 character")));
  assert.ok(errors.some((error) => error.includes("Unexpected argument")));
});

await check("contradiction detector flags conflicting figures in similar claims", () => {
  const contradictions = detectContradictions([
    { id: "a", text: "The bright-line test period is 10 years for residential property.", source: "Source A" },
    { id: "b", text: "The bright-line test period is 2 years for residential property.", source: "Source B" },
  ]);
  assert.ok(contradictions.length > 0, "Expected a detected contradiction");
  const serialised = JSON.stringify(contradictions);
  assert.ok(serialised.includes("NUMERIC"), "Expected numeric contradiction classification");
});

await check("structured memory extraction and superseding retain the current user facts", async () => {
  const extracted = extractStructuredMemories({
    userId: "eval-user",
    message:
      "My name is Alex. My budget is NZ$900,000 and I am investing in New Zealand.",
    conversationId: "eval-conversation",
  });
  assert.ok(extracted.some((memory) => memory.tags?.includes("key:user-name")));
  assert.ok(extracted.some((memory) => memory.tags?.includes("key:budget")));
  assert.ok(extracted.some((memory) => memory.tags?.includes("key:jurisdiction")));

  const memoryStore = new InMemoryCortexMemory();
  const timestamp = new Date().toISOString();
  const oldMemory: CortexMemory = {
    id: "mem-old",
    content: "User's stated budget is NZ$800,000",
    category: "PROJECT",
    importance: 4,
    createdAt: timestamp,
    updatedAt: timestamp,
    tags: ["key:budget"],
    source: "eval",
    status: "ACTIVE",
  };
  const newMemory: CortexMemory = {
    ...oldMemory,
    id: "mem-new",
    content: "User's stated budget is NZ$900,000",
  };
  await memoryStore.add("user-eval", oldMemory);
  await memoryStore.add("user-eval", newMemory);

  const active = await memoryStore.search("user-eval", "budget", 8);
  assert.equal(active.length, 1);
  assert.equal(active[0].id, "mem-new");
  const context = formatMemoryContext(active);
  assert.ok(context.includes("900,000"));
  assert.ok(!context.includes("800,000"));
});

await check("full engine pipeline: analysis, specialists, model routing, verification and response contract", async () => {
  const calls: string[] = [];
  const fixtureProvider: CortexProvider = {
    name: "local-eval-fixture",
    async complete(request: CortexProviderRequest): Promise<CortexProviderResult> {
      const text = request.messages.map((message) => message.content ?? "").join("\n");
      if (text.includes("Independent verification task. Review")) {
        calls.push("verify");
        return {
          content: JSON.stringify({
            supported: true,
            issues: [],
            correctedAnswer: null,
          }),
          usage: { promptTokens: 20, completionTokens: 10, totalTokens: 30 },
        };
      }
      if (text.includes("contributing as one specialist")) {
        calls.push("specialist");
        return {
          content: "Fixture specialist note: state assumptions and check evidence.",
          usage: { promptTokens: 15, completionTokens: 8, totalTokens: 23 },
        };
      }
      calls.push("main");
      return {
        content:
          "Fixture assessment: no factual or numerical claim is made in this evaluation response. Evidence level: UNKNOWN. Assumptions and missing information should be checked before any real property decision.",
        usage: { promptTokens: 30, completionTokens: 18, totalTokens: 48 },
      };
    },
  };

  const engine = new CortexEngine({
    provider: fixtureProvider,
    storage: new InMemoryCortexStorage(),
    memory: new InMemoryCortexMemory(),
    defaultModel: "fixture-model",
    collaboration: true,
  });

  const status = engine.getStatus();
  assert.equal(status.routerProfiles, 1);
  assert.ok(status.agents >= 7);

  const response = await engine.ask({
    userId: "eval-user",
    role: "analyst",
    message: complexQuestion,
    mode: "PROPERTY",
    enableVerification: true,
  });

  assert.ok(response.answer.includes("Fixture assessment"));
  assert.ok(response.plan && response.plan.steps.length >= 4);
  assert.ok(response.specialists && response.specialists.length >= 2);
  assert.ok(response.toolActivity.some((entry) => entry.startsWith("Specialist consulted:")));
  assert.equal(response.modelUsed, "fixture-model");
  assert.ok(response.verified, `Expected verification to pass, issues: ${JSON.stringify(response.verification?.issues)}`);
  assert.equal(response.verification?.modelReviewed, true);
  assert.ok(calls.includes("main"));
  assert.ok(calls.includes("specialist"));
  assert.ok(calls.includes("verify"));
  assert.ok((response.usage?.totalTokens ?? 0) > 0);
  assert.equal(response.conversationId.length > 0, true);
});

await check("conversation history preserves multi-turn context and enforces ownership", async () => {
  const requests: CortexProviderRequest[] = [];
  const provider: CortexProvider = {
    name: "local-context-fixture",
    async complete(request: CortexProviderRequest): Promise<CortexProviderResult> {
      requests.push(request);
      return {
        content:
          requests.length === 1
            ? "Fixture first-turn reply: noted the target budget."
            : "Fixture second-turn reply: continuing the same investigation.",
      };
    },
  };
  const engine = new CortexEngine({
    provider,
    storage: new InMemoryCortexStorage(),
    memory: new InMemoryCortexMemory(),
    defaultModel: "fixture-model",
    collaboration: false,
  });
  const userId = "context-eval-user";

  const first = await engine.ask({
    userId,
    role: "analyst",
    message: "My target budget is NZ$1,200,000.",
    mode: "GENERAL",
    enableVerification: false,
  });
  const second = await engine.ask({
    userId,
    role: "analyst",
    conversationId: first.conversationId,
    message: "What budget did I mention?",
    mode: "GENERAL",
    enableVerification: false,
  });

  assert.equal(second.conversationId, first.conversationId);
  assert.equal(requests.length, 2);
  const secondPrompt = requests[1].messages.map((message) => message.content ?? "").join("\n");
  assert.ok(secondPrompt.includes("My target budget is NZ$1,200,000."));
  assert.ok(secondPrompt.includes("Fixture first-turn reply: noted the target budget."));
  assert.ok(secondPrompt.includes("What budget did I mention?"));

  const stored = await engine.getConversation(first.conversationId, userId);
  assert.equal(stored?.messages.length, 4);
  assert.equal(stored?.messages[0].role, "user");
  assert.equal(stored?.messages[1].role, "assistant");
  assert.equal(stored?.messages[3].content, "Fixture second-turn reply: continuing the same investigation.");

  const listed = await engine.listConversations(userId);
  assert.ok(listed.some((conversation) => conversation.id === first.conversationId));
  assert.equal(await engine.getConversation(first.conversationId, "another-user"), undefined);
  await assert.rejects(
    () => engine.deleteConversation(first.conversationId, "another-user"),
    /Conversation not found/,
  );
  await engine.deleteConversation(first.conversationId, userId);
  assert.equal((await engine.listConversations(userId)).length, 0);
});

const failures = results.filter((result) => !result.passed);
console.log(`\nCORTEX intelligence evaluation: ${results.length - failures.length}/${results.length} passed`);
if (failures.length) {
  process.exitCode = 1;
}
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
