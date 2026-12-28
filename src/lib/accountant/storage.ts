export type WorkspaceRecord = {
  id: string;
  kind: "calculation" | "research" | "document" | "statement" | "note";
  title: string;
  summary: string;
  createdAt: string;
  data?: unknown;
};

export type StoredWorkspace = {
  version: 1;
  records: WorkspaceRecord[];
  updatedAt: string;
};

export function workspaceStorageKey(userId: string) {
  return `cortex:accountant:${userId}`;
}

export function readWorkspace(userId: string): StoredWorkspace {
  const empty: StoredWorkspace = {
    version: 1,
    records: [],
    updatedAt: new Date(0).toISOString(),
  };
  if (typeof window === "undefined" || !userId) return empty;
  try {
    const raw = window.localStorage.getItem(workspaceStorageKey(userId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<StoredWorkspace>;
    if (!parsed || !Array.isArray(parsed.records)) return empty;
    return {
      version: 1,
      records: parsed.records.slice(0, 200),
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return empty;
  }
}

export function writeWorkspace(
  userId: string,
  workspace: StoredWorkspace,
): boolean {
  if (typeof window === "undefined" || !userId) return false;
  try {
    window.localStorage.setItem(
      workspaceStorageKey(userId),
      JSON.stringify(workspace),
    );
    return true;
  } catch {
    return false;
  }
}
