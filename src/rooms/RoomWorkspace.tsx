"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { OperatingHeader } from "@/navigation/OperatingHeader";
import { CORTEX_ROUTES, roomRoute } from "@/navigation/routes";
import { ROOMS, getRoom } from "@/rooms/registry";
import { useCortexSession } from "@/state/CortexSession";

export function RoomWorkspace({ roomId }: { roomId: string }) {
  const room = getRoom(roomId);
  const { entered, setActiveRoom } = useCortexSession();

  useEffect(() => {
    if (room) setActiveRoom(room.id);
  }, [room, setActiveRoom]);

  if (!room) return null;

  const RoomComponent = room.component;
  const Icon = room.icon;

  return (
    <div
      data-testid="room-workspace"
      data-room-id={room.id}
      className="animate-page-in relative flex min-h-dvh flex-col overflow-hidden bg-[#f4f6f8] text-slate-900"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(115%_90%_at_50%_0%,#ffffff_0%,#f5f7f9_50%,#e9edf0_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(to_right,rgba(148,163,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.14)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_70%_65%_at_50%_40%,black_18%,transparent_78%)]"
      />
      <OperatingHeader active="room" />

      <div className="relative z-10 flex min-h-0 flex-1">
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-slate-200/70 bg-white/45 px-4 py-6 backdrop-blur-xl lg:flex">
          <span className="px-2 font-mono text-[8.5px] uppercase tracking-[0.24em] text-slate-400">
            Intelligence rooms
          </span>
          <nav aria-label="CORTEX rooms" className="mt-4 flex flex-col gap-1">
            {ROOMS.map((item) => {
              const ItemIcon = item.icon;
              const current = item.id === room.id;
              return (
                <Link
                  key={item.id}
                  href={roomRoute(item.id)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition duration-200",
                    current
                      ? "bg-white text-slate-900 shadow-[0_14px_35px_-28px_rgba(15,23,42,0.6)] ring-1 ring-slate-200/70"
                      : "text-slate-500 hover:bg-white/70 hover:text-slate-800",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition",
                      current
                        ? "border-emerald-500/15 bg-emerald-50 text-emerald-700"
                        : "border-slate-200/70 bg-white/60 text-slate-400 group-hover:text-slate-600",
                    )}
                  >
                    <ItemIcon size={14} strokeWidth={1.7} />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block font-mono text-[7.5px] uppercase tracking-[0.2em]",
                        current ? "text-champagne-700" : "text-slate-400",
                      )}
                    >
                      System {item.numeral}
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] font-medium leading-tight">
                      {item.name}
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto border-t border-slate-200/70 px-2 pt-4">
            <Link
              href={CORTEX_ROUTES.brain}
              className="inline-flex items-center gap-2 text-[11.5px] text-slate-500 transition hover:text-slate-800"
            >
              <ArrowLeft size={13} />
              Central brain
            </Link>
            <p className="mt-3 font-mono text-[7.5px] uppercase tracking-[0.2em] text-slate-400">
              Specialist intelligence · live engine
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-7 lg:px-9">
          <div className="mx-auto w-full max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.2em] text-slate-400"
              >
                <Link
                  href={CORTEX_ROUTES.environment}
                  className="transition hover:text-slate-600"
                >
                  Environment
                </Link>
                <ChevronRight size={11} />
                <span className="text-slate-500">System {room.numeral}</span>
              </nav>
              <Link
                href={CORTEX_ROUTES.environment}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 transition hover:text-slate-800"
              >
                <ArrowLeft size={12} />
                All rooms
              </Link>
            </div>

            <header className="mt-6 flex flex-wrap items-end justify-between gap-5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/90 bg-gradient-to-br from-white to-slate-100 text-slate-600 shadow-[0_14px_30px_-22px_rgba(15,23,42,0.5)]">
                  <Icon size={22} strokeWidth={1.6} />
                </div>
                <div>
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.22em] text-champagne-700">
                    Room workspace · {room.domain}
                  </p>
                  <h1 className="mt-1 text-[clamp(1.7rem,3.6vw,2.5rem)] font-semibold tracking-[-0.03em] text-slate-900">
                    {room.name}
                  </h1>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[8px] uppercase tracking-[0.18em]",
                  entered
                    ? "border-emerald-500/25 bg-emerald-50/80 text-emerald-700"
                    : "border-slate-200 bg-white/70 text-slate-500",
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {entered ? "Environment active · Intelligence online" : "Intelligence online"}
              </span>
            </header>

            <div
              aria-label="Switch CORTEX room"
              className="-mx-1 mt-5 flex gap-1.5 overflow-x-auto px-1 pb-2 lg:hidden"
            >
              {ROOMS.map((item) => (
                <Link
                  key={item.id}
                  href={roomRoute(item.id)}
                  aria-current={item.id === room.id ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.14em] transition",
                    item.id === room.id
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200/80 bg-white/70 text-slate-500 hover:text-slate-800",
                  )}
                >
                  {item.domain}
                </Link>
              ))}
            </div>

            <div className="mt-5">
              <RoomComponent room={room} />
            </div>

            <p className="mt-5 text-center font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400">
              Room module {room.numeral} of VII · Independent workspace boundary
              · Deterministic specialist engine
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
