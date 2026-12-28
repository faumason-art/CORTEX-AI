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
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  user: User | null;
  client: SupabaseClient | null;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(configured);
  const client = useMemo(
    () => (configured ? getSupabaseBrowserClient() : null),
    [configured],
  );

  const refreshUser = useCallback(async () => {
    if (!client) {
      setUser(null);
      setLoading(false);
      return;
    }
    const { data } = await client.auth.getUser();
    setUser(data.user ?? null);
    setLoading(false);
  }, [client]);

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }
    let active = true;
    void client.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data.user ?? null);
      setLoading(false);
    });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setLoading(false);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client]);

  const signOut = useCallback(async () => {
    if (client) {
      await client.auth.signOut();
    }
    setUser(null);
  }, [client]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured,
      loading,
      user,
      client,
      signOut,
      refreshUser,
    }),
    [configured, loading, user, client, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
