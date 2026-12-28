"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SYSTEMS, type SystemId } from "@/lib/systems";
import type { RoomId } from "@/rooms/types";

const STORAGE_KEY = "cortex-ai-session-v1";

type PersistedSession = {
  version: 1;
  selectedSystem: SystemId;
  query: string;
  entered: boolean;
  activeRoom: RoomId | null;
};

type CortexSessionValue = {
  selectedSystem: SystemId;
  setSelectedSystem: (id: SystemId) => void;
  query: string;
  setQuery: (value: string) => void;
  entered: boolean;
  enterCortex: () => void;
  activeRoom: RoomId | null;
  setActiveRoom: (id: RoomId | null) => void;
};

const CortexSessionContext = createContext<CortexSessionValue | null>(null);

const isSystemId = (value: unknown): value is SystemId =>
  typeof value === "string" && SYSTEMS.some((system) => system.id === value);

export function CortexSessionProvider({ children }: { children: ReactNode }) {
  const [selectedSystem, setSelectedSystem] = useState<SystemId>("market");
  const [query, setQuery] = useState("");
  const [entered, setEntered] = useState(false);
  const [activeRoom, setActiveRoomState] = useState<RoomId | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedSession>;
        if (isSystemId(parsed.selectedSystem)) {
          setSelectedSystem(parsed.selectedSystem);
        }
        if (typeof parsed.query === "string") setQuery(parsed.query);
        if (typeof parsed.entered === "boolean") setEntered(parsed.entered);
        if (parsed.activeRoom === null || isSystemId(parsed.activeRoom)) {
          setActiveRoomState(parsed.activeRoom);
        }
      }
    } catch {
      /* session storage is an enhancement; defaults stay usable */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedSession = {
      version: 1,
      selectedSystem,
      query,
      entered,
      activeRoom,
    };
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* private browsing or quota limits must not break navigation */
    }
  }, [hydrated, selectedSystem, query, entered, activeRoom]);

  const enterCortex = useCallback(() => setEntered(true), []);
  const setActiveRoom = useCallback((id: RoomId | null) => {
    setActiveRoomState(id);
  }, []);

  const value = useMemo<CortexSessionValue>(
    () => ({
      selectedSystem,
      setSelectedSystem,
      query,
      setQuery,
      entered,
      enterCortex,
      activeRoom,
      setActiveRoom,
    }),
    [selectedSystem, query, entered, enterCortex, activeRoom, setActiveRoom],
  );

  return (
    <CortexSessionContext.Provider value={value}>
      {children}
    </CortexSessionContext.Provider>
  );
}

export function useCortexSession(): CortexSessionValue {
  const context = useContext(CortexSessionContext);
  if (!context) {
    throw new Error(
      "useCortexSession must be used inside CortexSessionProvider",
    );
  }
  return context;
}
