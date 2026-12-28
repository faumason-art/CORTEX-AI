import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { CortexSessionProvider } from "@/state/CortexSession";

export const metadata: Metadata = {
  title: "CORTEX AI — Property Intelligence Operating System",
  description:
    "CORTEX AI: a premium property intelligence environment centred on an interactive 360° artificial intelligence brain. Stage 01 visual interface prototype.",
  applicationName: "CORTEX AI",
};

export const viewport: Viewport = {
  themeColor: "#f5f6f7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="font-sans">
        <CortexSessionProvider>{children}</CortexSessionProvider>
      </body>
    </html>
  );
}
