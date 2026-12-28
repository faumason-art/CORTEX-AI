"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Sparkles } from "lucide-react";
import {
  EXAMPLE_QUESTIONS,
  SYSTEM_CHIP_ANGLES,
  SYSTEMS,
  getSystem,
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
  launching?: boolean;
};

type BubbleState = {
  alpha: number;
  scale: number;
  x: number;
  y: number;
  lane: 0 | 1;
  active: boolean;
  init: boolean;
  lift: number;
};

const TOP_PAD = 56;
const BOTTOM_PAD = 152;
const CHIP_SIDE_INSET = 128;
const CHIP_GAP = 22;
const CHIP_H = 44;
const NOMINAL_BUBBLE_H = 80;
const BUBBLE_RX = 15;
const BUBBLE_RY = 11;
const REVEAL_DISTANCE = 150;
const REVEAL_INTERVAL = 560;

const BUBBLE_MOTION = [
  { phase: 0.2, depth: 0.92, speed: 0.44 },
  { phase: 1.9, depth: 0.78, speed: 0.38 },
  { phase: 3.1, depth: 0.86, speed: 0.4 },
  { phase: 4.4, depth: 0.82, speed: 0.36 },
  { phase: 0.9, depth: 0.8, speed: 0.41 },
  { phase: 2.7, depth: 0.85, speed: 0.39 },
  { phase: 5.2, depth: 0.84, speed: 0.37 },
];

