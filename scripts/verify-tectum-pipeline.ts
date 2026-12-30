/**
 * End-to-end TECTUM pipeline regression.
 *
 * Boots the production server (`next start`) against an isolated TECTUM data
 * directory with model/research/database credentials scrubbed, then drives the
 * real HTTP API through:
 *   CSV ingestion (duplicate skip + contradiction detection) -> property view
 *   -> knowledge query -> contradiction review -> approved claim correction
 *   -> hypothesis/prediction update -> research feedback -> benchmark
 *   -> honest zero-evidence research job without provider credentials.
 *
 * Run with: npx tsx scripts/verify-tectum-pipeline.ts (requires `npm run build`)
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

type Json = Record<string, unknown>;

function record(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
}

function list(value: unknown): Json[] {
  return Array.isArray(value) ? value.map((item) => record(item)) : [];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

let passed = 0;
async function check(name: string, fn: () => Promise<void> | void): Promise<void> {
  await fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

const CSV_TEXT = [
  "address,suburb,city,region,postcode,jurisdiction,provider_id,source_title,publisher,attribute,value,unit,currency,as_of",
  "12 Verification Way,Ponsonby,Auckland,Auckland,1011,NZ,manual-upload,TECTUM pipeline check,TECTUM Test,capital_value,1450000,,NZD,2026-12-01",
  "12 Verification Way,Ponsonby,Auckland,Auckland,1011,NZ,manual-upload,TECTUM pipeline check,TECTUM Test,capital_value,1620000,,NZD,2026-12-01",
  "12 Verification Way,Ponsonby,Auckland,Auckland,1011,NZ,manual-upload,TECTUM pipeline check,TECTUM Test,floor_area_sqm,210,m2,,2026-12-01",
  "12 Verification Way,Ponsonby,Auckland,Auckland,1011,NZ,manual-upload,TECTUM pipeline check,TECTUM Test,floor_area_sqm,210,m2,,2026-12-01",
].join("\n");

async function main(): Promise<void> {
  const root = process.cwd();
  if (!existsSync(path.join(root, ".next", "BUILD_ID"))) {
    throw new Error("No production build found. Run `npm run build` before this check.");
  }

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const tempRoot = mkdtempSync(path.join(tmpdir(), "tectum-e2e-"));

  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    TECTUM_DATA_DIR: path.join(tempRoot, "tectum"),
  };
  for (const key of Object.keys(childEnv)) {
    if (
      /^(SUPABASE|NEXT_PUBLIC_SUPABASE|DATABASE_URL|POSTGRES|TAVILY|OPENBASE|CORTEX_PROVIDER|CORTEX_RESEARCH|SERP|BRAVE|EXA|PERPLEXITY)/i.test(
        key,
      )
    ) {
      delete childEnv[key];
    }
  }

  const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
  const server: ChildProcess = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
    { cwd: root, env: childEnv, stdio: ["ignore", "pipe", "pipe"] },
  );
  let serverLog = "";
  const capture = (chunk: Buffer) => {
    serverLog = (serverLog + chunk.toString()).slice(-6000);
  };
  server.stdout?.on("data", capture);
  server.stderr?.on("data", capture);

  const jar = new Map<string, string>();

  function applyCookies(res: Response): void {
    const headers = res.headers as Headers & { getSetCookie?: () => string[] };
    const rawValues = headers.getSetCookie?.() ?? [];
    if (rawValues.length === 0) {
      const single = res.headers.get("set-cookie");
      if (single) rawValues.push(single);
    }
    for (const raw of rawValues) {
      const pair = raw.split(";")[0];
      const eq = pair.indexOf("=");
      if (eq > 0) jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }

  async function api(
    method: "GET" | "POST" | "PATCH",
    route: string,
    body?: unknown,
  ): Promise<{ status: number; json: Json }> {
    const cookie = Array.from(jar.entries())
      .map(([key, value]) => `${key}=${value}`)
      .join("; ");
    const res = await fetch(`${base}${route}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    applyCookies(res);
    const text = await res.text();
    let json: Json = {};
    try {
      json = text ? record(JSON.parse(text)) : {};
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json };
  }

  async function waitForServer(): Promise<void> {
    const deadline = Date.now() + 45_000;
    while (Date.now() < deadline) {
      if (server.exitCode !== null) {
        throw new Error(`next start exited early (${server.exitCode}).\n${serverLog}`);
      }
      try {
        const res = await fetch(`${base}/tectum`, { redirect: "manual" });
        if (res.status < 500) return;
      } catch {
        // server still booting
      }
      await sleep(250);
    }
    throw new Error(`Server did not become ready on port ${port}.\n${serverLog}`);
  }

  const TERMINAL_JOB_STATES = ["COMPLETED", "FAILED", "BLOCKED", "CANCELLED"];

  async function pollJob(jobId: string): Promise<Json> {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      const { status, json } = await api("GET", `/api/tectum/jobs/${jobId}`);
      assert.equal(status, 200);
      const job = record(json.job);
      if (TERMINAL_JOB_STATES.includes(String(job.status))) return job;
      await sleep(120);
    }
    throw new Error(`Job ${jobId} did not reach a terminal state in time.`);
  }

  try {
    await waitForServer();

    let propertyId = "";
    let claimAId = "";
    let originalClaimBId = "";
    let contradictionId = "";
    let hypothesisId = "";
    let predictionId = "";
    let baselineEvidenceCount = 0;

    await check("Workspace overview opens a local tenant session", async () => {
      const { status, json } = await api("GET", "/api/tectum/overview");
      assert.equal(status, 200, JSON.stringify(json));
      assert.ok(record(json.overview) !== undefined);
      assert.ok(jar.size > 0, "identity cookie must be issued");
    });

    await check("CSV ingestion job processes rows, skips duplicates and opens a contradiction", async () => {
      const created = await api("POST", "/api/tectum/jobs", {
        type: "csv",
        filename: "pipeline-check.csv",
        providerId: "manual-upload",
        csvText: CSV_TEXT,
      });
      assert.equal(created.status, 201, JSON.stringify(created.json));
      const queuedJob = record(created.json.job);
      assert.ok(typeof queuedJob.id === "string" && queuedJob.id.length > 0);

      const job = await pollJob(String(queuedJob.id));
      assert.equal(job.status, "COMPLETED", JSON.stringify(job.stages ?? job));
      const coverage = record(job.coverage);
      assert.equal(Number(coverage.rowsProcessed), 4);
      assert.equal(Number(coverage.rowsRejected), 0);
      assert.equal(Number(coverage.claimsStored), 3, `duplicate row must be skipped: ${JSON.stringify(coverage)}`);
      assert.equal(Number(coverage.duplicatesSkipped), 1, JSON.stringify(coverage));
      assert.ok(Number(coverage.contradictionsOpened) >= 1, JSON.stringify(coverage));
      assert.equal(Number(coverage.entitiesCreated), 1, JSON.stringify(coverage));
      for (const stage of list(job.stages)) {
        assert.equal(stage.status, "COMPLETED", `stage ${String(stage.name)} -> ${String(stage.status)}`);
      }
    });

    await check("Property list and property view expose claims, contradiction and missing coverage", async () => {
      const listed = await api("GET", "/api/tectum/properties");
      assert.equal(listed.status, 200, JSON.stringify(listed.json));
      const properties = list(listed.json.properties);
      assert.equal(properties.length, 1, JSON.stringify(properties.length));
      const summary = properties[0];
      propertyId = String(summary.id);
      assert.ok(
        String(summary.canonicalAddress ?? "").includes("12 Verification Way"),
        `unexpected canonicalAddress: ${String(summary.canonicalAddress)}`,
      );
      assert.equal(Number(summary.currentClaimCount), 3);
      assert.ok(Number(summary.openContradictionCount) >= 1);
      assert.ok(Number(summary.evidenceCount) >= 1);

      const viewed = await api("GET", `/api/tectum/properties/${propertyId}`);
      assert.equal(viewed.status, 200, JSON.stringify(viewed.json));
      const view = record(viewed.json.view);
      const claims = list(view.claims);
      assert.equal(claims.length, 3, JSON.stringify(claims.length));

      const conflicting = claims.filter(
        (claim) => claim.attribute === "capital_value" && claim.status === "CURRENT",
      );
      assert.equal(conflicting.length, 2);
      const values = conflicting.map((claim) => Number(claim.value)).sort((a, b) => a - b);
      assert.deepEqual(values, [1450000, 1620000]);
      for (const claim of conflicting) {
        assert.equal(claim.level, "INDICATIVE", "open contradiction must demote evidence to INDICATIVE");
        assert.equal(claim.preferred, false, "neither contradictory claim may be silently preferred");
        assert.ok(!String(claim.classificationRationale ?? "").startsWith("Pending"));
      }
      const first = conflicting.find((claim) => Number(claim.value) === 1450000);
      const second = conflicting.find((claim) => Number(claim.value) === 1620000);
      assert.ok(first && second);
      claimAId = String(first.id);
      originalClaimBId = String(second.id);

      const contradictions = list(view.contradictions).filter((item) => item.status === "OPEN");
      assert.ok(contradictions.length >= 1, "expected an OPEN contradiction in the property view");
      contradictionId = String(contradictions[0].id);

      const missing = Array.isArray(view.missingAttributes) ? (view.missingAttributes as unknown[]) : [];
      assert.ok(missing.length > 0, "unclaimed standard attributes must be reported as missing");
      assert.ok(!missing.includes("floor_area_sqm"));
      assert.ok(!missing.includes("capital_value"));
      assert.ok(list(view.sources).length >= 1);
    });

    await check("Knowledge query returns the stored property claims within policy scope", async () => {
      const { status, json } = await api("POST", "/api/tectum/query", {
        query: "12 Verification Way capital value",
      });
      assert.equal(status, 200, JSON.stringify(json));
      const result = record(json.result);
      assert.equal(record(result.policy).canRead, true);
      const matched = list(result.properties);
      assert.ok(matched.length >= 1, JSON.stringify(Object.keys(result)));
      assert.ok(matched.some((property) => property.id === propertyId));
      const storedClaims = list(matched.find((property) => property.id === propertyId)?.claims);
      assert.ok(
        storedClaims.some((claim) => claim.attribute === "capital_value" && Number(claim.value) === 1450000),
      );
    });

    await check("Contradiction review keeps the conflict visible for human inspection", async () => {
      const { status, json } = await api("PATCH", "/api/tectum/contradictions", {
        contradictionId,
        status: "REVIEWED",
        resolution: "Both conflicting valuations retained for human review before correction.",
      });
      assert.equal(status, 200, JSON.stringify(json));
      const contradiction = record(json.contradiction);
      assert.equal(contradiction.id, contradictionId);
      assert.equal(contradiction.status, "REVIEWED");
    });

    await check("Approved claim correction supersedes the old claim and resolves the contradiction", async () => {
      const { status, json } = await api("POST", "/api/tectum/corrections", {
        target: "claim",
        claimId: claimAId,
        correctedValue: 1500000,
        reason: "Valuation figure verified against the signed valuation report supplied by the owner.",
      });
      assert.equal(status, 200, JSON.stringify(json));
      const corrected = record(json.claim);
      assert.ok(corrected.id && corrected.id !== claimAId);
      assert.equal(Number(corrected.value), 1500000);
      assert.equal(corrected.status, "CURRENT");
      assert.equal(corrected.supersedesId, claimAId);
      assert.equal(corrected.sourceClass, "USER_ASSERTION");
      assert.equal(corrected.level, "VERIFIED", "approved human correction is trusted knowledge");
      const correction = record(json.correction);
      assert.equal(correction.status, "APPLIED");
      assert.equal(correction.targetId, claimAId);
      assert.equal(Number(correction.previousValue), 1450000);
      assert.equal(Number(correction.correctedValue), 1500000);
      assert.ok(json.source);

      const viewed = await api("GET", `/api/tectum/properties/${propertyId}`);
      const view = record(viewed.json.view);
      const original = list(view.claims).find((claim) => claim.id === claimAId);
      assert.ok(original, "superseded claim must remain in history");
      assert.equal(original.status, "SUPERSEDED");
      assert.equal(original.supersededById, corrected.id);
      const resolved = list(view.contradictions).find((item) => item.id === contradictionId);
      assert.ok(resolved);
      assert.equal(resolved.status, "RESOLVED");
      assert.equal(resolved.preferredClaimId, corrected.id);

      const corrections = await api("GET", "/api/tectum/corrections");
      assert.equal(corrections.status, 200);
      assert.ok(list(corrections.json.corrections).some((item) => item.id === correction.id));
    });

    await check("Hypothesis is created, its prediction updated and its version revised", async () => {
      const created = await api("POST", "/api/tectum/hypotheses", {
        title: "Capital value gap indicates valuation disagreement",
        proposition:
          "The two stored capital valuations differ by more than NZD 100,000 because one source is stale.",
        system: "financial",
        kind: "HYPOTHESIS",
        jurisdiction: "NZ",
        propertyId,
        assumptions: ["Both imported rows describe the same property and valuation date."],
        predictions: [{ statement: "A newer valuation will fall between the two imported figures." }],
        nextTests: ["Obtain the current rating valuation for the property."],
      });
      assert.equal(created.status, 201, JSON.stringify(created.json));
      const hypothesis = record(created.json.hypothesis);
      hypothesisId = String(hypothesis.id);
      assert.equal(hypothesis.status, "OPEN");
      assert.equal(Number(hypothesis.currentVersion), 1);
      const versions = list(hypothesis.versions);
      const current = versions.find((version) => Number(version.version) === 1) ?? versions[versions.length - 1];
      const predictions = list(record(current).predictions);
      assert.equal(predictions.length, 1);
      predictionId = String(predictions[0].id);
      assert.equal(predictions[0].status, "UNTESTED");
      assert.ok(record(created.json.evaluation));

      const updated = await api("PATCH", "/api/tectum/hypotheses", {
        hypothesisId,
        predictionId,
        status: "CONFIRMED",
        note: "Confirmed against the corrected valuation recorded on the property.",
      });
      assert.equal(updated.status, 200, JSON.stringify(updated.json));
      const updatedHypothesis = record(updated.json.hypothesis);
      const updatedVersions = list(updatedHypothesis.versions);
      const updatedCurrent =
        updatedVersions.find((version) => Number(version.version) === Number(updatedHypothesis.currentVersion)) ??
        updatedVersions[updatedVersions.length - 1];
      const updatedPrediction = list(record(updatedCurrent).predictions).find(
        (prediction) => prediction.id === predictionId,
      );
      assert.ok(updatedPrediction);
      assert.equal(updatedPrediction.status, "CONFIRMED");
      assert.ok(record(updated.json.evaluation));

      const revised = await api("PATCH", "/api/tectum/hypotheses", {
        hypothesisId,
        changeReason: "Accept the hypothesis for testing after the prediction was confirmed.",
        status: "ACCEPTED_FOR_TEST",
      });
      assert.equal(revised.status, 200, JSON.stringify(revised.json));
      const revisedHypothesis = record(revised.json.hypothesis);
      // v1 = created, v2 = prediction evaluated, v3 = accepted for testing.
      assert.equal(Number(revisedHypothesis.currentVersion), 3);
      assert.equal(revisedHypothesis.status, "ACCEPTED_FOR_TEST");
      assert.equal(list(revisedHypothesis.versions).length, 3);
      const versionNumbers = list(revisedHypothesis.versions)
        .map((version) => Number(record(version).version))
        .sort((a, b) => a - b);
      assert.deepEqual(versionNumbers, [1, 2, 3]);
    });

    await check("Research feedback and benchmark scoring reflect stored outcomes", async () => {
      const feedback = await api("POST", "/api/tectum/feedback", {
        system: "financial",
        query: "Is the stored capital valuation consistent?",
        targetType: "hypothesis",
        targetId: hypothesisId,
        outcome: "CONFIRMED",
        jurisdiction: "NZ",
        notes: "Correction resolved the valuation conflict and confirmed the prediction.",
      });
      assert.equal(feedback.status, 201, JSON.stringify(feedback.json));
      const savedFeedback = record(feedback.json.feedback);
      assert.equal(savedFeedback.outcome, "CONFIRMED");
      assert.equal(savedFeedback.system, "financial");
      assert.ok(savedFeedback.id);

      const benchmarkResponse = await api("POST", "/api/tectum/benchmarks");
      assert.equal(benchmarkResponse.status, 201, JSON.stringify(benchmarkResponse.json));
      const benchmark = record(benchmarkResponse.json.benchmark);
      assert.ok(benchmark.id);
      assert.equal(Number(benchmark.feedbackTotal), 1, JSON.stringify(benchmark));
      assert.equal(Number(record(benchmark.outcomeCounts).CONFIRMED), 1);
      assert.equal(Number(benchmark.correctionsApplied), 1, JSON.stringify(benchmark));
      assert.ok(Number(benchmark.resolvedContradictions) >= 1, JSON.stringify(benchmark));
      assert.equal(Number(benchmark.hypothesesRevised), 1, JSON.stringify(benchmark));

      const listed = await api("GET", "/api/tectum/benchmarks");
      assert.equal(listed.status, 200);
      assert.ok(list(listed.json.benchmarks).some((item) => item.id === benchmark.id));
    });

    await check("Research without provider credentials records no fabricated evidence", async () => {
      const before = await api("GET", "/api/tectum/evidence");
      assert.equal(before.status, 200);
      baselineEvidenceCount = list(before.json.evidence).length;

      const created = await api("POST", "/api/tectum/jobs", {
        type: "research",
        system: "market",
        jurisdiction: "NZ",
        query: "Auckland residential capital value trends",
      });
      assert.equal(created.status, 201, JSON.stringify(created.json));
      const job = await pollJob(String(record(created.json.job).id));
      assert.ok(TERMINAL_JOB_STATES.includes(String(job.status)));
      assert.notEqual(job.status, "COMPLETED", "research must not report success without a configured provider");
      assert.equal(Number(record(job.coverage).sourcesRetrieved), 0);
      assert.equal(Number(record(job.coverage).claimsStored), 0);

      const after = await api("GET", "/api/tectum/evidence");
      assert.equal(after.status, 200);
      assert.equal(list(after.json.evidence).length, baselineEvidenceCount);
      assert.ok(
        String(job.resultSummary ?? job.error ?? "").length > 0,
        "the blocked research job must explain why no sources were retrieved",
      );
    });

    console.log(`\nTECTUM pipeline verification: ${passed} checks passed`);
  } finally {
    server.kill("SIGTERM");
    await sleep(300);
    if (server.exitCode === null) server.kill("SIGKILL");
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error("FAIL", error);
  process.exitCode = 1;
});
