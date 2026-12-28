"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { WorkspaceRecord } from "@/lib/accountant/storage";

export type WorkspaceContextValue = {
  userId: string;
  authConfigured: boolean;
  loaded: boolean;
  persisted: boolean;
  records: WorkspaceRecord[];
  addRecord: (input: {
    kind: WorkspaceRecord["kind"];
    title: string;
    summary: string;
    data?: unknown;
  }) => string | null;
  removeRecord: (id: string) => void;
  clearRecords: () => void;
  openSection: (id: string) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceStoreProvider({
  value,
  children,
}: {
  value: WorkspaceContextValue;
  children: ReactNode;
}) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useAccountantWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) {
    throw new Error("useAccountantWorkspace must be used inside the Master Accountant workspace");
  }
  return value;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
