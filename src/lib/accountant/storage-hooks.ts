"use client";

import { useCallback, useEffect, useState } from "react";
import {
  readWorkspace,
  writeWorkspace,
  type StoredWorkspace,
  type WorkspaceRecord,
} from "./storage";

function newRecordId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const EMPTY: StoredWorkspace = {
  version: 1,
  records: [],
  updatedAt: new Date(0).toISOString(),
};

export function useWorkspaceStore(userId: string | null) {
  const [workspace, setWorkspace] = useState<StoredWorkspace>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [persisted, setPersisted] = useState(true);

  useEffect(() => {
    if (!userId) {
      setWorkspace(EMPTY);
      setLoaded(true);
      return;
    }
    const stored = readWorkspace(userId);
    setWorkspace(stored);
    setLoaded(true);
  }, [userId]);

  const addRecord = useCallback(
    (input: {
      kind: WorkspaceRecord["kind"];
      title: string;
      summary: string;
      data?: unknown;
    }): string | null => {
      if (!userId) return null;
      const record: WorkspaceRecord = {
        id: newRecordId(input.kind),
        kind: input.kind,
        title: input.title.slice(0, 200),
        summary: input.summary.slice(0, 500),
        createdAt: new Date().toISOString(),
        data: input.data,
      };
      setWorkspace((current) => {
        const next: StoredWorkspace = {
          version: 1,
          records: [record, ...current.records].slice(0, 200),
          updatedAt: new Date().toISOString(),
        };
        const ok = writeWorkspace(userId, next);
        setPersisted(ok);
        return next;
      });
      return record.id;
    },
    [userId],
  );

  const removeRecord = useCallback(
    (id: string) => {
      if (!userId) return;
      setWorkspace((current) => {
        const next: StoredWorkspace = {
          version: 1,
          records: current.records.filter((record) => record.id !== id),
          updatedAt: new Date().toISOString(),
        };
        const ok = writeWorkspace(userId, next);
        setPersisted(ok);
        return next;
      });
    },
    [userId],
  );

  const clearRecords = useCallback(() => {
    if (!userId) return;
    const next: StoredWorkspace = {
      version: 1,
      records: [],
      updatedAt: new Date().toISOString(),
    };
    setPersisted(writeWorkspace(userId, next));
    setWorkspace(next);
  }, [userId]);

  return {
    userId,
    loaded,
    persisted,
    records: workspace.records,
    updatedAt: workspace.updatedAt,
    addRecord,
    removeRecord,
    clearRecords,
  };
}
