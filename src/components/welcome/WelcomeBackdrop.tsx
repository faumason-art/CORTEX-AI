export function WelcomeBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[radial-gradient(125%_95%_at_50%_38%,#ffffff_0%,#f6f8fa_46%,#e7ecef_100%)]" />
      <div className="absolute inset-0 opacity-55 [background-image:linear-gradient(to_right,rgba(148,163,184,0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.16)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_64%_60%_at_50%_46%,black_18%,transparent_74%)]" />
      <div className="animate-halo absolute left-1/2 top-1/2 h-[64vmin] w-[64vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.16),rgba(16,185,129,0.055)_52%,transparent_76%)] blur-[2px]" />
      <div className="absolute left-[62%] top-[23%] h-[38vmin] w-[38vmin] rounded-full bg-[radial-gradient(closest-side,rgba(212,181,127,0.2),transparent_72%)]" />
      <div className="absolute left-[12%] top-[58%] h-[44vmin] w-[44vmin] rounded-full bg-[radial-gradient(closest-side,rgba(148,163,184,0.16),transparent_74%)]" />

      <div className="absolute left-1/2 top-1/2 h-[76vmin] w-[76vmin] -translate-x-1/2 -translate-y-1/2">
        <div className="animate-slow-spin absolute inset-0 rounded-full border border-dashed border-slate-300/55" />
      </div>

      <div className="absolute left-1/2 top-1/2 h-[60vmin] w-[60vmin] -translate-x-1/2 -translate-y-1/2">
        <div className="animate-slow-spin-reverse absolute inset-0 rounded-full border border-emerald-500/20" />
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          fill="none"
        >
          <ellipse
            cx="50"
            cy="50"
            rx="48"
            ry="17"
            transform="rotate(-22 50 50)"
            stroke="rgba(5,150,105,0.34)"
            strokeWidth="0.35"
            strokeDasharray="0.9 1.8"
          />
          <ellipse
            cx="50"
            cy="50"
            rx="48"
            ry="17"
            transform="rotate(34 50 50)"
            stroke="rgba(148,163,184,0.45)"
            strokeWidth="0.3"
            strokeDasharray="0.7 2.1"
          />
          <circle cx="86" cy="33" r="0.9" fill="#10b981" />
          <circle cx="18" cy="65" r="0.7" fill="#d4b57f" />
          <circle cx="68" cy="78" r="0.6" fill="#94a3b8" />
        </svg>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#eff2f4] to-transparent" />
    </div>
  );
}
