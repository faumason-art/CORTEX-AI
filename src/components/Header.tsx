"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, UserRound } from "lucide-react";
import { CortexMark } from "./CortexMark";
import { cn } from "@/lib/cn";
import { useAuth } from "@/state/AuthProvider";

const NAV = [
  { label: "Intelligence Space", href: "/" },
  { label: "Master Accountant", href: "/master-accountant" },
  { label: "Environment", href: "/cortex" },
];

export function Header() {
  const pathname = usePathname();
  const { user, loading, configured } = useAuth();

  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/85 bg-white/65 px-4 backdrop-blur-2xl sm:px-6">
      <Link
        href="/"
        className="flex min-w-0 items-center gap-3"
        aria-label="CORTEX AI home"
      >
        <CortexMark className="h-9 w-9 shrink-0 drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]" />
        <div className="min-w-0 leading-none">
          <div className="whitespace-nowrap text-[15px] font-semibold tracking-[0.24em] text-slate-900">
            CORTEX<span className="text-emerald-600"> AI</span>
          </div>
          <div className="mt-1.5 truncate font-mono text-[8px] uppercase tracking-[0.3em] text-slate-400">
            Property Intelligence
          </div>
        </div>
      </Link>

      <nav
        aria-label="Primary"
        className="hidden items-center gap-1 rounded-full border border-white/90 bg-white/60 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_-16px_rgba(15,23,42,0.3)] backdrop-blur-lg md:flex"
      >
        {NAV.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition",
                active
                  ? "bg-white text-slate-900 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.25)] ring-1 ring-slate-900/[0.05]"
                  : "text-slate-500 hover:bg-white/75 hover:text-slate-800",
              )}
            >
              {item.label === "Master Accountant" ? (
                <Calculator size={13} strokeWidth={1.8} />
              ) : active ? (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              ) : null}
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400 lg:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Master Accountant · Phase 05
        </span>
        {configured && !loading && user ? (
          <Link
            href="/account"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/75 px-3 py-2 text-[11.5px] font-medium text-slate-700 shadow-sm backdrop-blur-xl transition hover:bg-white hover:text-slate-900"
            data-testid="header-account"
          >
            <UserRound size={13} />
            <span className="hidden max-w-[110px] truncate sm:inline">
              {typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name
                ? user.user_metadata.full_name.split(" ")[0]
                : "Account"}
            </span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center rounded-full border border-slate-200/90 bg-white/75 px-3.5 py-2 text-[11.5px] font-medium text-slate-700 shadow-sm backdrop-blur-xl transition hover:bg-white hover:text-slate-900"
            data-testid="header-signin"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
