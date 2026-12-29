import "server-only";
import { NextResponse } from "next/server";
import { CortexRuntimeError } from "./errors";

const MAX_BODY_BYTES = 64 * 1024;

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof CortexRuntimeError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? null,
        },
      },
      { status: error.status },
    );
  }

  console.error("[cortex] unexpected error:", error instanceof Error ? error.message : "unknown");
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "CORTEX encountered an unexpected error." } },
    { status: 500 },
  );
}

export function badRequest(code: string, message: string): CortexRuntimeError {
  return new CortexRuntimeError(code, 400, message);
}

export function unauthorized(): CortexRuntimeError {
  return new CortexRuntimeError(
    "AUTHENTICATION_REQUIRED",
    401,
    "Sign in to use the CORTEX intelligence runtime.",
  );
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    throw badRequest("BODY_TOO_LARGE", "Request body is too large.");
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    throw badRequest("INVALID_BODY", "Request body could not be read.");
  }

  if (raw.length > MAX_BODY_BYTES) {
    throw badRequest("BODY_TOO_LARGE", "Request body is too large.");
  }
  if (!raw.trim()) {
    throw badRequest("INVALID_BODY", "A JSON request body is required.");
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw badRequest("INVALID_BODY", "Request body must be a JSON object.");
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof CortexRuntimeError) throw error;
    throw badRequest("INVALID_JSON", "Request body must be valid JSON.");
  }
}

export function optionalString(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw badRequest("INVALID_FIELD", `${field} must be a string.`);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw badRequest("INVALID_FIELD", `${field} must be ${maxLength} characters or fewer.`);
  }
  return trimmed || undefined;
}

export function requiredString(value: unknown, field: string, maxLength: number): string {
  const result = optionalString(value, field, maxLength);
  if (!result) throw badRequest("MISSING_FIELD", `${field} is required.`);
  return result;
}
