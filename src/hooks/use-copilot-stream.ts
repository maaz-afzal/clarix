"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProposeActionInput } from "@/lib/validations/ai";
import type { ActionProposalDisplay } from "@/lib/copilot-actions";

export interface CopilotStreamAction {
  id: string;
  args: ProposeActionInput;
  display: ActionProposalDisplay;
}

type StreamResult =
  | { ok: true; text: string; actions: CopilotStreamAction[] }
  | {
      ok: false;
      text: string;
      actions: CopilotStreamAction[];
      error?: string;
      aborted?: boolean;
    };

interface StartOptions {
  url: string;
  body: unknown;
  onText: (fullText: string) => void;
  onAction: (action: CopilotStreamAction) => void;
}

interface StreamEvent {
  t: string;
  d?: string;
  id?: string;
  args?: ProposeActionInput;
  display?: ActionProposalDisplay;
  error?: string;
}

export function useCopilotStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  const start = useCallback(
    async ({
      url,
      body,
      onText,
      onAction,
    }: StartOptions): Promise<StreamResult> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setIsStreaming(true);

      let text = "";
      const actions: CopilotStreamAction[] = [];
      let errorText: string | null = null;

      const handleEvent = (event: StreamEvent): "error" | "continue" => {
        if (event.t === "text" && event.d) {
          text += event.d;
          onText(text);
        } else if (event.t === "action" && event.id && event.args) {
          const action: CopilotStreamAction = {
            id: event.id,
            args: event.args,
            display: event.display ?? {},
          };
          actions.push(action);
          onAction(action);
        } else if (event.t === "error") {
          errorText = event.error ?? "Something went wrong.";
          return "error";
        }
        return "continue";
      };

      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => null);
          return {
            ok: false,
            text,
            actions,
            error: data?.error ?? "Request failed. Please try again.",
          };
        }

        if (!response.body) {
          return { ok: false, text, actions, error: "No response received." };
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.trim()) continue;

            let event: StreamEvent;
            try {
              event = JSON.parse(line) as StreamEvent;
            } catch {
              continue;
            }

            if (handleEvent(event) === "error") break;
          }

          if (errorText) break;
        }

        if (buffer.trim() && !errorText) {
          try {
            handleEvent(JSON.parse(buffer) as StreamEvent);
          } catch {}
        }

        if (errorText) {
          return { ok: false, text, actions, error: errorText };
        }

        if (!text.trim() && actions.length === 0) {
          return {
            ok: false,
            text,
            actions,
            error: "The AI returned an empty response. Please try again.",
          };
        }

        return { ok: true, text, actions };
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return { ok: false, text, actions, aborted: true };
        }
        return {
          ok: false,
          text,
          actions,
          error: "Connection lost. Please try again.",
        };
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [],
  );

  return { start, stop, isStreaming };
}
