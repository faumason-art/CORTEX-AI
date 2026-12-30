import type { Metadata } from "next";
import { EnterpriseWorkspace } from "@/components/enterprise/EnterpriseWorkspace";

export const metadata: Metadata = {
  title: "Enterprise Command — CORTEX AI",
};

export default function EnterprisePage() {
  return <EnterpriseWorkspace division="command" />;
}
