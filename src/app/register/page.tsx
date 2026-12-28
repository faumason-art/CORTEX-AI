import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Create account — CORTEX AI" };

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f4f6f8]" />}>
      <RegisterForm />
    </Suspense>
  );
}
