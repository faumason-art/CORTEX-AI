"use client";

import Link from "next/link";
import { Compass, LayoutGrid } from "lucide-react";
import { CortexMark } from "@/components/CortexMark";
import { cn } from "@/lib/cn";
import { CORTEX_ROUTES } from "./routes";

type OperatingHeaderProps = {
  active?: "environment" | "room";
};

export function OperatingHeader({ active = "environment" }: OperatingHeaderProps) {
  const navItems = [
    {
      href: CORTEX_ROUTES.brain,
      label: "Central Brain",
      icon: Compass,
      current: false,
    },
    {
      href: CORTEX_ROUTES.environment,
      label: "Environment",
      icon: LayoutGrid,
      current: active === "environment" || active === "room",
    },
  ];

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/65 px-4 backdrop-blur-xl sm:px-6">
      <Link
        href={CORTEX_ROUTES.brain}
        aria-label="CORTEX AI — return to central brain"
        className="flex shrink-0 items-center gap-2.5"
      >
        <CortexMark className="h-8 w-8" />
        <span className="font-mono text-[11.5px] font-semibold uppercase tracking-[0.26em] text-slate-800">
          CORTEX <span className="text-emerald-600">AI</span>
        </span>
      </Link>

      <nav
        aria-label="CORTEX navigation"
        className="flex items-center gap-0.5 rounded-full border border-slate-200/80 bg-white/70 p-1 shadow-[0_10px_30px_-24px_rgba(15,23,42,0.45)]"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] transition sm:px-3.5 sm:text-[9.5px]",
                item.current
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-500 hover:bg-white hover:text-slate-800",
              )}
            >
              <Icon size={12} strokeWidth={1.8} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <span className="hidden items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.22em] text-slate-400 md:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Foundation · Visual prototype
      </span>
    </header>
  );
}
