import type { Metadata } from "next";
import { AccountantWorkspace } from "@/components/accountant/AccountantWorkspace";

export const metadata: Metadata = {
  title: "Master Accountant — CORTEX AI",
  description:
    "CORTEX AI Master Accountant: accounting intelligence, financial statements, New Zealand tax, property feasibility and document analysis.",
};

export default function MasterAccountantPage() {
  return <AccountantWorkspace />;
}
