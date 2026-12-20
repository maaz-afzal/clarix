import { NextRequest, NextResponse } from "next/server";
import { streamText } from "ai";
import { auth } from "@/lib/auth";
import { geminiFlash } from "@/lib/ai";
import { buildCopilotSystemPrompt } from "@/lib/ai-prompts";
import { getWorkspaceAIContext } from "@/lib/ai-context";
import { getWorkspaceMembership } from "@/lib/dal/workspace";
import { checkRateLimit } from "@/lib/rate-limit";
import { copilotChatRequestSchema } from "@/lib/validations/ai";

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
    maxOutputTokens: 500,
    temperature: 0.3,
    abortSignal: request.signal,
    onError: ({ error }) => {
      console.error("Copilot stream error:", error);
    },
  });

  return result.toTextStreamResponse();
}
