/**
 * Final integration regressions for the shared CORTEX engine surface.
 * Run with: tsx scripts/verify-final-integration.ts
 *
 * No external credentials are used. Provider calls are explicit local fixtures
 * so routing, shared conversation state and error states are deterministic.
 */
import assert from "node:assert/strict";
import {
  CortexConcierge,
  CortexEngine,
  InMemoryCortexMemory,
  InMemoryCortexStorage,
  createCortexConcierge,
  registerCortexExampleTools,
  type CortexProvider,
  type CortexProviderRequest,
  type CortexProviderResult,
} from "../src/lib/cortex/core";
import { ProviderRouter, modelForEndpoint, type RoutedEndpoint } from "../src/lib/cortex/provider-routing";
import { listProviderProfiles, selectProviderCandidates, type ProviderProfileInput } from "../src/lib/cortex/provider-catalog";
import { CortexClientError, askCortex } from "../src/lib/cortex/client";

let passed = 0;
async function check(name: string, fn: () => Promise<void> | void) {
  await fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

const profile = (
  id: string,
  model: string,
  priority: number,
  role: "primary" | "additional",
  capabilities: ProviderProfileInput["capabilities"] = ["chat", "tools", "streaming"],
): ProviderProfileInput => ({
  id,
  label: id,
  provider: "fixture",
  apiKey: "fixture-key",
  model,
  baseUrl: "https://api.example.test/v1",
  priority,
  tiers: ["fast", "deep", "verify"],
  capabilities,
  invalid: [],
  warnings: [],
  missing: [],
  role,
});

async function main() {
await check("ProviderRouter sends each endpoint its own configured model", async () => {
  const seen: string[] = [];
  const mock = (id: string): CortexProvider => ({
    name: id,
    async complete(request: CortexProviderRequest): Promise<CortexProviderResult> {
      seen.push(request.model);
      return { content: id };
    },
  });
  const router = new ProviderRouter([
    { profile: profile("primary", "primary-default", 1, "primary"), provider: mock("primary"), model: "primary-default" },
    { profile: profile("second", "second-own", 2, "additional"), provider: mock("second"), model: "second-own" },
  ]);
  const fallback = await router.complete({
    model: "primary-default",
    messages: [{ role: "user", content: "fixture" }],
  });
  assert.equal(fallback.content, "primary");

  // An additional endpoint must receive its own model, never the primary override.
  const endpoint: RoutedEndpoint = {
    profile: profile("second", "second-own", 2, "additional"),
    provider: mock("second"),
    model: "second-own",
  };
  assert.equal(
    modelForEndpoint(endpoint, { model: "primary-override", messages: [] }),
    "second-own",
  );
});

await check("ProviderRouter falls back before output but never replays emitted streaming deltas", async () => {
  const failing: CortexProvider = {
    name: "failing",
    async complete() {
      throw new Error("fixture primary unavailable");
    },
    async stream() {
      throw new Error("fixture primary stream unavailable before output");
    },
  };
  const healthy: CortexProvider = {
    name: "healthy",
    async complete() {
      return { content: "fallback reply" };
    },
    async stream(_request, onDelta) {
      onDelta("fallback delta");
      return { content: "fallback delta" };
    },
  };
  const router = new ProviderRouter([
    { profile: profile("primary", "m1", 1, "primary"), provider: failing, model: "m1" },
    { profile: profile("fallback", "m2", 2, "additional"), provider: healthy, model: "m2" },
  ]);
  const result = await router.complete({ model: "m1", messages: [], tools: [{ type: "function", function: { name: "x", description: "x", parameters: {} } }] });
  assert.equal(result.content, "fallback reply");
  const deltas: string[] = [];
  await router.stream({ model: "m1", messages: [] }, (delta) => deltas.push(delta));
  assert.deepEqual(deltas, ["fallback delta"]);

  // Once a stream has emitted content, a later failure must not replay another model.
  let healthyCalls = 0;
  const partial: CortexProvider = {
    name: "partial",
    async complete() {
      return { content: "" };
    },
    async stream(_request, onDelta) {
      onDelta("partial");
      throw new Error("connection dropped after output");
    },
  };
  const healthySpy: CortexProvider = {
    name: "spy",
    async complete(request) {
      healthyCalls += 1;
      return healthy.complete(request);
    },
  };
  const noReplay = new ProviderRouter([
    { profile: profile("primary", "m1", 1, "primary"), provider: partial, model: "m1" },
    { profile: profile("fallback", "m2", 2, "additional"), provider: healthySpy, model: "m2" },
  ]);
  await assert.rejects(() => noReplay.stream({ model: "m1", messages: [] }, () => {}), /connection dropped/);
  assert.equal(healthyCalls, 0);
});

await check("Missing credentials report every endpoint as unconfigured without exposing values", () => {
  const profiles = listProviderProfiles({});
  assert.ok(profiles.length >= 1);
  assert.ok(profiles.every((entry) => !entry.apiKey && !entry.model && entry.missing.length > 0));
  const publicProfiles = profiles.map((entry) => ({
    id: entry.id,
    label: entry.label,
    provider: entry.provider,
    model: entry.model,
    baseUrlHost: null,
    configured: false,
    priority: entry.priority,
    tiers: entry.tiers,
    capabilities: entry.capabilities,
    missing: entry.missing,
    invalid: entry.invalid,
    warnings: entry.warnings,
    role: entry.role,
    requiredEnv: [],
    optionalEnv: [],
  }));
  assert.deepEqual(selectProviderCandidates(publicProfiles, { requiresTools: true }), []);
});

await check("An additional provider can be configured when the primary Openbase key is absent", () => {
  const profiles = listProviderProfiles({
    CORTEX_PROVIDER_FALLBACK_API_KEY: "fixture-additional-key",
    CORTEX_PROVIDER_FALLBACK_MODEL_NAME: "fixture-additional-model",
    CORTEX_PROVIDER_FALLBACK_BASE_URL: "https://api.example.test/v1",
  });
  const additional = profiles.find((entry) => entry.id === "fallback");
  assert.ok(additional?.apiKey);
  assert.equal(additional?.model, "fixture-additional-model");
  assert.equal(profiles.find((entry) => entry.role === "primary")?.apiKey, "");
});

await check("Concierge and CORTEX share one engine conversation history", async () => {
  const requests: CortexProviderRequest[] = [];
  const fixture: CortexProvider = {
    name: "fixture-concierge-provider",
    async complete(request) {
      requests.push(request);
      return {
        content:
          requests.length === 1
            ? "Fixture first reply: noted the test property budget."
            : "Fixture second reply: continued the same test investigation.",
      };
    },
  };
  const engine = new CortexEngine({
    provider: fixture,
    storage: new InMemoryCortexStorage(),
    memory: new InMemoryCortexMemory(),
    defaultModel: "fixture-model",
    collaboration: false,
  });
  const tools = engine.getStatus();
  assert.equal(tools.model, "fixture-model");
  assert.ok(tools.agents >= 7);
  const concierge: CortexConcierge = createCortexConcierge(engine);
  const first = await concierge.ask({
    userId: "fixture-user",
    role: "analyst",
    message: "Test fixture: target budget NZ$1,000,000.",
    mode: "PROPERTY",
    enableVerification: false,
    surface: "concierge",
  });
  const second = await concierge.continueConversation({
    userId: "fixture-user",
    role: "analyst",
    conversationId: first.conversationId,
    message: "What fixture budget did I mention?",
    mode: "PROPERTY",
    enableVerification: false,
    surface: "cortex",
  });
  assert.equal(second.conversationId, first.conversationId);
  assert.ok(requests[1].messages.some((message) => (message.content ?? "").includes("NZ$1,000,000")));
  const stored = await engine.getConversation(first.conversationId, "fixture-user");
  assert.equal(stored?.messages.length, 4);
  assert.equal(await engine.getConversation(first.conversationId, "different-user"), undefined);
});

await check("Settings/status errors preserve status codes and clear sign-in state", async () => {
  const error = new CortexClientError(401, "AUTHENTICATION_REQUIRED", "Sign in required.");
  assert.equal(error.signInRequired, true);
  assert.equal(new CortexClientError(503, "MODEL_NOT_CONFIGURED", "Not configured.").signInRequired, false);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ error: { code: "MODEL_NOT_CONFIGURED", message: "Model provider is not configured. Add OPENBASE_API_KEY." } }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  try {
    await assert.rejects(
      () => askCortex({ message: "fixture question", surface: "cortex" }),
      (caught: unknown) =>
        caught instanceof CortexClientError &&
        caught.status === 503 &&
        caught.code === "MODEL_NOT_CONFIGURED" &&
        caught.message.includes("OPENBASE_API_KEY"),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

console.log(`\nCORTEX final integration regressions: ${passed} checks passed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
