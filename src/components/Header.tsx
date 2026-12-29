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
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-900/[0.06] bg-white/78 px-4 shadow-[0_10px_34px_-30px_rgba(15,23,42,0.38)] backdrop-blur-2xl sm:px-6">
      <Link
        href="/"
        className="flex min-w-0 items-center gap-3"
        aria-label="CORTEX AI home"
      >
        <CortexMark className="h-8 w-8 shrink-0 drop-shadow-[0_4px_10px_rgba(15,23,42,0.1)]" />
        <div className="min-w-0 leading-none">
          <div className="whitespace-nowrap text-[14.5px] font-semibold tracking-[0.19em] text-slate-900">
            CORTEX<span className="text-emerald-600"> AI</span>
          </div>
          <div className="mt-1.5 truncate font-mono text-[8.5px] font-medium uppercase tracking-[0.22em] text-slate-500">
            Property Intelligence
          </div>
        </div>
      </Link>

      <nav
        aria-label="Primary"
        className="hidden items-center gap-1 rounded-full border border-slate-900/[0.07] bg-white/70 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_26px_-20px_rgba(15,23,42,0.35)] backdrop-blur-lg md:flex"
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
                "inline-flex min-h-8 items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition duration-200",
                active
                  ? "bg-slate-900 text-white shadow-[0_8px_18px_-12px_rgba(15,23,42,0.6)]"
                  : "text-slate-500 hover:bg-white/80 hover:text-slate-800",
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
        <span className="cortex-pill cortex-pill-sm hidden lg:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Master Accountant · Phase 05
        </span>
        {configured && !loading && user ? (
          <Link
            href="/account"
            className="inline-flex min-h-9 items-center gap-2 rounded-full border border-slate-900/[0.09] bg-white/80 px-3.5 py-2 text-[12px] font-medium text-slate-700 shadow-[0_10px_24px_-22px_rgba(15,23,42,0.45)] backdrop-blur-xl transition hover:-translate-y-px hover:border-slate-900/15 hover:bg-white hover:text-slate-900"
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
            className="inline-flex min-h-9 items-center rounded-full border border-slate-900/[0.09] bg-white/80 px-4 py-2 text-[12px] font-medium text-slate-700 shadow-[0_10px_24px_-22px_rgba(15,23,42,0.45)] backdrop-blur-xl transition hover:-translate-y-px hover:border-slate-900/15 hover:bg-white hover:text-slate-900"
            data-testid="header-signin"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
