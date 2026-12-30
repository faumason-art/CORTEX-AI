import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EnterpriseWorkspace } from "@/components/enterprise/EnterpriseWorkspace";

const VALID = ["property", "construction", "finance_insurance", "manufacturing", "logistics", "energy", "enterprise"] as const;

export async function generateMetadata({ params }: { params: Promise<{ division: string }> }): Promise<Metadata> {
  const { division } = await params;
  return { title: `${division.replace(/_/g, " ")} intelligence — CORTEX AI` };
}

export default async function EnterpriseDivisionPage({ params }: { params: Promise<{ division: string }> }) {
  const { division } = await params;
  if (!VALID.includes(division as (typeof VALID)[number])) notFound();
  return <EnterpriseWorkspace division={division} />;
}
