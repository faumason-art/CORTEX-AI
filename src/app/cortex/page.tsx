import type { Metadata } from "next";
import { EnvironmentLobby } from "@/rooms/EnvironmentLobby";

export const metadata: Metadata = {
  title: "CORTEX Environment",
};

export default function CortexEnvironmentPage() {
  return <EnvironmentLobby />;
}
