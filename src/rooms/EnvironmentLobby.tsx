"use client";

import Link from "next/link";
import { ArrowUpRight, CircleDashed, Compass } from "lucide-react";
import { cn } from "@/lib/cn";
import { OperatingHeader } from "@/navigation/OperatingHeader";
import { CORTEX_ROUTES, roomRoute } from "@/navigation/routes";
import { ROOMS } from "@/rooms/registry";
import { useCortexSession } from "@/state/CortexSession";

export function EnvironmentLobby() {
  const { entered, activeRoom } = useCortexSession();

  return (
    <div
      data-testid="cortex-environment"
      className="animate-page-in relative flex min-h-dvh flex-col overflow-hidden bg-[#f4f6f8] text-slate-900"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,#ffffff_0%,#f5f7f9_48%,#e8ecef_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45 [background-image:linear-gradient(to_right,rgba(148,163,184,0.15)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.15)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_72%_62%_at_50%_36%,black_15%,transparent_78%)]"
      />
      <div
        aria-hidden="true"
        className="animate-halo pointer-events-none absolute left-1/2 top-[-18vmin] h-[64vmin] w-[64vmin] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.12),transparent_74%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[4%] top-[12%] h-[34vmin] w-[34vmin] rounded-full bg-[radial-gradient(closest-side,rgba(212,181,127,0.16),transparent_72%)]"
      />

      <OperatingHeader active="environment" />

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-11">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.24em] text-champagne-700">
              <span className="h-1 w-1 rotate-45 bg-champagne-500" />
              CORTEX environment · Entry point
            </p>
            <h1 className="mt-3 text-[clamp(2rem,4.2vw,3.5rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-slate-900">
              The operating <span className="text-slate-400">environment.</span>
            </h1>
            <p className="mt-4 max-w-xl text-[14px] leading-[1.75] text-slate-600 sm:text-[15px]">
              Seven intelligence rooms form the CORTEX operating system. The
              shared environment, navigation and room boundaries are prepared;
              each room&apos;s own workspace will be developed separately.
            </p>
          </div>

          <Link
            href={CORTEX_ROUTES.brain}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/75 px-4 py-2.5 text-[11px] font-medium text-slate-600 shadow-[0_14px_35px_-28px_rgba(15,23,42,0.5)] backdrop-blur-xl transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
          >
            <Compass size={13} />
            Central brain
          </Link>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-white/85 bg-white/55 px-4 py-3 font-mono text-[8px] uppercase tracking-[0.18em] text-slate-500 shadow-[0_20px_50px_-42px_rgba(15,23,42,0.45)] backdrop-blur-xl sm:gap-x-7">
          <span className="flex items-center gap-2 text-emerald-700">
            <span className="animate-pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {entered ? "Environment active" : "Environment foundation ready"}
          </span>
          <span>Shared navigation</span>
          <span>Independent room modules</span>
          <span>Session state</span>
          <span className="text-slate-400 sm:ml-auto">
            Room functionality not built yet
          </span>
        </div>

        <section
          aria-label="CORTEX intelligence rooms"
          className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          {ROOMS.map((room) => {
            const Icon = room.icon;
            const visited = activeRoom === room.id;
            return (
              <Link
                key={room.id}
                href={roomRoute(room.id)}
                data-testid={`room-card-${room.id}`}
                className="group relative flex min-h-[196px] flex-col overflow-hidden rounded-[24px] border border-white/85 bg-white/65 p-5 shadow-[0_18px_45px_-36px_rgba(15,23,42,0.45)] backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 hover:border-emerald-500/25 hover:bg-white/85 hover:shadow-[0_28px_60px_-38px_rgba(15,23,42,0.5)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.11),transparent_72%)] opacity-0 transition duration-500 group-hover:opacity-100"
                />
                <div className="flex items-start justify-between gap-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-100 text-slate-600 shadow-sm transition group-hover:border-emerald-500/20 group-hover:text-emerald-700">
                    <Icon size={18} strokeWidth={1.7} />
                  </span>
                  <span className="flex items-center gap-2 font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
                    {visited && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                        title="Visited this session"
                      />
                    )}
                    System {room.numeral}
                  </span>
                </div>
                <h2 className="mt-5 text-[16px] font-medium tracking-[-0.01em] text-slate-800">
                  {room.name}
                </h2>
                <p className="mt-2 line-clamp-2 text-[11.5px] leading-[1.6] text-slate-500">
                  {room.purpose}
                </p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/65 px-2.5 py-1 font-mono text-[7.5px] uppercase tracking-[0.16em] text-slate-400">
                    <CircleDashed size={10} />
                    Room shell
                  </span>
                  <span className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 transition group-hover:text-emerald-700">
                    Open workspace
                    <ArrowUpRight
                      size={13}
                      className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>

        <p className="mt-7 text-center font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400">
          CORTEX AI · Room foundation · Visual prototype without AI connections
        </p>
      </main>
    </div>
  );
}
