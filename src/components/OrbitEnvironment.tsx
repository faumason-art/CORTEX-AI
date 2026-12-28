"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Sparkles } from "lucide-react";
import {
  EXAMPLE_QUESTIONS,
  SYSTEM_CHIP_ANGLES,
  SYSTEMS,
  type ExampleQuestion,
  type SystemId,
} from "@/lib/systems";
import type { BrainControl } from "@/lib/brain/control";
import { cn } from "@/lib/cn";

type OrbitEnvironmentProps = {
  size: { w: number; h: number };
  selected: SystemId;
  onSelectSystem: (id: SystemId) => void;
  onAsk: (question: ExampleQuestion) => void;
  control: RefObject<BrainControl | null>;
};

const TOP_PAD = 56;
const BOTTOM_PAD = 152;
const CHIP_SIDE_INSET = 128;
const BUBBLE_ORBIT = [
  { phase: 0.32, speed: 1.0, depth: 0.85 },
  { phase: 1.42, speed: 0.84, depth: -0.7 },
  { phase: 2.66, speed: 1.12, depth: 0.9 },
  { phase: 3.78, speed: 0.92, depth: -0.85 },
  { phase: 4.76, speed: 1.08, depth: 0.75 },
  { phase: 5.5, speed: 0.86, depth: -0.8 },
  { phase: 6.4, speed: 0.98, depth: 0.9 },
] as const;

