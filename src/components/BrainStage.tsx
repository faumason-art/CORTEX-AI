"use client";

import {
  Component,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Move } from "lucide-react";
import BrainCanvas from "./three/BrainCanvas";
import { OrbitEnvironment } from "./OrbitEnvironment";
import { ConciergeBar } from "./ConciergeBar";
import type { BrainControl } from "@/lib/brain/control";
import type { ExampleQuestion, SystemId } from "@/lib/systems";
import { cn } from "@/lib/cn";

class WebGLBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("CORTEX AI: WebGL scene unavailable", error);
  }
  render() {
    if (this.state.failed) {
      return (
        <div
          data-testid="brain-fallback"
          className="absolute inset-0 z-10 flex items-center justify-center"
        >
          <div className="flex max-w-xs flex-col items-center gap-3 px-6 text-center">
            <div className="animate-halo h-36 w-36 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#e2e7ec_45%,#b7c1ca_100%)] shadow-[0_40px_80px_-40px_rgba(15,23,42,0.45),inset_-10px_-14px_30px_rgba(100,116,139,0.35)]" />
            <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-slate-400">
              3D preview unavailable
            </p>
            <p className="text-[12px] leading-relaxed text-slate-500">
              This browser could not start WebGL. Enable hardware acceleration
              or open in a current browser to see the interactive 360° brain.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

type BrainStageProps = {
  selected: SystemId;
  onSelectSystem: (id: SystemId) => void;
  onAsk: (question: ExampleQuestion) => void;
  control: RefObject<BrainControl | null>;
  isDesktop: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  notice: string | null;
  onDismissNotice: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  inputRef: RefObject<HTMLInputElement | null>;
};

export function BrainStage({
  selected,
  onSelectSystem,
  onAsk,
  control,
  isDesktop,
  query,
  onQueryChange,
  notice,
  onDismissNotice,
  onSubmit,
  inputRef,
}: BrainStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isInteractiveTarget = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(
      target.closest("button, a, input, textarea, select, [data-interactive]"),
    );

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isInteractiveTarget(e.target)) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    const c = control.current;
    if (c) {
      c.dragging = true;
      c.dx = 0;
      c.dy = 0;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture is optional */
    }
    setDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    const c = control.current;
    if (!el || !c) return;
    const rect = el.getBoundingClientRect();
    c.px = Math.max(
      -1,
      Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1),
    );
    c.py = Math.max(
      -1,
      Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1),
    );
    const d = drag.current;
    if (d && d.id === e.pointerId) {
      c.dx += e.clientX - d.x;
      c.dy += e.clientY - d.y;
      d.x = e.clientX;
      d.y = e.clientY;
    }
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current && drag.current.id === e.pointerId) drag.current = null;
    const c = control.current;
    if (c) c.dragging = false;
    setDragging(false);
  };

  const handlePointerLeave = () => {
    if (drag.current) return;
    const c = control.current;
    if (c) {
      c.px = 0;
      c.py = 0;
    }
  };

  const showOrbit = isDesktop && size.w > 0 && size.h > 0;

  return (
    <section
      ref={containerRef}
      aria-label="CORTEX AI central intelligence environment"
      data-testid="brain-stage"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative h-full w-full touch-none select-none overflow-hidden",
        dragging ? "cursor-grabbing" : "cursor-grab",
      )}
      style={{ WebkitTapHighlightColor: "transparent" }}
    >
      {/* studio environment */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(125%_95%_at_50%_36%,#ffffff_0%,#f5f7f9_48%,#e6ebee_100%)]" />
        <div
          data-testid="brain-halo"
          className="animate-halo absolute left-1/2 top-[46%] h-[72%] w-[46%] min-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.22),rgba(16,185,129,0.07)_48%,transparent_74%)]"
        />
        <div className="absolute left-[62%] top-[60%] h-[36%] w-[28%] rounded-full bg-[radial-gradient(closest-side,rgba(198,162,106,0.2),transparent_72%)]" />
        <div className="absolute left-[10%] top-[12%] h-[34%] w-[26%] rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.95),transparent_76%)]" />
        <div className="absolute left-0 right-0 top-[46%] h-px bg-gradient-to-r from-transparent via-slate-900/10 to-transparent" />
        <div className="absolute left-0 right-0 top-[54%] h-px bg-gradient-to-r from-transparent via-slate-900/[0.05] to-transparent" />
        <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(to_right,rgba(15,23,42,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.05)_1px,transparent_1px)] [background-size:76px_76px] [mask-image:radial-gradient(72%_68%_at_50%_48%,black_12%,transparent_76%)]" />
        {/* instrument rulers */}
        <div className="absolute inset-y-12 left-2.5 hidden w-2 opacity-70 [background-image:repeating-linear-gradient(to_bottom,rgba(15,23,42,0.2)_0_1px,transparent_1px_10px)] [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)] xl:block" />
        <div className="absolute inset-y-12 right-2.5 hidden w-2 opacity-70 [background-image:repeating-linear-gradient(to_bottom,rgba(15,23,42,0.2)_0_1px,transparent_1px_10px)] [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)] xl:block" />
      </div>

      {/* 3D brain */}
      <WebGLBoundary>
        <BrainCanvas control={control} />
      </WebGLBoundary>

      {/* orbit overlay */}
      {showOrbit && (
        <OrbitEnvironment
          size={size}
          selected={selected}
          onSelectSystem={onSelectSystem}
          onAsk={onAsk}
          control={control}
        />
      )}

      {/* stage chrome */}
      {isDesktop && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-6 top-5 z-20 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400"
        >
          <span className="h-1.5 w-1.5 rotate-45 bg-champagne-500" />
          Central intelligence environment
        </div>
      )}
      {isDesktop && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 top-5 z-20 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400"
        >
          <Move size={11} />
          Drag to rotate · auto-orbit
        </div>
      )}
      {isDesktop && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[118px] left-6 z-20 flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.24em] text-slate-400"
        >
          <span className="animate-pulse-dot h-1 w-1 rounded-full bg-emerald-500" />
          360° live render · visual prototype
        </div>
      )}
      {!isDesktop && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.22em] text-slate-500 shadow-sm backdrop-blur"
        >
          <Move size={11} />
          Drag to rotate · auto-orbit
        </div>
      )}

      {/* desktop concierge input */}
      {isDesktop && (
        <div
          data-interactive="true"
          className="absolute bottom-4 left-1/2 z-30 w-[min(760px,calc(100%-88px))] -translate-x-1/2"
        >
          <ConciergeBar
            inputId="concierge-input-desktop"
            inputRef={inputRef}
            value={query}
            onChange={onQueryChange}
            onSubmit={onSubmit}
            notice={notice}
            onDismissNotice={onDismissNotice}
          />
        </div>
      )}
    </section>
  );
}
