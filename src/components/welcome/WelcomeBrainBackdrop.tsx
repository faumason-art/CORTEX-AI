const LEFT_HEMISPHERE =
  "M464 122 C420 100 356 94 304 108 C244 124 198 164 182 222 C166 280 174 338 200 386 C228 434 286 462 347 470 C400 477 444 450 466 414 C477 398 478 379 476 358 C470 330 472 300 474 270 C478 235 478 195 474 165 C472 148 469 134 464 122 Z";

const RIGHT_HEMISPHERE =
  "M478 122 C522 98 588 94 642 110 C704 128 750 170 764 228 C778 286 768 342 744 388 C714 436 656 462 594 470 C541 476 502 450 484 414 C475 398 475 379 478 358 C482 330 480 300 478 270 C474 235 474 195 478 165 C480 148 483 134 478 122 Z";

const CEREBELLUM =
  "M342 466 C330 500 350 534 390 546 C426 557 466 556 492 544 C514 562 554 560 582 538 C616 520 630 490 612 466 C570 488 520 490 486 478 C446 492 390 490 342 466 Z";

const BRAINSTEM =
  "M456 496 C452 528 446 564 454 594 C462 607 484 607 494 592 C500 562 496 528 490 498 Z";

const LEFT_FOLDS = [
  "M310 130 C338 148 330 176 300 192 C278 204 274 232 296 246",
  "M366 122 C368 154 344 170 356 198 C366 220 400 222 414 246 C424 264 416 288 392 300",
  "M254 156 C230 182 244 214 224 242 C208 264 222 292 250 300 C274 308 286 330 272 350",
  "M318 168 C338 188 356 190 376 206 C396 222 430 218 448 236",
  "M244 228 C268 244 282 274 270 300 C254 330 272 356 296 366",
  "M316 256 C338 268 344 294 370 300 C394 306 406 330 398 350",
  "M212 326 C236 336 246 364 274 374 C296 382 312 402 314 426",
  "M358 322 C382 340 408 340 426 360 C438 374 436 396 418 408",
  "M280 388 C304 398 320 420 350 424 C372 428 388 442 394 452",
  "M344 360 C354 380 374 386 384 400",
];

const RIGHT_FOLDS = [
  "M622 126 C594 146 602 174 632 190 C654 202 658 230 636 244",
  "M566 122 C564 154 588 170 576 198 C566 220 532 222 518 246 C508 264 516 288 540 300",
  "M676 154 C700 180 688 214 706 242 C724 264 710 292 682 300 C658 308 646 330 660 350",
  "M612 166 C592 186 574 190 554 206 C534 222 500 218 482 236",
  "M686 228 C662 244 648 274 660 300 C676 330 658 356 634 366",
  "M612 256 C590 268 584 294 558 300 C534 306 522 330 530 350",
  "M720 326 C696 336 686 364 658 374 C636 382 620 402 618 426",
  "M574 322 C550 340 524 340 506 360 C494 374 496 396 514 408",
  "M652 388 C628 398 612 420 582 424 C560 428 544 442 538 452",
  "M588 360 C578 380 558 386 548 400",
];

const NEURAL_LINES = [
  "M28 214 C84 200 130 210 180 242",
  "M54 346 C100 334 146 354 192 366",
  "M92 486 C134 462 170 448 232 446",
  "M96 214 C132 258 146 300 178 324",
  "M932 188 C882 182 840 198 788 232",
  "M916 332 C864 320 824 338 770 356",
  "M874 492 C828 468 786 450 726 446",
  "M864 206 C828 258 804 290 770 316",
];

const NEURAL_NODES = [
  [28, 214],
  [54, 346],
  [92, 486],
  [140, 254],
  [150, 370],
  [932, 188],
  [916, 332],
  [874, 492],
  [820, 224],
  [826, 368],
] as const;

/**
 * Understated white / light-blue brain atmosphere for the /welcome screen.
 * Purely decorative, behind the welcome content and fully static when the
 * visitor prefers reduced motion.
 */
