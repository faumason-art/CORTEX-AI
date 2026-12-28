import type { Metadata } from "next";
import { WelcomeExperience } from "@/components/welcome/WelcomeExperience";

export const metadata: Metadata = {
  title: "Welcome to CORTEX AI",
};

export default function WelcomePage() {
  return <WelcomeExperience />;
}
