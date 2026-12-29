import type { Metadata } from "next";
import { SettingsConsole } from "@/components/settings/SettingsConsole";

export const metadata: Metadata = { title: "Intelligence settings — CORTEX AI" };

export default function SettingsPage() {
  return <SettingsConsole />;
}