export function WelcomeBrainBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="welcome-brain-backdrop"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_84%_66%_at_50%_44%,rgba(255,255,255,0.96)_0%,rgba(244,249,255,0.8)_42%,rgba(225,239,255,0.42)_76%,rgba(219,234,254,0)_100%)]" />
      <div className="absolute left-1/2 top-[57%] h-[min(98vmin,780px)] w-[min(124vmin,980px)] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(147,197,253,0.36),rgba(191,219,254,0.18)_54%,transparent_78%)] blur-3xl" />

      <div className="welcome-brain-atmosphere absolute left-1/2 top-[58%] h-[min(96vmin,760px)] w-[min(132vmin,1080px)] -translate-x-1/2 -translate-y-1/2 opacity-45 sm:opacity-55 lg:opacity-60">
        <div className="welcome-brain-float h-full w-full">
          <svg
            viewBox="0 0 960 680"
            fill="none"
            className="h-full w-full"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <radialGradient id="wb-halo" cx="50%" cy="46%" r="50%">
                <stop offset="0" stopColor="#ffffff" stopOpacity="0.92" />
                <stop offset="0.55" stopColor="#dbeafe" stopOpacity="0.5" />
                <stop offset="1" stopColor="#bfdbfe" stopOpacity="0" />
              </radialGradient>
              <linearGradient
                id="wb-tissue"
                x1="200"
                y1="110"
                x2="730"
                y2="490"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#ffffff" />
                <stop offset="0.48" stopColor="#eff6ff" />
                <stop offset="1" stopColor="#c7dcf6" />
              </linearGradient>
              <linearGradient
                id="wb-tissue-deep"
                x1="350"
                y1="450"
                x2="620"
                y2="600"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#e0efff" />
                <stop offset="1" stopColor="#a9c8ea" />
              </linearGradient>
              <linearGradient
                id="wb-fold"
                x1="190"
                y1="120"
                x2="760"
                y2="470"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#a8c9ec" />
                <stop offset="0.5" stopColor="#dbeafe" />
                <stop offset="1" stopColor="#93bbdf" />
              </linearGradient>
              <filter
                id="wb-glow"
                x="-40%"
                y="-40%"
                width="180%"
                height="180%"
              >
                <feGaussianBlur stdDeviation="30" />
              </filter>
              <filter
                id="wb-fold-soft"
                x="-15%"
                y="-15%"
                width="130%"
                height="130%"
              >
                <feGaussianBlur stdDeviation="1.4" />
              </filter>
              <clipPath id="wb-left-clip">
                <path d={LEFT_HEMISPHERE} />
              </clipPath>
              <clipPath id="wb-right-clip">
                <path d={RIGHT_HEMISPHERE} />
              </clipPath>
            </defs>

            <ellipse cx="480" cy="334" rx="392" ry="292" fill="url(#wb-halo)" />

            {/* Restrained orbital traces and neural links around the brain. */}
            <ellipse
              cx="480"
              cy="340"
              rx="392"
              ry="140"
              transform="rotate(-16 480 340)"
              stroke="#93c5fd"
              strokeOpacity="0.36"
              strokeWidth="1.3"
              strokeDasharray="2 11"
              className="welcome-neural-trace"
            />
            <ellipse
              cx="480"
              cy="340"
              rx="365"
              ry="176"
              transform="rotate(21 480 340)"
              stroke="#bfdbfe"
              strokeOpacity="0.3"
              strokeWidth="1.1"
              strokeDasharray="1 14"
              className="welcome-neural-trace"
            />

            <g
              stroke="#8fbdf2"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeDasharray="2 12"
              strokeOpacity="0.5"
            >
              {NEURAL_LINES.map((line) => (
                <path
                  key={line}
                  d={line}
                  className="welcome-neural-trace"
                />
              ))}
            </g>

            <g stroke="#93c5fd" strokeWidth="1.2" strokeOpacity="0.55">
              {NEURAL_NODES.map(([cx, cy]) => (
                <g key={`${cx}-${cy}`}>
                  <circle cx={cx} cy={cy} r="6.5" strokeOpacity="0.22" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r="2.6"
                    fill="#ffffff"
                    stroke="#7fb2eb"
                    strokeWidth="1.4"
                  />
                </g>
              ))}
            </g>

            {/* Soft blue glow halo follows the complete brain silhouette. */}
            <g filter="url(#wb-glow)" opacity="0.72">
              <path d={LEFT_HEMISPHERE} fill="#bfdbfe" />
              <path d={RIGHT_HEMISPHERE} fill="#bfdbfe" />
              <path d={CEREBELLUM} fill="#93c5fd" opacity="0.7" />
            </g>

            {/* Brainstem and cerebellum sit beneath the cerebral hemispheres. */}
            <path
              d={BRAINSTEM}
              fill="url(#wb-tissue-deep)"
              stroke="#bfdbfe"
              strokeWidth="3"
            />
            <path
              d={CEREBELLUM}
              fill="url(#wb-tissue-deep)"
              stroke="#b2d0ef"
              strokeWidth="3.5"
            />
            <g
              stroke="#8ab7e5"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeOpacity="0.55"
            >
              <path d="M374 490 C396 506 420 512 450 504" />
              <path d="M390 516 C416 528 440 528 464 520" />
              <path d="M502 498 C526 510 552 508 574 494" />
              <path d="M514 522 C538 532 558 526 574 514" />
              <path d="M472 486 C478 510 476 542 474 568" />
              <path d="M470 574 C466 588 474 598 480 598" />
            </g>

            {/* Two complete cerebral hemispheres with a clear central fissure. */}
            <path
              d={LEFT_HEMISPHERE}
              fill="url(#wb-tissue)"
              stroke="#a9c9ea"
              strokeWidth="4"
            />
            <path
              d={RIGHT_HEMISPHERE}
              fill="url(#wb-tissue)"
              stroke="#a9c9ea"
              strokeWidth="4"
            />

            <g
              clipPath="url(#wb-left-clip)"
              stroke="url(#wb-fold)"
              strokeWidth="9"
              strokeLinecap="round"
              opacity="0.7"
              filter="url(#wb-fold-soft)"
            >
              {LEFT_FOLDS.map((fold) => (
                <path key={fold} d={fold} />
              ))}
            </g>
            <g
              clipPath="url(#wb-right-clip)"
              stroke="url(#wb-fold)"
              strokeWidth="9"
              strokeLinecap="round"
              opacity="0.7"
              filter="url(#wb-fold-soft)"
            >
              {RIGHT_FOLDS.map((fold) => (
                <path key={fold} d={fold} />
              ))}
            </g>

            {/* Fine highlights give the cortex depth without hard lines. */}
            <g
              clipPath="url(#wb-left-clip)"
              stroke="#ffffff"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeOpacity="0.8"
            >
              <path d="M273 157 C253 181 259 208 240 236" />
              <path d="M274 235 C286 254 291 274 282 295" />
              <path d="M407 238 C420 255 416 276 400 289" />
              <path d="M290 374 C306 383 316 398 336 406" />
            </g>
            <g
              clipPath="url(#wb-right-clip)"
              stroke="#ffffff"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeOpacity="0.8"
            >
              <path d="M663 158 C683 182 677 209 696 235" />
              <path d="M662 236 C650 255 646 275 655 295" />
              <path d="M542 238 C528 255 532 276 549 289" />
              <path d="M648 374 C632 383 622 398 602 406" />
            </g>

            {/* Soft longitudinal fissure accent. */}
            <path
              d="M476 136 C474 224 478 344 476 424"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeOpacity="0.72"
            />
          </svg>
        </div>
      </div>

      {/* White veil protects heading, copy and input contrast over the visual. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_46%_at_50%_45%,rgba(255,255,255,0.84)_0%,rgba(255,255,255,0.56)_48%,rgba(255,255,255,0.14)_76%,rgba(255,255,255,0)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-white/55 to-transparent" />
    </div>
  );
}
