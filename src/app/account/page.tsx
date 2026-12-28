import type { Metadata } from "next";
import { AccountView } from "@/components/auth/AccountView";

export const metadata: Metadata = { title: "Your account — CORTEX AI" };

export default function AccountPage() {
  return <AccountView />;
}
