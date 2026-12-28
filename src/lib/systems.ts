import {
  Building2,
  Calculator,
  LineChart,
  Megaphone,
  Scale,
  ShieldAlert,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

export type SystemId =
  | "market"
  | "financial"
  | "legal"
  | "development"
  | "marketing"
  | "investment"
  | "challenge";

export type IntelligenceSystem = {
  id: SystemId;
  numeral: string;
  name: string;
  domain: string;
  description: string;
  signals: string[];
  icon: LucideIcon;
};

export const SYSTEMS: IntelligenceSystem[] = [
  {
    id: "market",
    numeral: "I",
    name: "Market Intelligence",
    domain: "Market",
    icon: LineChart,
    description:
      "Reads supply, demand and pricing across the market so every decision starts from what the market is actually doing — not what it was doing last cycle.",
    signals: [
      "Comparable transactions and price evidence",
      "Buyer demand and time on market",
      "Supply pipeline and competing stock",
      "Rental and capital-market conditions",
    ],
  },
  {
    id: "financial",
    numeral: "II",
    name: "Financial Intelligence",
    domain: "Financial",
    icon: Calculator,
    description:
      "Stress-tests the numbers behind the asset. Returns, debt structure and cash flow are examined across base, upside and downside cases.",
    signals: [
      "Levered and unlevered returns",
      "Debt coverage and refinancing risk",
      "Cash-flow sensitivity analysis",
      "Cost and exit assumptions",
    ],
  },
  {
    id: "legal",
    numeral: "III",
    name: "Legal Intelligence",
    domain: "Legal",
    icon: Scale,
    description:
      "Maps the legal questions that need a specialist's confirmation before capital is committed, so nothing material stays undiscovered.",
    signals: [
      "Title, ownership and encumbrances",
      "Planning and zoning controls",
      "Lease and tenancy obligations",
      "Regulatory and tax exposure",
    ],
  },
  {
    id: "development",
    numeral: "IV",
    name: "Development Intelligence",
    domain: "Development",
    icon: Building2,
    description:
      "Tests what the land or building can actually become — the zoning envelope, site constraints and the feasibility of delivery.",
    signals: [
      "Zoning envelope and permitted use",
      "Site and infrastructure constraints",
      "Development feasibility logic",
      "Approvals and delivery pathway",
    ],
  },
  {
    id: "marketing",
    numeral: "V",
    name: "Marketing Intelligence",
    domain: "Marketing",
    icon: Megaphone,
    description:
      "Shapes how the asset is positioned, described and taken to its market, from buyer and tenant personas to a launch narrative.",
    signals: [
      "Buyer and tenant personas",
      "Positioning and narrative",
      "Channel and campaign mix",
      "Launch readiness checklist",
    ],
  },
  {
    id: "investment",
    numeral: "VI",
    name: "Investment Intelligence",
    domain: "Investment",
    icon: TrendingUp,
    description:
      "Frames conviction. Yield, growth and exit assumptions are weighed against risk to form a clear investment view.",
    signals: [
      "Income yield and growth profile",
      "Exit assumptions and timing",
      "Risk-adjusted return view",
      "Portfolio fit and allocation",
    ],
  },
  {
    id: "challenge",
    numeral: "VII",
    name: "Challenge Intelligence",
    domain: "Challenge",
    icon: ShieldAlert,
    description:
      "Deliberately argues against the thesis, surfacing assumptions that may be wrong before the market proves them so.",
    signals: [
      "Assumption and bias audit",
      "Counter-thesis construction",
      "Blind-spot interrogation",
      "Downside triggers and red flags",
    ],
  },
];

export function getSystem(id: SystemId): IntelligenceSystem {
  return SYSTEMS.find((s) => s.id === id) ?? SYSTEMS[0];
}

export type ExampleQuestion = {
  id: string;
  text: string;
  systemId: SystemId;
  tag: string;
  /** Fixed position in the brain's local 3D frame (x, y, z). */
  anchor: readonly [number, number, number];
};

/** Fixed prompts anchored around the full 360° of the brain — not an AI backend. */
export const QUESTIONS: ExampleQuestion[] = [
  {
    id: "q-opportunities",
    text: "Where are the best property investment opportunities?",
    systemId: "investment",
    tag: "Investment",
    anchor: [1.22, 0.47, 0.85],
  },
  {
    id: "q-viability",
    text: "Is this property financially viable?",
    systemId: "financial",
    tag: "Financial",
    anchor: [0.24, -0.5, 1.51],
  },
  {
    id: "q-market",
    text: "What are the current market conditions?",
    systemId: "market",
    tag: "Market",
    anchor: [-1.24, 0.45, 0.84],
  },
  {
    id: "q-land",
    text: "Can this land be developed?",
    systemId: "development",
    tag: "Development",
    anchor: [-0.42, -0.48, -1.46],
  },
  {
    id: "q-legal",
    text: "What legal risks should I investigate?",
    systemId: "legal",
    tag: "Legal",
    anchor: [1.46, -0.44, -0.5],
  },
  {
    id: "q-assumptions",
    text: "What assumptions might be wrong?",
    systemId: "challenge",
    tag: "Challenge",
    anchor: [-0.78, 0.5, 1.3],
  },
  {
    id: "q-rental",
    text: "What rental income could this property generate?",
    systemId: "financial",
    tag: "Financial",
    anchor: [0.64, 0.52, -1.39],
  },
  {
    id: "q-depreciation",
    text: "How should I treat this property's depreciation?",
    systemId: "financial",
    tag: "Accounting",
    anchor: [-1.45, -0.42, 0.52],
  },
  {
    id: "q-gst",
    text: "Is GST charged on this rental income?",
    systemId: "legal",
    tag: "Tax",
    anchor: [1.38, 0.46, -0.7],
  },
  {
    id: "q-interest",
    text: "How do interest rules affect this rental's cash flow?",
    systemId: "financial",
    tag: "Property tax",
    anchor: [-0.28, 0.5, -1.5],
  },
  {
    id: "q-margin",
    text: "What profit margin should this development target?",
    systemId: "development",
    tag: "Development",
    anchor: [-1.36, 0.48, -0.66],
  },
  {
    id: "q-rate-risk",
    text: "How will rising interest rates affect cash flow?",
    systemId: "financial",
    tag: "Sensitivity",
    anchor: [0.38, -0.52, -1.45],
  },
  {
    id: "q-valuation",
    text: "What assumptions drive the property valuation?",
    systemId: "challenge",
    tag: "Valuation",
    anchor: [1.42, -0.45, 0.62],
  },
  {
    id: "q-structure",
    text: "Should this investment be held in a company or trust?",
    systemId: "legal",
    tag: "Structure",
    anchor: [-1.2, -0.48, 0.92],
  },
];

/** Alias used by the interface layers. */
export const EXAMPLE_QUESTIONS = QUESTIONS;

/** Angles (degrees, clockwise from top) for the seven systems around the orbit. */
export const SYSTEM_CHIP_ANGLES: number[] = SYSTEMS.map(
  (_, i) => (i * 360) / SYSTEMS.length,
);
