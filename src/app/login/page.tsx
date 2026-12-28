import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign in — CORTEX AI" };

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f4f6f8]" />}>
      <LoginForm />
    </Suspense>
  );
}
