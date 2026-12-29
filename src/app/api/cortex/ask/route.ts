import { NextResponse } from "next/server";
import { resolveCortexIdentity } from "@/lib/cortex/server/identity";
import {
  badRequest,
  errorResponse,
  optionalString,
  readJsonBody,
  requiredString,
  unauthorized,
} from "@/lib/cortex/server/http";
import { getCortexRuntime } from "@/lib/cortex/server/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const identity = await resolveCortexIdentity();
    if (!identity) throw unauthorized();

    const body = await readJsonBody(request);
    const message = requiredString(body.message, "message", 8000);
    const conversationId = optionalString(body.conversationId, "conversationId", 96);
    const mode = optionalString(body.mode, "mode", 24);
    const agentId = optionalString(body.agentId, "agentId", 64);
    const surfaceRaw = optionalString(body.surface, "surface", 12);

    if (surfaceRaw !== undefined && surfaceRaw !== "cortex" && surfaceRaw !== "concierge") {
      throw badRequest("INVALID_FIELD", "surface must be cortex or concierge.");
    }
    if (body.enableVerification !== undefined && typeof body.enableVerification !== "boolean") {
      throw badRequest("INVALID_FIELD", "enableVerification must be a boolean.");
    }

    const cortex = await getCortexRuntime(identity);
    const wantsStream = body.stream === true;
    const response = await cortex.ask({
      message,
      ...(conversationId ? { conversationId } : {}),
      ...(mode ? { mode: mode as Parameters<typeof cortex.ask>[0]["mode"] } : {}),
      ...(agentId ? { agentId } : {}),
      ...(typeof body.enableVerification === "boolean"
        ? { enableVerification: body.enableVerification }
        : {}),
      surface: (surfaceRaw as "cortex" | "concierge" | undefined) ?? "cortex",
    });

    if (wantsStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          const emit = (event: string, data: unknown) => {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          };
          emit("status", { stage: "complete", message: "Response ready" });
          emit("result", response);
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