function clampValue(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function buildOrbitLayout(w: number, h: number) {
  const cx = w / 2;
  const band = Math.max(200, (h - TOP_PAD - BOTTOM_PAD) / 2);
  const cy = TOP_PAD + band;
  const chipRx = Math.max(120, w / 2 - CHIP_SIDE_INSET);
  const chipRy = band;

  // Two anchored lanes sit in the open bays between the upper and middle
  // intelligence chips. Inactive bubbles stay hidden in the DOM so only the
  // current pair is ever presented around the brain.
  const bw = Math.round(clampValue((w - 64) / 2.85, 232, 312));
  const bh = NOMINAL_BUBBLE_H;
  const leftX = 14 + bw / 2;
  const rightX = w - leftX;
  const midSideY = cy - Math.cos(102.857 * (Math.PI / 180)) * chipRy;
  const safeMinY = TOP_PAD + CHIP_H + CHIP_GAP + bh / 2 + 2;
  const safeMaxY = h - BOTTOM_PAD + 10 - bh / 2;
  const laneY = clampValue(midSideY, safeMinY, safeMaxY);

  return {
    w,
    h,
    cx,
    cy,
    band,
    chipRx,
    chipRy,
    bw,
    bh,
    lanes: [
      { x: leftX, y: laneY },
      { x: rightX, y: laneY },
    ] as const,
  };
}

export function OrbitEnvironment({
  size,
  selected,
  onSelectSystem,
  onAsk,
  control,
  launching = false,
}: OrbitEnvironmentProps) {
  const { w, h } = size;
  const layout = useMemo(() => buildOrbitLayout(w, h), [w, h]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const bubbleRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const bubbleStates = useRef<BubbleState[]>(
    EXAMPLE_QUESTIONS.map((_, i) => ({
      alpha: i === 0 ? 1 : 0,
      scale: 1,
      x: 0,
      y: 0,
      lane: 0,
      active: i === 0,
      init: false,
      lift: 0,
    })),
  );
  const hoverRef = useRef<number | null>(null);
  const launchingRef = useRef(launching);
  launchingRef.current = launching;

  useEffect(() => {
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motion = reduceMotion ? 0 : 1;
    let raf = 0;
    let last = performance.now();
    let revealCount = 1;
    let lastRevealAt = last;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.05);
      last = now;
      const L = layoutRef.current;
      if (!L || L.w <= 0 || L.h <= 0) return;

      const c = control.current;
      const explored = c?.exploration ?? 0;
      const targetCount = Math.min(
        EXAMPLE_QUESTIONS.length,
        1 + Math.floor(Math.max(0, explored) / REVEAL_DISTANCE),
      );
      if (targetCount > revealCount) {
        // Reveal one new question at a time so exploration feels progressive.
        if (now - lastRevealAt >= REVEAL_INTERVAL) {
          revealCount += 1;
          lastRevealAt = now;
        }
      } else {
        lastRevealAt = now;
      }

      const newest = revealCount - 1;
      const oldest = revealCount >= 2 ? revealCount - 2 : -1;
      const newestLane: 0 | 1 = newest % 2 === 0 ? 0 : 1;
      const laneOf: Partial<Record<number, 0 | 1>> = {};
      laneOf[newest] = newestLane;
      if (oldest >= 0) laneOf[oldest] = (1 - newestLane) as 0 | 1;

      const pointerX = c?.px ?? 0;
      const pointerY = c?.py ?? 0;
      const pulse = c?.pulse ?? 0;
      const isLaunching = launchingRef.current;

      for (let i = 0; i < EXAMPLE_QUESTIONS.length; i++) {
        const el = bubbleRefs.current[i];
        if (!el) continue;
        const st = bubbleStates.current[i];
        const targetLane = laneOf[i];
        const isActive = targetLane !== undefined && !isLaunching;

        if (isActive) {
          if (!st.active && st.alpha < 0.05) {
            const a = L.lanes[targetLane];
            st.x = a.x;
            st.y = a.y;
            st.init = true;
          }
          st.active = true;
          st.lane = targetLane;
        } else if (st.active) {
          st.active = false;
        }

        const anchor = L.lanes[isActive ? (targetLane as 0 | 1) : st.lane];
        const orbit = BUBBLE_MOTION[i] ?? BUBBLE_MOTION[0];
        const depth = orbit.depth;
        const cosPhase = Math.cos(now * orbit.speed + orbit.phase);
        const sinPhase = Math.sin(now * orbit.speed + orbit.phase);
        const targetX = clampValue(
          anchor.x +
            pointerX * 4 * depth +
            cosPhase * 2.8 * motion * depth +
            pulse * 56 * depth * motion,
          L.bw / 2 + 12,
          L.w - L.bw / 2 - 12,
        );
        const targetY = clampValue(
          anchor.y +
            pointerY * 3.2 * depth +
            sinPhase * 2.6 * motion * depth +
            pulse * 20 * (0.4 + 0.6 * depth) * motion,
          L.bh / 2 + 46,
          L.h - L.bh / 2 - 132,
        );

        if (!st.init) {
          st.x = targetX;
          st.y = targetY;
          st.init = true;
        }
        const follow = 1 - Math.exp(-dt * 5.2);
        st.x += (targetX - st.x) * follow;
        st.y += (targetY - st.y) * follow;

        const targetAlpha = isActive ? 1 : 0;
        st.alpha +=
          (targetAlpha - st.alpha) *
          (1 - Math.exp(-dt * (isActive ? 5.0 : 4.2)));
        if (!isActive && st.alpha < 0.004) st.alpha = 0;

        const hovered = isActive && hoverRef.current === i;
        st.lift += ((hovered ? 1 : 0) - st.lift) * (1 - Math.exp(-dt * 10));

        const bob = cosPhase * 0.012 * motion * depth;
        const baseScale = 0.955 + 0.045 * st.alpha;
        st.scale = baseScale * (1 + bob) * (1 + st.lift * 0.028);

        const shown = st.alpha > 0.012;
        const transform = `translate3d(${(st.x - L.bw / 2).toFixed(2)}px, ${(
          st.y -
          L.bh / 2
        ).toFixed(2)}px, 0) scale(${st.scale.toFixed(4)})`;
        if (el.style.transform !== transform) el.style.transform = transform;
        el.style.opacity = st.alpha.toFixed(3);

        const visibility = shown ? "visible" : "hidden";
        if (el.style.visibility !== visibility) {
          el.style.visibility = visibility;
        }
        const pointerEvents = isActive && shown ? "auto" : "none";
        if (el.style.pointerEvents !== pointerEvents) {
          el.style.pointerEvents = pointerEvents;
        }
        const tabIndex = isActive ? 0 : -1;
        if (el.tabIndex !== tabIndex) el.tabIndex = tabIndex;
        const ariaHidden = isActive ? "false" : "true";
        if (el.getAttribute("aria-hidden") !== ariaHidden) {
          el.setAttribute("aria-hidden", ariaHidden);
        }
        const activeAttr = isActive ? "true" : "false";
        if (el.dataset.active !== activeAttr) {
          el.dataset.active = activeAttr;
        }
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [control]);

  if (!w || !h) return null;

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 z-20 overflow-hidden",
        "transition-opacity duration-500 ease-out",
        launching && "opacity-0 duration-300",
      )}
    >
      {/* Neural ties from the brain out to the orbiting systems and back down. */}
      <svg
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="orbit-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#94a8bb" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#dcc28c" stopOpacity="0.85" />
            <stop offset="1" stopColor="#10b981" stopOpacity="0.5" />
          </linearGradient>
          <radialGradient id="orbit-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#10b981" stopOpacity="0.16" />
            <stop offset="0.6" stopColor="#10b981" stopOpacity="0.04" />
            <stop offset="1" stopColor="#10b981" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse
          cx={layout.cx}
          cy={layout.cy}
          rx={layout.chipRx}
          ry={layout.chipRy}
          fill="none"
          stroke="url(#orbit-line)"
          strokeWidth="1"
          strokeDasharray="2 8"
          className="orbit-ring"
        />
        <ellipse
          cx={layout.cx}
          cy={layout.cy}
          rx={layout.chipRx + 24}
          ry={layout.chipRy + 22}
          fill="none"
          stroke="#94a8bb"
          strokeOpacity="0.22"
          strokeWidth="1"
          strokeDasharray="1 15"
          className="orbit-ring-slow"
        />
        <circle
          cx={layout.cx}
          cy={layout.cy}
          r={Math.max(140, layout.chipRx * 0.56)}
          fill="url(#orbit-halo)"
        />

        {SYSTEMS.map((s, i) => {
          const a = ((SYSTEM_CHIP_ANGLES[i] - 90) * Math.PI) / 180;
          const x = layout.cx + Math.cos(a) * layout.chipRx;
          const y = layout.cy + Math.sin(a) * layout.chipRy;
          const isSelected = selected === s.id;
          const startX =
            layout.cx + Math.cos(a) * (Math.max(140, layout.chipRx * 0.42));
          const startY =
            layout.cy + Math.sin(a) * (Math.max(140, layout.chipRy * 0.42));
          return (
            <g key={s.id}>
              <path
                d={`M ${startX} ${startY} L ${x} ${y}`}
                fill="none"
                stroke="url(#orbit-line)"
                strokeWidth={isSelected ? 1.4 : 0.8}
                strokeOpacity={isSelected ? 0.9 : 0.32}
                strokeDasharray="3 6"
                className="neural-line"
                style={{ animationDelay: `${i * 0.35}s` }}
              />
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 4 : 2.5}
                fill={isSelected ? "#10b981" : "#d6bb87"}
                opacity={isSelected ? 0.95 : 0.55}
              />
            </g>
          );
        })}

        <path
          d={`M ${layout.cx - layout.chipRx * 0.9} ${
            layout.cy + layout.chipRy * 0.98
          } Q ${layout.cx} ${layout.cy + layout.chipRy * 1.12} ${
            layout.cx + layout.chipRx * 0.9
          } ${layout.cy + layout.chipRy * 0.98}`}
          fill="none"
          stroke="url(#orbit-line)"
          strokeWidth="1"
          strokeDasharray="1 6"
          opacity="0.55"
          className="neural-flow"
        />
      </svg>

      {/* Seven intelligence systems on the 360° orbital ring. */}
      {SYSTEMS.map((s, i) => {
        const a = ((SYSTEM_CHIP_ANGLES[i] - 90) * Math.PI) / 180;
        const x = layout.cx + Math.cos(a) * layout.chipRx;
        const y = layout.cy + Math.sin(a) * layout.chipRy;
        const isSelected = selected === s.id;
        const Icon = s.icon;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelectSystem(s.id)}
            aria-pressed={isSelected}
            style={{ left: `${x}px`, top: `${y}px` }}
            className={cn(
              "pointer-events-auto absolute z-30 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border pl-2 pr-3 py-1.5",
              "text-[11.5px] font-medium tracking-tight whitespace-nowrap backdrop-blur-md",
              "transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50",
              "hover:-translate-y-1/2 hover:scale-[1.04] hover:border-emerald-300/70 hover:bg-white/95",
              isSelected
                ? "border-emerald-400/70 bg-white text-slate-800 shadow-[0_8px_26px_-8px_rgba(16,185,129,0.55),inset_0_1px_0_rgba(255,255,255,0.9)]"
                : "border-white/80 bg-white/70 text-slate-600 shadow-[0_6px_20px_-10px_rgba(51,65,85,0.28),inset_0_1px_0_rgba(255,255,255,0.85)]",
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full transition-colors",
                isSelected
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-slate-100/80 text-slate-500",
              )}
            >
              <Icon size={13} strokeWidth={1.8} />
            </span>
            {s.name}
          </button>
        );
      })}

      {/* Emerging questions — only the current pair is presented; older
          questions fade away as new ones surface from the user's exploration. */}
      <div className="pointer-events-none absolute inset-0 z-40">
        <div
          className={cn(
            "absolute inset-0",
            launching && "opacity-0 transition-opacity duration-300",
          )}
        >
          {EXAMPLE_QUESTIONS.map((q, i) => {
            const Icon = getSystem(q.systemId).icon;
            return (
              <button
                key={q.id}
                ref={(el) => {
                  bubbleRefs.current[i] = el;
                }}
                type="button"
                data-testid={`question-bubble-${q.id}`}
                data-question={q.text}
                data-active={i === 0 ? "true" : "false"}
                aria-label={`Ask: ${q.text}`}
                aria-hidden={i === 0 ? "false" : "true"}
                tabIndex={i === 0 ? 0 : -1}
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
                style={{
                  width: `${layout.bw}px`,
                  visibility: i === 0 ? "visible" : "hidden",
                  opacity: i === 0 ? 1 : 0,
                  pointerEvents: i === 0 ? "auto" : "none",
                }}
                className={cn(
                  "bubble-glass group pointer-events-auto absolute left-0 top-0 flex items-start gap-3 rounded-[24px]",
                  "px-[18px] py-[15px] text-left backdrop-blur-xl will-change-transform",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/55",
                )}
              >
                <span className="bubble-dot mt-[5px] flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/80 text-emerald-500 shadow-[0_3px_14px_-5px_rgba(16,185,129,0.5)]">
                  <Sparkles size={14} strokeWidth={1.7} />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-600/85">
                    {q.tag}
                  </span>
                  <span className="text-[15px] font-medium leading-[1.42] tracking-[0.005em] text-slate-700 group-hover:text-slate-900">
                    {q.text}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
