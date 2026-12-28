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
  compact?: boolean;
};

type BubbleState = {
  alpha: number;
  scale: number;
  x: number;
  y: number;
  init: boolean;
  active: boolean;
  lift: number;
  facing: number;
  anchorX: number;
  anchorY: number;
};

type ProjectedAnchor = {
  index: number;
  x: number;
  y: number;
  facing: number;
  clearance: number;
  eligible: boolean;
  score: number;
};

const TOP_PAD = 58;
const BUBBLE_HEIGHT = 104;

function clampValue(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function buildOrbitLayout(w: number, h: number) {
  const cx = w / 2;
  const band = Math.max(200, (h - TOP_PAD - 150) / 2);
  const cy = TOP_PAD + band;
  const chipRx = Math.max(120, w / 2 - 128);
  const chipRy = band;
  return {
    w,
    h,
    cx,
    cy,
    band,
    chipRx,
    chipRy,
  };
}

function projectAnchor(
  anchor: readonly [number, number, number],
  matrix: number[],
  cameraLocal: readonly [number, number, number],
) {
  const [x, y, z] = anchor;
  const clipX = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
  const clipY = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
  const clipW = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
  if (clipW <= 0.05) return null;
  const length = Math.hypot(x, y, z) || 1;
  const facing =
    (x * cameraLocal[0] + y * cameraLocal[1] + z * cameraLocal[2]) / length;
  return {
    ndcX: clipX / clipW,
    ndcY: clipY / clipW,
    facing,
  };
}

export function OrbitEnvironment({
  size,
  selected,
  onSelectSystem,
  onAsk,
  control,
  launching = false,
  compact = false,
}: OrbitEnvironmentProps) {
  const { w, h } = size;
  const layout = useMemo(() => buildOrbitLayout(w, h), [w, h]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const bubbleRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const bubbleStates = useRef<BubbleState[]>(
    EXAMPLE_QUESTIONS.map(() => ({
      alpha: 0,
      scale: 1,
      x: 0,
      y: 0,
      init: false,
      active: false,
      lift: 0,
      facing: 0,
      anchorX: 0,
      anchorY: 0,
    })),
  );
  const hoverRef = useRef<number | null>(null);
  const launchingRef = useRef(launching);
  launchingRef.current = launching;
  const compactRef = useRef(compact);
  compactRef.current = compact;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.05);
      last = now;
      const L = layoutRef.current;
      const isCompact = compactRef.current;
      if (!L || L.w <= 0 || L.h <= 0) return;

      const c = control.current;
      const matrix = c?.viewProjection;
      const cameraLocal = c?.cameraLocal;
      const isLaunching = launchingRef.current;

      const bw = isCompact
        ? Math.min(L.w - 28, 330)
        : Math.round(clampValue((L.w - 120) / 2.9, 260, 340));
      const bh = BUBBLE_HEIGHT;
      const bottomPad = isCompact ? 52 : 150;
      const minX = bw / 2 + 12;
      const maxX = L.w - bw / 2 - 12;
      const minY = bh / 2 + TOP_PAD + 8;
      const maxY = L.h - bh / 2 - bottomPad;

      const brainRx = Math.min(L.w * 0.31, L.h * 0.36);
      const brainRy = Math.min(L.w * 0.24, L.h * 0.3);
      const brainCx = L.w / 2;
      const brainCy = L.h * (compact ? 0.48 : 0.48);

      const projected: ProjectedAnchor[] = EXAMPLE_QUESTIONS.map(
        (question, index) => {
          if (!matrix || !cameraLocal) {
            return {
              index,
              x: 0,
              y: 0,
              facing: -1,
              clearance: 0,
              eligible: false,
              score: -Infinity,
            };
          }
          const p = projectAnchor(question.anchor, matrix, cameraLocal);
          if (!p) {
            return {
              index,
              x: 0,
              y: 0,
              facing: -1,
              clearance: 0,
              eligible: false,
              score: -Infinity,
            };
          }
          const x = ((p.ndcX + 1) / 2) * L.w;
          const y = ((1 - p.ndcY) / 2) * L.h;
          const clearance = Math.hypot(
            (x - brainCx) / brainRx,
            (y - brainCy) / brainRy,
          );
          const inBounds = x >= minX && x <= maxX && y >= minY && y <= maxY;
          const overlapsSystem = !isCompact
            ? SYSTEMS.some((_, i) => {
                const a = ((SYSTEM_CHIP_ANGLES[i] - 90) * Math.PI) / 180;
                const cx = L.cx + Math.cos(a) * L.chipRx;
                const cy = L.cy + Math.sin(a) * L.chipRy;
                return (
                  Math.abs(x - cx) < bw / 2 + 76 &&
                  Math.abs(y - cy) < bh / 2 + 22
                );
              })
            : false;
          const eligible =
            p.facing > 0.16 && clearance > 1.16 && inBounds && !overlapsSystem;
          return {
            index,
            x,
            y,
            facing: p.facing,
            clearance,
            eligible,
            score: p.facing * 0.9 + Math.min(clearance, 2) * 0.55,
          };
        },
      );

      const active = new Set<number>();
      if (!isLaunching) {
        if (isCompact) {
          // On narrow screens one front-facing anchor is presented in a safe
          // lane beneath the brain, tied to the anchor that is actually front.
          const best = projected
            .filter((p) => p.facing > 0.05 && (!matrix || p.x > -200))
            .sort((a, b) => b.facing - a.facing)[0];
          if (best) active.add(best.index);
        } else {
          // Keep current bubbles stable while their fixed anchors remain
          // eligible, then fill spare capacity with the strongest anchors.
          const eligible = projected
            .filter((p) => p.eligible)
            .sort((a, b) => b.score - a.score);
          for (const p of eligible) {
            if (active.size >= 2) break;
            if (!bubbleStates.current[p.index]?.active) continue;
            active.add(p.index);
          }
          for (const p of eligible) {
            if (active.size >= 2) break;
            if (active.has(p.index)) continue;
            const conflict = [...active].some((other) => {
              const q = projected[other];
              return (
                Math.abs(p.x - q.x) < bw * 0.98 &&
                Math.abs(p.y - q.y) < bh * 1.12
              );
            });
            if (!conflict) active.add(p.index);
          }
        }
      }

      for (let i = 0; i < EXAMPLE_QUESTIONS.length; i++) {
        const el = bubbleRefs.current[i];
        if (!el) continue;
        const st = bubbleStates.current[i];
        const point = projected[i];
        const isActive = active.has(i) && Boolean(point);
        let targetX = st.x;
        let targetY = st.y;
        if (point) {
          if (isCompact) {
            targetX = clampValue(point.x, minX, maxX);
            targetY = L.h - bottomPad - bh / 2;
          } else {
            targetX = point.x;
            targetY = point.y;
          }
          st.anchorX = point.x;
          st.anchorY = point.y;
          st.facing = point.facing;
        }

        if (isActive && !st.active && st.alpha < 0.05) {
          // A new anchor enters at its actual current perspective position,
          // never teleporting from another location on the screen.
          st.x = targetX;
          st.y = targetY;
          st.init = true;
        }
        st.active = isActive;

        if (!st.init) {
          st.x = targetX;
          st.y = targetY;
          st.init = true;
        }

        const follow = 1 - Math.exp(-dt * (isCompact ? 7 : 13));
        st.x += (targetX - st.x) * follow;
        st.y += (targetY - st.y) * follow;

        const targetAlpha = isActive ? 1 : 0;
        st.alpha +=
          (targetAlpha - st.alpha) *
          (1 - Math.exp(-dt * (isActive ? 6.2 : 4.6)));
        if (!isActive && st.alpha < 0.004) st.alpha = 0;

        const hovered = isActive && hoverRef.current === i;
        st.lift += ((hovered ? 1 : 0) - st.lift) * (1 - Math.exp(-dt * 10));

        // Perspective scaling is subtle so text stays comfortable to read.
        const perspective = isCompact
          ? 1
          : clampValue(0.9 + Math.max(0, st.facing) * 0.12, 0.9, 1.02);
        st.scale = perspective * st.alpha * (1 + st.lift * 0.022);

        const shown = st.alpha > 0.012;
        const transform = `translate3d(${(st.x - bw / 2).toFixed(2)}px, ${(
          st.y -
          bh / 2
        ).toFixed(2)}px, 0) scale(${Math.max(0.001, st.scale).toFixed(4)})`;
        if (el.style.transform !== transform) el.style.transform = transform;
        el.style.width = `${bw}px`;
        el.style.opacity = st.alpha.toFixed(3);
        el.dataset.facing = st.facing.toFixed(2);
        el.dataset.anchorX = st.anchorX.toFixed(1);
        el.dataset.anchorY = st.anchorY.toFixed(1);

        const visibility = shown ? "visible" : "hidden";
        if (el.style.visibility !== visibility) el.style.visibility = visibility;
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
        if (el.dataset.active !== activeAttr) el.dataset.active = activeAttr;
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
      {!compact && (
        <>
          {/* Neural ties from the brain out to the orbiting systems. */}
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
                <stop offset="0" stopColor="#10b981" stopOpacity="0.12" />
                <stop offset="0.6" stopColor="#10b981" stopOpacity="0.03" />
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
                layout.cx +
                Math.cos(a) * (Math.max(140, layout.chipRx * 0.42));
              const startY =
                layout.cy +
                Math.sin(a) * (Math.max(140, layout.chipRy * 0.42));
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

          {/* Seven intelligence systems on the outer 360° orbital ring. */}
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
        </>
      )}

      {/* Questions live at fixed points on the rotating brain frame. Each frame
          projects those points through the real camera so perspective, depth
          and rear-facing fade follow the brain's 360° orientation. */}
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
                data-anchor={q.anchor.join(",")}
                data-active="false"
                aria-label={`Ask: ${q.text}`}
                aria-hidden="true"
                tabIndex={-1}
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
                  width: compact
                    ? Math.min(w - 28, 330)
                    : Math.round(clampValue((w - 120) / 2.9, 260, 340)),
                  visibility: "hidden",
                  opacity: 0,
                  pointerEvents: "none",
                }}
                className={cn(
                  "bubble-glass group absolute left-0 top-0 flex items-start gap-3 rounded-[26px]",
                  "min-h-[104px] px-5 py-4 text-left backdrop-blur-xl will-change-transform",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/55",
                )}
              >
                <span className="bubble-dot mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/80 text-emerald-500 shadow-[0_3px_14px_-5px_rgba(16,185,129,0.5)]">
                  <Icon size={16} strokeWidth={1.7} />
                </span>
                <span className="flex min-w-0 flex-col gap-1.5">
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-600/90">
                    <Sparkles size={11} strokeWidth={1.8} />
                    {q.tag}
                  </span>
                  <span className="text-[16px] font-medium leading-[1.38] tracking-[0.002em] text-slate-700 group-hover:text-slate-900">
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
