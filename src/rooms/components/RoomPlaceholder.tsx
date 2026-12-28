import { Check, CircleDashed, Lock } from "lucide-react";
import type { RoomComponentProps } from "@/rooms/types";

const FOUNDATION_READY = [
  "Independent room module",
  "Shared CORTEX navigation",
  "Shared session state",
] as const;

export function RoomPlaceholder({ room }: RoomComponentProps) {
  const Icon = room.icon;

  return (
    <section
      data-testid="room-placeholder"
      data-room-id={room.id}
      className="relative overflow-hidden rounded-[28px] border border-white/85 bg-white/65 shadow-[0_30px_80px_-55px_rgba(15,23,42,0.55)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/65 px-5 py-4 sm:px-7">
        <span className="flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.22em] text-champagne-700">
          <span className="h-1 w-1 rotate-45 bg-champagne-500" />
          Room shell · System {room.numeral}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/75 px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.18em] text-slate-400">
          <CircleDashed size={11} />
          Not built yet
        </span>
      </div>

      <div className="relative grid min-h-[300px] place-items-center overflow-hidden px-6 py-12 sm:min-h-[350px]">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-50 [background-image:linear-gradient(to_right,rgba(148,163,184,0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.16)_1px,transparent_1px)] [background-size:42px_42px] [mask-image:radial-gradient(ellipse_62%_62%_at_50%_50%,black_16%,transparent_76%)]"
        />
        <div
          aria-hidden="true"
          className="animate-halo absolute left-1/2 top-1/2 h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.14),transparent_74%)]"
        />

        <div className="relative flex max-w-lg flex-col items-center text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-[22px] border border-white/90 bg-gradient-to-br from-white to-slate-100 text-slate-600 shadow-[0_16px_35px_-22px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.9)]">
            <Icon size={26} strokeWidth={1.5} />
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-emerald-500/80" />
          </div>
          <p className="mt-5 font-mono text-[8.5px] uppercase tracking-[0.24em] text-slate-400">
            Independent workspace boundary
          </p>
          <h2 className="mt-2 text-[24px] font-medium tracking-[-0.02em] text-slate-800 sm:text-[27px]">
            {room.name}
          </h2>
          <p className="mt-3 max-w-[460px] text-[12.5px] leading-[1.75] text-slate-500">
            {room.purpose}
          </p>
          <p className="mt-4 max-w-[430px] text-[11px] leading-[1.7] text-slate-400">
            This room is an empty shell in the foundation phase. Its layout,
            room data, specialist agents and future AI integration will be
            built separately in a later stage.
          </p>
        </div>
      </div>

      <div className="grid gap-5 border-t border-slate-200/65 px-5 py-5 sm:grid-cols-2 sm:px-7">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
            Foundation ready
          </p>
          <ul className="mt-3 space-y-2">
            {FOUNDATION_READY.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2 text-[11.5px] text-slate-600"
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <Check size={10} strokeWidth={2.1} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
            Reserved for later development
          </p>
          <ul className="mt-3 space-y-2">
            {room.signals.slice(0, 3).map((signal) => (
              <li
                key={signal}
                className="flex items-center gap-2 text-[11.5px] text-slate-500"
              >
                <CircleDashed
                  size={11}
                  className="shrink-0 text-slate-400"
                />
                {signal}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/65 px-5 py-3 font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400 sm:px-7">
        <span className="flex items-center gap-1.5">
          <Lock size={10} />
          No room functionality or AI connected
        </span>
        <span>Room module {room.numeral} · CORTEX OS</span>
      </div>
    </section>
  );
}
