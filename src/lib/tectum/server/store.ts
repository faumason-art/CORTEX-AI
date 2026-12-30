import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { AuditEvent, TectumState } from "../types";

/**
 * TECTUM workspace persistence.
 *
 * This first production-capable storage adapter is a per-tenant, atomically
 * replaced JSON document with cross-request file locking and resumable job
 * checkpoints. It deliberately keeps storage behind this module so a larger
 * deployment can move to PostgreSQL without changing ingestion or evidence
 * semantics. Paths are never built from raw user IDs.
 */

const STATE_SCHEMA_VERSION = 1 as const;
const LOCK_TTL_MS = 45_000;
const LOCK_WAIT_MS = 12_000;
const LOCK_RETRY_MS = 40;
const AUDIT_RETENTION = 5_000;

export function tectumDataRoot(): string {
  const configured = process.env.TECTUM_DATA_DIR?.trim();
  return configured && configured.length > 0
    ? path.resolve(configured)
    : path.join(process.cwd(), ".cortex-data", "tectum");
}

export function tenantStorageKey(userId: string): string {
  return createHash("sha256").update(`tectum:${userId}`).digest("hex").slice(0, 40);
}

export function tenantDirectory(userId: string): string {
  return path.join(tectumDataRoot(), "tenants", tenantStorageKey(userId));
}

export function tenantStatePath(userId: string): string {
  return path.join(tenantDirectory(userId), "state.json");
}

function lockPath(userId: string): string {
  return path.join(tenantDirectory(userId), "state.lock");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function emptyTectumState(): TectumState {
  const now = nowIso();
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    sources: [],
    observations: [],
    properties: [],
    entityLinks: [],
    claims: [],
    evidence: [],
    edges: [],
    contradictions: [],
    hypotheses: [],
    corrections: [],
    feedback: [],
    benchmarks: [],
    jobs: [],
    audit: [],
    queries: [],
  };
}

function normaliseState(value: unknown): TectumState {
  const empty = emptyTectumState();
  if (!value || typeof value !== "object") return empty;
  const parsed = value as Partial<TectumState>;
  if (parsed.schemaVersion !== STATE_SCHEMA_VERSION) {
    throw new Error(`Unsupported TECTUM state schema: ${String(parsed.schemaVersion)}`);
  }
  const arrayOr = <T>(candidate: T[] | undefined): T[] =>
    Array.isArray(candidate) ? candidate : [];
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : empty.createdAt,
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : empty.updatedAt,
    sources: arrayOr(parsed.sources),
    observations: arrayOr(parsed.observations),
    properties: arrayOr(parsed.properties),
    entityLinks: arrayOr(parsed.entityLinks),
    claims: arrayOr(parsed.claims),
    evidence: arrayOr(parsed.evidence),
    edges: arrayOr(parsed.edges),
    contradictions: arrayOr(parsed.contradictions),
    hypotheses: arrayOr(parsed.hypotheses),
    corrections: arrayOr(parsed.corrections),
    feedback: arrayOr(parsed.feedback),
    benchmarks: arrayOr(parsed.benchmarks),
    jobs: arrayOr(parsed.jobs),
    audit: arrayOr(parsed.audit),
    queries: arrayOr(parsed.queries),
  };
}

export async function readTectumState(userId: string): Promise<TectumState> {
  const statePath = tenantStatePath(userId);
  try {
    const raw = await fs.readFile(statePath, "utf8");
    return normaliseState(JSON.parse(raw) as unknown);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return emptyTectumState();
    }
    throw error;
  }
}

async function acquireLock(userId: string): Promise<() => Promise<void>> {
  await fs.mkdir(tenantDirectory(userId), { recursive: true });
  const file = lockPath(userId);
  const startedAt = Date.now();

  for (;;) {
    try {
      const handle = await fs.open(file, "wx", 0o600);
      await handle.writeFile(
        JSON.stringify({ pid: process.pid, acquiredAt: Date.now(), nonce: randomUUID() }),
        "utf8",
      );
      await handle.close();
      return async () => {
        await fs.unlink(file).catch(() => undefined);
      };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;

      try {
        const stats = await fs.stat(file);
        if (Date.now() - stats.mtimeMs > LOCK_TTL_MS) {
          await fs.unlink(file).catch(() => undefined);
          continue;
        }
      } catch {
        continue;
      }

      if (Date.now() - startedAt >= LOCK_WAIT_MS) {
        throw new Error("TECTUM storage is busy processing another update. Try again shortly.");
      }
      await sleep(LOCK_RETRY_MS);
    }
  }
}

async function writeStateAtomically(userId: string, state: TectumState): Promise<void> {
  const directory = tenantDirectory(userId);
  await fs.mkdir(directory, { recursive: true });
  const target = tenantStatePath(userId);
  const temporary = path.join(directory, `.state.${process.pid}.${randomUUID()}.tmp`);
  const serialised = JSON.stringify(state);
  try {
    await fs.writeFile(temporary, serialised, { encoding: "utf8", mode: 0o600 });
    await fs.rename(temporary, target);
  } catch (error) {
    await fs.unlink(temporary).catch(() => undefined);
    throw error;
  }
}

export async function mutateTectumState<T>(
  userId: string,
  mutator: (state: TectumState) => T | Promise<T>,
): Promise<T> {
  const release = await acquireLock(userId);
  try {
    const state = await readTectumState(userId);
    const result = await mutator(state);
    state.updatedAt = nowIso();
    await writeStateAtomically(userId, state);
    return result;
  } finally {
    await release();
  }
}

export function recordAudit(
  state: TectumState,
  event: Omit<AuditEvent, "id" | "createdAt"> & { createdAt?: string },
): AuditEvent {
  const entry: AuditEvent = {
    id: randomUUID(),
    createdAt: event.createdAt ?? nowIso(),
    type: event.type,
    entityType: event.entityType,
    entityId: event.entityId,
    actor: event.actor,
    system: event.system,
    summary: event.summary,
    details: event.details,
  };
  state.audit.push(entry);
  if (state.audit.length > AUDIT_RETENTION) {
    state.audit.splice(0, state.audit.length - AUDIT_RETENTION);
  }
  return entry;
}

/** Remove stored payload material for a job once a terminal outcome is recorded. */
export function clearJobInput(state: TectumState, jobId: string): void {
  const job = state.jobs.find((candidate) => candidate.id === jobId);
  if (!job) return;
  if (job.input?.csvText) {
    job.input.csvText = undefined;
    job.input.csvFilename = job.input.csvFilename ?? "uploaded.csv";
  }
}
