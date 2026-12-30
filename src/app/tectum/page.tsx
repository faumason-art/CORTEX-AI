import type { Metadata } from "next";
import { TectumWorkspace } from "@/components/tectum/TectumWorkspace";

export const metadata: Metadata = {
  title: "TECTUM — Property intelligence nervous system",
};

export default function TectumPage() {
  return <TectumWorkspace />;
}
