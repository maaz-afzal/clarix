"use client";

import { useState, useTransition } from "react";
import toast from "react-hot-toast";
import { Check, CircleAlert } from "lucide-react";
import { updateTask, createTask } from "@/actions/task";
import type { ProposeActionInput } from "@/lib/validations/ai";
import type { ActionProposalDisplay } from "@/lib/copilot-actions";
import type { CopilotStreamAction } from "@/hooks/use-copilot-stream";

type CardStatus = "pending" | "confirmed" | "error" | "dismissed";

interface CopilotActionCardProps {
  workspaceSlug: string;
  proposal: CopilotStreamAction;
}

function describeProposal(
  args: ProposeActionInput,
  display: ActionProposalDisplay,
): string {
  switch (args.type) {
    case "task_status":
      return `Mark "${display.taskTitle ?? "this task"}" as ${display.statusLabel ?? args.status}?`;
    case "task_assign":
      return `Assign "${display.taskTitle ?? "this task"}" to ${display.assigneeName ?? "the selected member"}?`;
    case "task_create":
      return `Create task "${args.title}" in ${display.projectName ?? "the selected project"}?`;
  }
}

function confirmLabel(args: ProposeActionInput): string {
  switch (args.type) {
    case "task_status":
      return "Task updated";
    case "task_assign":
      return "Task assigned";
    case "task_create":
      return "Task created";
  }
}

export default function CopilotActionCard({
  workspaceSlug,
  proposal,
}: CopilotActionCardProps) {
  const [status, setStatus] = useState<CardStatus>("pending");
  const [isPending, startTransition] = useTransition();

  const { args, display } = proposal;

  if (status === "dismissed") return null;

  if (status === "confirmed") {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        <Check
          className="h-3.5 w-3.5 shrink-0 text-green-600"
          aria-hidden="true"
        />
        {confirmLabel(args)}
      </div>
    );
  }

  function handleConfirm() {
    startTransition(async () => {
      let result: { success: boolean; error?: string };

      if (args.type === "task_status") {
        result = await updateTask(workspaceSlug, args.taskId, {
          status: args.status,
        });
      } else if (args.type === "task_assign") {
        result = await updateTask(workspaceSlug, args.taskId, {
          assigneeId: args.assigneeId,
        });
      } else {
        result = await createTask(workspaceSlug, args.projectId, {
          title: args.title,
          description: args.description,
          priority: args.priority,
        });
      }

      if (!result.success) {
        setStatus("error");
        toast.error(result.error ?? "Action failed");
        return;
      }

      setStatus("confirmed");
      toast.success(confirmLabel(args));
    });
  }

  return (
    <div className="space-y-2 rounded-lg border bg-card px-3 py-2.5">
      <p className="text-xs">{describeProposal(args, display)}</p>

      {status === "error" && (
        <p className="flex items-center gap-1.5 text-xs text-destructive">
          <CircleAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
          Couldn&apos;t complete the action. Try again or dismiss.
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isPending}
          className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {isPending ? "Working..." : "Confirm"}
        </button>
        <button
          type="button"
          onClick={() => setStatus("dismissed")}
          disabled={isPending}
          className="rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent disabled:opacity-50"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
