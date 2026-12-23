"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useCopilotStream,
  type CopilotStreamAction,
} from "@/hooks/use-copilot-stream";
import MarkdownContent from "@/components/shared/markdown";
import CopilotActionCard from "./copilot-action-card";

interface Message {
  role: "user" | "assistant";
  content: string;
  proposals?: CopilotStreamAction[];
}

const SUGGESTIONS = [
  "Which tasks are overdue?",
  "What is everyone working on?",
  "Summarize project progress",
  "Which tasks have no assignee?",
];

const MAX_MESSAGES = 10;

export default function CopilotChat({
  workspaceSlug,
}: {
  workspaceSlug: string;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { start, stop, isStreaming } = useCopilotStream();
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  function updateLastAssistant(update: (message: Message) => Message) {
    setMessages((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      next[next.length - 1] = update(next[next.length - 1]);
      return next;
    });
  }

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    setInput("");

    const history = messages.slice(-(MAX_MESSAGES - 1));
    const nextMessages: Message[] = [
      ...history,
      { role: "user", content: trimmed },
    ];

    setMessages([...nextMessages, { role: "assistant", content: "" }]);

    const result = await start({
      url: "/api/ai/copilot",
      body: { workspaceSlug, messages: nextMessages },
      onText: (fullText) =>
        updateLastAssistant((m) => ({ ...m, content: fullText })),
      onAction: (action) =>
        updateLastAssistant((m) => ({
          ...m,
          proposals: [...(m.proposals ?? []), action],
        })),
    });

    if (!result.ok) {
      if (result.aborted) {
        updateLastAssistant((m) =>
          m.content === "" && (m.proposals?.length ?? 0) === 0
            ? { ...m, content: "(stopped)" }
            : m,
        );
      } else {
        setError(result.error ?? "Something went wrong");
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (
            last &&
            last.role === "assistant" &&
            !last.content &&
            (last.proposals?.length ?? 0) === 0
          ) {
            return prev.slice(0, -1);
          }
          return prev;
        });
      }
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  const showSuggestions = messages.length === 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {showSuggestions ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Sparkles
                className="h-6 w-6 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="text-sm font-medium">Ask about your workspace</p>
              <p className="mt-1 text-xs text-muted-foreground">
                The copilot answers from your projects, tasks, and team — it
                never invents data. It can also suggest task changes for you to
                confirm.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => send(suggestion)}
                  className="rounded-full border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-solid hover:text-foreground"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={index}
              className={cn(
                "flex",
                message.role === "user" ? "justify-end" : "justify-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm",
                  message.role === "user"
                    ? "rounded-br-sm bg-primary text-primary-foreground"
                    : "rounded-bl-sm bg-muted",
                )}
              >
                {message.role === "assistant" ? (
                  <div className="space-y-2">
                    {message.content ? (
                      <MarkdownContent content={message.content} />
                    ) : !message.proposals?.length && isStreaming ? (
                      <span className="text-xs text-muted-foreground">
                        Thinking...
                      </span>
                    ) : null}

                    {message.proposals?.map((proposal) => (
                      <CopilotActionCard
                        key={proposal.id}
                        workspaceSlug={workspaceSlug}
                        proposal={proposal}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
              </div>
            </div>
          ))
        )}

        {error && (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask about your workspace..."
            rows={Math.min(4, input.split("\n").length + 1)}
            aria-label="Message the AI copilot"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={stop}
              aria-label="Stop generating"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors hover:bg-accent"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => send(input)}
              disabled={!input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </div>
  );
}
