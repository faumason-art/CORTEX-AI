import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { CortexSessionProvider } from "@/state/CortexSession";
import { AuthProvider } from "@/state/AuthProvider";

export const metadata: Metadata = {
  title: "CORTEX AI — Property Intelligence Operating System",
  description:
    "CORTEX AI: a property intelligence operating environment centred on an interactive 360° brain, with the Master Accountant specialist workspace.",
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
        <AuthProvider>
          <CortexSessionProvider>{children}</CortexSessionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
