export function CortexMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cm-silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#cfd6dd" />
          <stop offset="1" stopColor="#8d99a5" />
        </linearGradient>
        <linearGradient id="cm-emerald" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="cm-plate" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f1f4f6" />
        </linearGradient>
      </defs>
      <circle
        cx="22"
        cy="22"
        r="20.4"
        fill="url(#cm-plate)"
        stroke="url(#cm-silver)"
        strokeWidth="1.3"
      />
      <circle
        cx="22"
        cy="22"
        r="16.6"
        fill="none"
        stroke="#e3e8ec"
        strokeWidth="1"
      />
      {/* C arc: an open neural ring */}
      <path
        d="M28.6 15.1 A9.4 9.4 0 1 0 28.6 28.9"
        fill="none"
        stroke="url(#cm-emerald)"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      {/* cortical folds */}
      <path
        d="M21.8 16.4 C25.2 18 25.6 21.2 23.2 22.6 C21.2 23.8 21.4 26.3 24.4 27.4"
        fill="none"
        stroke="#aab5c0"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M18.8 18.3 C16.4 19.6 16 22.4 17.8 23.8"
        fill="none"
        stroke="#c4ccd4"
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      {/* orbit trace */}
      <ellipse
        cx="22"
        cy="22"
        rx="15.4"
        ry="5.4"
        transform="rotate(-27 22 22)"
        fill="none"
        stroke="#9fabb6"
        strokeWidth="0.9"
        strokeDasharray="1.5 2.6"
        opacity="0.75"
      />
      {/* champagne + emerald details */}
      <circle cx="35.1" cy="17.1" r="1.9" fill="#d4b57f" />
      <circle cx="29.4" cy="22" r="1.55" fill="#10b981" />
    </svg>
  );
}
