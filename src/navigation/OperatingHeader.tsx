"use client";

import Link from "next/link";
import { Building2, Calculator, Compass, LayoutGrid, Network, Settings, UserRound } from "lucide-react";
import { CortexMark } from "@/components/CortexMark";
import { cn } from "@/lib/cn";
import { useAuth } from "@/state/AuthProvider";
import { CORTEX_ROUTES } from "./routes";

type OperatingHeaderProps = {
  active?: "environment" | "room" | "accountant" | "tectum" | "enterprise" | "account" | "settings";
};

export function OperatingHeader({ active = "environment" }: OperatingHeaderProps) {
  const { user, loading, configured } = useAuth();
  const navItems = [
    {
      href: CORTEX_ROUTES.brain,
      label: "Brain",
      icon: Compass,
      current: false,
    },
    {
      href: CORTEX_ROUTES.environment,
      label: "Environment",
      icon: LayoutGrid,
      current: active === "environment" || active === "room",
    },
    {
      href: "/tectum",
      label: "TECTUM",
      icon: Network,
      current: active === "tectum",
    },
    {
      href: "/master-accountant",
      label: "Accountant",
      icon: Calculator,
      current: active === "accountant",
    },
    {
      href: "/enterprise",
      label: "Enterprise",
      icon: Building2,
      current: active === "enterprise",
    },
  ];

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-900/[0.06] bg-white/78 px-4 shadow-[0_10px_34px_-30px_rgba(15,23,42,0.38)] backdrop-blur-2xl sm:px-6">
      <Link
        href={CORTEX_ROUTES.brain}
        aria-label="CORTEX AI — return to central brain"
        className="flex shrink-0 items-center gap-2.5"
      >
        <CortexMark className="h-8 w-8" />
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.19em] text-slate-800 sm:text-[11.5px]">
          CORTEX <span className="text-emerald-600">AI</span>
        </span>
      </Link>

      <nav
        aria-label="CORTEX navigation"
        className="flex items-center gap-0.5 rounded-full border border-slate-900/[0.07] bg-white/70 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_26px_-20px_rgba(15,23,42,0.35)]"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] transition duration-200 sm:px-3.5 sm:text-[10px]",
                item.current
                  ? "bg-slate-900 text-white shadow-[0_8px_18px_-12px_rgba(15,23,42,0.6)]"
                  : "text-slate-500 hover:bg-white/85 hover:text-slate-800",
              )}
            >
              <Icon size={12} strokeWidth={1.8} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={CORTEX_ROUTES.settings}
          aria-label="Settings"
          aria-current={active === "settings" ? "page" : undefined}
          className={cn(
            "cortex-pill cortex-pill-sm transition hover:border-slate-900/15 hover:bg-white hover:text-slate-900",
            active === "settings" && "cortex-pill-active",
          )}
        >
          <Settings size={12} />
          <span className="hidden lg:inline">Settings</span>
        </Link>
        <span className="cortex-pill cortex-pill-sm hidden lg:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Intelligence online
        </span>
        {configured && !loading && user ? (
          <Link
            href="/account"
            className="cortex-pill cortex-pill-sm transition hover:border-slate-900/15 hover:bg-white hover:text-slate-900"
          >
            <UserRound size={12} /> Account
          </Link>
        ) : (
          <Link
            href="/login"
            className="cortex-pill cortex-pill-sm transition hover:border-slate-900/15 hover:bg-white hover:text-slate-900"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