export function OrbitEnvironment({
  size,
  selected,
  onSelectSystem,
  onAsk,
  control,
}: OrbitEnvironmentProps) {
  const bubbleRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hoverRef = useRef<number | null>(null);
  const { w, h } = size;

  const layout = useMemo(() => {
    const cx = w / 2;
    const band = Math.max(200, (h - TOP_PAD - BOTTOM_PAD) / 2);
    const cy = TOP_PAD + band;
    const chipRx = Math.max(120, w / 2 - CHIP_SIDE_INSET);
    const chipRy = band;
    const bubbleRx = Math.max(110, Math.min(chipRx - 48, cx - 136));
    const bubbleRy = chipRy * 0.7;
    return { cx, cy, chipRx, chipRy, bubbleRx, bubbleRy };
  }, [w, h]);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const sizeRef = useRef(size);
  sizeRef.current = size;

  const arcs = useMemo(() => {
    const { cx, cy, chipRx, chipRy } = layout;
    const R = Math.max(90, chipRx * 0.9);
    const point = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return { x: cx + R * Math.sin(a), y: cy - (R * (chipRy / chipRx)) * Math.cos(a) };
    };
    const curve = (a0: number, a1: number) => {
      const p0 = point(a0);
      const p1 = point(a1);
      const mx = (p0.x + p1.x) / 2;
      const my = (p0.y + p1.y) / 2;
      const qx = cx + (mx - cx) * 0.52;
      const qy = cy + (my - cy) * 0.52;
      return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    };
    return SYSTEM_CHIP_ANGLES.map((deg, i) => {
      const next = SYSTEM_CHIP_ANGLES[(i + 1) % SYSTEM_CHIP_ANGLES.length];
      const d1 = curve(deg, next);
      const d2 = curve(deg + 4, deg + 26);
      const from = point(deg + 11);
      return { key: i, d1, d2, from };
    });
  }, [layout]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      void dt;
      const L = layoutRef.current;
      const { w: W, h: H } = sizeRef.current;
      const c = control.current;
      const px = c ? c.px : 0;
      const py = c ? c.py : 0;
      const t = reduce ? 0 : now;

      for (let i = 0; i < EXAMPLE_QUESTIONS.length; i++) {
        const el = bubbleRefs.current[i];
        if (!el) continue;
        if (hoverRef.current === i) continue;
        const b = BUBBLE_ORBIT[i % BUBBLE_ORBIT.length];
        const base = (i / EXAMPLE_QUESTIONS.length) * Math.PI * 2 + 0.42;
        const theta = base + t * 0.00009 * b.speed;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const depth = sin;
        const rx =
          L.bubbleRx + (reduce ? 0 : 12 * Math.sin(now * 0.00036 + b.phase * 2));
        const ry =
          L.bubbleRy + (reduce ? 0 : 6 * Math.sin(now * 0.00042 + b.phase * 2));
        const x = L.cx + rx * cos + px * 16 * b.depth;
        const y =
          L.cy +
          ry * sin +
          (reduce ? 0 : 7 * Math.sin(now * 0.0005 + i * 1.3)) +
          py * 10 * b.depth;
        const scale = 0.88 + depth * 0.1;

        const bw = el.offsetWidth || 220;
        const bh = el.offsetHeight || 60;
        const hw = bw / 2;
        const hh = bh / 2;
        let x2 = x;
        let y2 = y;
        if (x2 + hw > W - 14) x2 = W - 14 - hw;
        if (x2 - hw < 14) x2 = 14 + hw;
        if (y2 - hh < 12) y2 = 12 + hh;
        if (y2 + hh > H - 12) y2 = H - 12 - hh;

        el.style.transform = `translate3d(${(x2 - hw).toFixed(1)}px, ${(y2 - hh).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = (0.38 + 0.62 * ((depth + 1) / 2)).toFixed(3);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [control]);

  if (w <= 0 || h <= 0) return null;

  return (
    <div
      data-testid="orbit-environment"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {/* neural connection lines */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${w} ${h}`}
      >
        <defs>
          <linearGradient id="orbit-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#94a8bb" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#dcc28c" stopOpacity="0.85" />
            <stop offset="1" stopColor="#10b981" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <ellipse
          cx={layout.cx}
          cy={layout.cy}
          rx={layout.chipRx}
          ry={layout.chipRy}
          fill="none"
          stroke="url(#orbit-line)"
          strokeWidth="1"
          strokeDasharray="1 7"
          opacity="0.55"
        />
        <ellipse
          cx={layout.cx}
          cy={layout.cy}
          rx={layout.chipRx * 0.9}
          ry={layout.chipRy * 0.9}
          fill="none"
          stroke="#0f172a"
          strokeOpacity="0.06"
          strokeWidth="1"
        />
        {arcs.map((arc) => (
          <g key={arc.key}>
            <path d={arc.d1} className="neural-line" fill="none" />
            <path d={arc.d2} className="neural-line neural-line-soft" fill="none" />
            <circle
              cx={arc.from.x}
              cy={arc.from.y}
              r="2.4"
              fill="#fbfaf7"
              stroke="#c3a26a"
              strokeWidth="1"
            />
            <circle cx={arc.from.x} cy={arc.from.y} r="1" fill="#10b981" />
          </g>
        ))}
      </svg>

      {/* floating example question bubbles */}
      {EXAMPLE_QUESTIONS.map((q, i) => (
        <button
          key={q.id}
          type="button"
          ref={(el) => {
            bubbleRefs.current[i] = el;
          }}
          onClick={() => onAsk(q)}
          onPointerEnter={() => {
            hoverRef.current = i;
          }}
          onPointerLeave={() => {
            if (hoverRef.current === i) hoverRef.current = null;
          }}
          onFocus={() => {
            hoverRef.current = i;
          }}
          onBlur={() => {
            if (hoverRef.current === i) hoverRef.current = null;
          }}
          data-testid={`question-bubble-${q.id}`}
          aria-label={`Example question: ${q.text}. Loads into the Concierge input.`}
          style={{ left: 0, top: 0, opacity: 0 }}
          className="bubble-glass pointer-events-auto absolute w-[188px] cursor-pointer select-none rounded-[18px] px-3 py-2 text-left will-change-transform"
        >
          <span className="pointer-events-none flex items-start gap-2.5">
            <span className="mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_4px_10px_-4px_rgba(5,150,105,0.8)]">
              <Sparkles size={10} strokeWidth={1.8} />
            </span>
            <span className="text-[11.5px] font-medium leading-[1.4] tracking-[0.005em] text-slate-700">
              {q.text}
            </span>
          </span>
        </button>
      ))}

      {/* seven intelligence systems docked around the orbit */}
      {SYSTEMS.map((s, i) => {
        const angle = (SYSTEM_CHIP_ANGLES[i] * Math.PI) / 180;
        const x = layout.cx + layout.chipRx * Math.sin(angle);
        const y = layout.cy - layout.chipRy * Math.cos(angle);
        const Icon = s.icon;
        const active = selected === s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelectSystem(s.id)}
            aria-pressed={active}
            data-testid={`system-chip-${s.id}`}
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`,
            }}
            className={cn(
              "chip-glass pointer-events-auto absolute flex cursor-pointer items-center gap-2 rounded-r-full p-1 pr-3.5 text-left",
              active && "chip-active",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                active
                  ? "bg-emerald-600 text-white shadow-[0_8px_16px_-8px_rgba(5,150,105,0.8)]"
                  : "bg-white/95 text-slate-500 shadow-sm",
              )}
            >
              <Icon size={14} strokeWidth={1.6} />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-mono text-[7px] uppercase tracking-[0.24em] text-champagne-700">
                System {s.numeral}
              </span>
              <span className="mt-1 whitespace-nowrap text-[11px] font-medium tracking-[0.01em] text-slate-700">
                {s.name}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
