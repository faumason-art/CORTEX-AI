import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import {
  badRequest,
  errorResponse,
  readJsonBody,
  requiredString,
  unauthorized,
} from "@/lib/cortex/server/http";
import { FEEDBACK_TYPES, getCortexRuntime } from "@/lib/cortex/server/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();

    const body = await readJsonBody(request);
    const subjectId = requiredString(body.subjectId, "subjectId", 200);
    const type = requiredString(body.type, "type", 32);
    const explanation = requiredString(body.explanation, "explanation", 2000);

    if (!(FEEDBACK_TYPES as string[]).includes(type)) {
      throw badRequest(
        "INVALID_FIELD",
        `type must be one of: ${FEEDBACK_TYPES.join(", ")}.`,
      );
    }

    const cortex = await getCortexRuntime(identity);
    const feedback = await cortex.submitFeedback({
      subjectId,
      type: type as (typeof FEEDBACK_TYPES)[number],
      explanation,
    });
    return NextResponse.json({ feedback }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
