/**
 * Regression checks for the provider registry and TECTUM study contracts.
 * Run with: tsx scripts/verify-provider-tectum.ts
 */
import assert from "node:assert/strict";
import {
  listProviderProfiles,
  normaliseProviderBaseUrl,
  publicProviderHealth,
  publicProviderProfile,
  selectProviderCandidates,
} from "../src/lib/cortex/provider-catalog";
import { mergeTectumStudy, planTectumStudy } from "../src/lib/cortex/tectum-study-core";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

check("Provider endpoints reject insecure or credential-bearing URLs", () => {
  assert.equal(normaliseProviderBaseUrl("http://api.example.com/v1").valid, false);
  assert.equal(normaliseProviderBaseUrl("https://user:secret@api.example.com/v1").valid, false);
  assert.equal(normaliseProviderBaseUrl("https://api.example.com/v1?token=secret").valid, false);
  assert.equal(normaliseProviderBaseUrl("https://api.example.com/v1#fragment").valid, false);
  const valid = normaliseProviderBaseUrl("https://api.example.com/v1/");
  assert.equal(valid.valid, true);
  assert.equal(valid.baseUrl, "https://api.example.com/v1");
});

check("Unconfigured provider status exposes variable names but never secrets", () => {
  const profiles = listProviderProfiles({});
  assert.ok(profiles.length >= 1);
  assert.equal(profiles[0].id, "primary");
  assert.deepEqual(profiles[0].missing, ["OPENBASE_API_KEY"]);
  const publicProfile = publicProviderProfile(profiles[0]);
  assert.equal(publicProfile.configured, false);
  assert.ok(!("apiKey" in publicProfile));
});

check("Additional provider profiles are normalised, capability-filtered and safely ranked", () => {
  const profiles = listProviderProfiles({
    OPENBASE_API_KEY: "test-key-not-real",
    CORTEX_PROVIDER_FALLBACK_API_KEY: "test-key-not-real-either",
    CORTEX_PROVIDER_FALLBACK_MODEL_NAME: "fallback-model",
    CORTEX_PROVIDER_FALLBACK_BASE_URL: "https://api.example.com/v1",
    CORTEX_PROVIDER_FALLBACK_PRIORITY: "10",
    CORTEX_PROVIDER_FALLBACK_TIERS: "fast,deep",
    CORTEX_PROVIDER_FALLBACK_CAPABILITIES: "chat,tools",
  });
  const publicProfiles = profiles.map((profile) => ({
    ...publicProviderProfile(profile),
    state: profile.apiKey && profile.model ? ("READY" as const) : ("UNCONFIGURED" as const),
    lastSuccessAt: null,
    lastFailureAt: null,
    lastError: null,
    requestCount: 0,
    failureCount: 0,
  }));
  const selected = selectProviderCandidates(publicProfiles, {
    requiresTools: true,
    tier: "deep",
  });
  assert.deepEqual(selected.map((profile) => profile.id), ["primary", "fallback"]);
  const streaming = selectProviderCandidates(publicProfiles, {
    requiresTools: true,
    requiresStreaming: true,
    tier: "deep",
  });
  assert.deepEqual(streaming.map((profile) => profile.id), ["primary"]);

  const health = publicProviderHealth(publicProfiles[0], {
    state: "READY",
    requestCount: 3,
    failureCount: 1,
    lastError: "Bearer test-key-not-real",
  });
  assert.equal(JSON.stringify(health).includes("test-key-not-real"), false);
});

check("TECTUM study planning is bounded, jurisdiction-aware and never invents evidence", () => {
  const steps = planTectumStudy(
    "Is 14 Harbour View Road financially viable under NZ tax and planning rules?",
    "NZ",
  );
  assert.ok(steps.length >= 1 && steps.length <= 3);
  assert.ok(steps.every((step) => step.status === "pending"));
  assert.ok(steps[0].query.includes("14 Harbour View Road"));
  assert.ok(steps.some((step) => step.query.toUpperCase().includes("NZ")));

  const view = mergeTectumStudy(steps, "NZ");
  assert.equal(view.mode, "STUDY");
  assert.equal(view.approvedOnly, true);
  assert.equal(view.query.length > 0, true);
  assert.equal(view.findings.length, 0);
  assert.equal(view.evidenceLevel, "UNKNOWN");
  assert.equal(view.citations.length, 0);
  assert.equal(view.steps.length, steps.length);
  assert.equal(view.confidence, "LOW");
  assert.ok(view.summary.includes("did not return evidence from approved sources"));
});

check("Empty TECTUM study questions produce no research plan", () => {
  assert.deepEqual(planTectumStudy("   "), []);
});

console.log(`\nCORTEX provider and TECTUM study verification: ${passed} checks passed`);
