import { NextRequest, NextResponse } from "next/server";
import { streamText, tool } from "ai";
import { auth } from "@/lib/auth";
import { geminiFlash } from "@/lib/ai";
import { buildCopilotSystemPrompt } from "@/lib/ai-prompts";
import { getWorkspaceAIContext } from "@/lib/ai-context";
import { resolveActionDisplay } from "@/lib/copilot-actions";
import {
  copilotChatRequestSchema,
  proposeActionSchema,
  type ProposeActionInput,
} from "@/lib/validations/ai";
import { getWorkspaceMembership } from "@/lib/dal/workspace";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 30;
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Please log in to continue" },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = copilotChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  const { workspaceSlug, messages } = parsed.data;

  const membership = await getWorkspaceMembership(
    workspaceSlug,
    session.user.id,
  );
  if (!membership) {
    return NextResponse.json(
      { error: "You do not have access to this workspace" },
      { status: 403 },
    );
  }

  const limit = checkRateLimit(
    `copilot:${session.user.id}`,
    20,
    60 * 60 * 1000,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many AI requests. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil((limit.resetAt - Date.now()) / 1000)),
        },
      },
    );
  }

  const context = await getWorkspaceAIContext(membership.workspaceId);

  const result = streamText({
    model: geminiFlash,
    system: buildCopilotSystemPrompt(context),
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    tools: {
      proposeAction: tool({
        description:
          "Propose a task change for the user to confirm in the chat. The copilot cannot make changes directly — this surfaces a confirmation card. Use exact task, project, and member IDs from the workspace data. Deletion is not available.",
        inputSchema: proposeActionSchema,
      }),
    },
    maxOutputTokens: 700,
    temperature: 0.3,
    abortSignal: request.signal,
    onError: ({ error }) => {
      console.error("Copilot stream error:", error);
    },
  });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: Record<string, unknown>) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));

      try {
        for await (const part of result.fullStream) {
          if (part.type === "text-delta") {
            send({ t: "text", d: part.text });
          } else if (
            part.type === "tool-call" &&
            part.toolName === "proposeAction"
          ) {
            const args = part.input as ProposeActionInput;
            send({
              t: "action",
              id: part.toolCallId,
              args,
              display: resolveActionDisplay(args, context),
            });
          } else if (part.type === "error") {
            console.error("Copilot stream part error:", part.error);
            send({
              t: "error",
              error: "The AI response failed. Please try again.",
            });
            break;
          }
        }
        send({ t: "done" });
      } catch (error) {
        console.error("Copilot serialization error:", error);
        send({
          t: "error",
          error: "The AI response failed. Please try again.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "private, no-store",
    },
  });
}
