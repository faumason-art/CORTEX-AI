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
const BUBBLE_MOTION = [
  { phase: 0.32, depth: 0.85 },
  { phase: 1.42, depth: -0.72 },
  { phase: 2.66, depth: 0.9 },
  { phase: 3.78, depth: -0.85 },
  { phase: 4.76, depth: 0.75 },
  { phase: 5.5, depth: -0.8 },
  { phase: 6.4, depth: 0.9 },
] as const;

const NOMINAL_BUBBLE_H = 58;
const BUBBLE_GAP = 26;
const CHIP_GAP = 20;

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };

const clampValue = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Builds a balanced, collision-free orbit layout. The seven questions start on
 * an inner ellipse, interleaved evenly between the seven systems, then relax
 * against the system chips, each other and the safe stage bounds. Anchors are
 * static so positions stay consistent while the brain rotates; motion lives in
 * small local offsets around each anchor.
 */
function buildOrbitLayout(w: number, h: number) {
  const cx = w / 2;
  const band = Math.max(200, (h - TOP_PAD - BOTTOM_PAD) / 2);
  const cy = TOP_PAD + band;
  const chipRx = Math.max(120, w / 2 - CHIP_SIDE_INSET);
  const chipRy = band;

  // Slightly larger bubbles on every desktop/laptop stage, capped on wide screens.
  const bw = Math.round(clampValue(w * 0.238, 212, 240));
  const bh = NOMINAL_BUBBLE_H;

  const minCenterX = bw / 2 + 14;
  const maxCenterX = w - bw / 2 - 14;
  const minCenterY = 46 + bh / 2;
  const maxEdgeBottom = Math.max(46 + bh + 40, h - 138);
  const maxCenterY = maxEdgeBottom - bh / 2;

  const halfW = Math.max(110, cx - bw / 2 - 22);
  const rx = clampValue(halfW, 120, 300);
  const ry = clampValue(Math.min(cy - minCenterY, maxCenterY - cy) - 14, 70, 188);
  const step = (Math.PI * 2) / EXAMPLE_QUESTIONS.length;
  const targets: Point[] = EXAMPLE_QUESTIONS.map((_, i) => {
    const angle = -Math.PI / 2 + (i + 0.5) * step;
    return { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
  });
  const points: Point[] = targets.map((p) => ({ ...p }));

  const chipBoxes: Box[] = SYSTEMS.map((s, i) => {
    const a = (SYSTEM_CHIP_ANGLES[i] * Math.PI) / 180;
    return {
      x: cx + chipRx * Math.sin(a),
      y: cy - chipRy * Math.cos(a),
      w: 58 + s.name.length * 6.15,
      h: 44,
    };
  });

  const constrain = (pull: number) => {
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const t = targets[i];
      if (pull > 0) {
        p.x += (t.x - p.x) * pull;
        p.y += (t.y - p.y) * pull;
      }
      p.x = clampValue(p.x, minCenterX, maxCenterX);
      p.y = clampValue(p.y, minCenterY, maxCenterY);
    }

    // Keep bubbles clear of the docked intelligence-system chips.
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      for (const chip of chipBoxes) {
        const dx = p.x - chip.x;
        const dy = p.y - chip.y;
        const overlapX = (bw + chip.w) / 2 + CHIP_GAP - Math.abs(dx);
        const overlapY = (bh + chip.h) / 2 + CHIP_GAP - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapX < overlapY) {
            p.x += (dx >= 0 ? 1 : -1) * overlapX;
          } else {
            p.y += (dy >= 0 ? 1 : -1) * overlapY;
          }
          p.x = clampValue(p.x, minCenterX, maxCenterX);
          p.y = clampValue(p.y, minCenterY, maxCenterY);
        }
      }
    }

    // Separate bubbles from one another with a guaranteed breathing gap.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const a = points[i];
          const b = points[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const overlapX = bw + BUBBLE_GAP - Math.abs(dx);
          const overlapY = bh + BUBBLE_GAP - Math.abs(dy);
          if (overlapX > 0 && overlapY > 0) {
            if (overlapX < overlapY) {
              const sx = dx === 0 ? (i + j) % 2 ? 1 : -1 : Math.sign(dx);
              const push = (sx * overlapX) / 2;
              a.x -= push;
              b.x += push;
            } else {
              const sy = dy === 0 ? (i + j) % 2 ? 1 : -1 : Math.sign(dy);
              const push = (sy * overlapY) / 2;
              a.y -= push;
              b.y += push;
            }
          }
        }
      }
      for (const p of points) {
        p.x = clampValue(p.x, minCenterX, maxCenterX);
        p.y = clampValue(p.y, minCenterY, maxCenterY);
      }
    }
  };

  for (let iter = 0; iter < 1400; iter++) constrain(iter < 1000 ? 0.03 : 0.004);
  for (let pass = 0; pass < 40; pass++) constrain(0);

  return { cx, cy, chipRx, chipRy, bw, bh, bubbles: points };
}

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

  const layout = useMemo(() => buildOrbitLayout(w, h), [w, h]);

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
        if (hoverRef.current === i) {
          el.style.opacity = "1";
          continue;
        }
        const anchor = L.bubbles[i] ?? { x: L.cx, y: L.cy };
        const b = BUBBLE_MOTION[i % BUBBLE_MOTION.length];
        const motion = reduce ? 0 : 1;
        const x = clampValue(
          anchor.x +
            motion *
              (Math.sin(t * 0.00034 + b.phase) * 3.2 +
                Math.sin(t * 0.00017 + b.phase * 1.6) * 2.4 +
                px * 4 * b.depth),
          hw + 12,
          W - hw - 12,
        );
        const y = clampValue(
          anchor.y +
            motion *
              (Math.sin(t * 0.00042 + b.phase * 1.3) * 3.4 + py * 3 * b.depth),
          hh + 46,
          H - hh - 136,
        );
        const scale = 1 + motion * 0.016 * Math.sin(t * 0.00045 + b.phase * 1.7);

        const bw = el.offsetWidth || L.bw;
        const bh = el.offsetHeight || L.bh;
        const hw = bw / 2;
        const hh = bh / 2;

        el.style.transform = `translate3d(${(x - hw).toFixed(1)}px, ${(y - hh).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = "1";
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
          style={{ left: 0, top: 0, width: layout.bw, opacity: 0 }}
          className="bubble-glass pointer-events-auto absolute cursor-pointer select-none rounded-[20px] px-3.5 py-2.5 text-left will-change-transform"
        >
          <span className="pointer-events-none flex items-start gap-2.5">
            <span className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-[0_4px_10px_-4px_rgba(5,150,105,0.8)]">
              <Sparkles size={11} strokeWidth={1.8} />
            </span>
            <span className="text-[12.5px] font-medium leading-[1.42] tracking-[0.003em] text-slate-700">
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
