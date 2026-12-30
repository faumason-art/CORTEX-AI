import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EnterpriseWorkspace } from "@/components/enterprise/EnterpriseWorkspace";
import type { DivisionId } from "@/lib/enterprise/types";

const VALID: DivisionId[] = ["property", "construction", "finance_insurance", "manufacturing", "logistics", "energy", "enterprise"];

export async function generateMetadata({ params }: { params: Promise<{ division: string }> }): Promise<Metadata> {
  const { division } = await params;
  return { title: `${division.replace(/_/g, " ")} intelligence — CORTEX AI` };
}

export default async function EnterpriseDivisionPage({ params }: { params: Promise<{ division: string }> }) {
  const { division } = await params;
  const matched = VALID.find((item) => item === division);
  if (!matched) notFound();
  return <EnterpriseWorkspace division={matched} />;
}
