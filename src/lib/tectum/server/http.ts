import "server-only";

import { NextResponse } from "next/server";
import { resolveCortexIdentity, type CortexIdentity } from "@/lib/cortex/server/identity";
import { errorResponse, unauthorized } from "@/lib/cortex/server/http";
import { TectumInputError } from "./ingestion";

export async function requireTectumIdentity(): Promise<CortexIdentity> {
  const identity = await resolveCortexIdentity();
  if (!identity) throw unauthorized();
  return identity;
}

export function tectumErrorResponse(error: unknown): NextResponse {
  if (error instanceof TectumInputError) {
    return NextResponse.json(
      { error: { code: "TECTUM_INPUT_ERROR", message: error.message } },
      { status: 400 },
    );
  }
  return errorResponse(error);
}

export function actorName(identity: CortexIdentity): string {
  return identity.authenticated ? "Signed-in CORTEX member" : "Local workspace analyst";
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
