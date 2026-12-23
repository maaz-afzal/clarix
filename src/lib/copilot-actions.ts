import type { ProposeActionInput } from "@/lib/validations/ai";
import type { WorkspaceAIContext } from "@/lib/ai-context";

export interface ActionProposalDisplay {
  taskTitle?: string;
  projectName?: string;
  assigneeName?: string;
  statusLabel?: string;
}

export const STATUS_LABELS: Record<string, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  "in-review": "In Review",
  done: "Done",
};

export function resolveActionDisplay(
  args: ProposeActionInput,
  context: WorkspaceAIContext,
): ActionProposalDisplay {
  if (args.type === "task_create") {
    const project = context.projects.find((p) => p._id === args.projectId);
    return { projectName: project?.name };
  }

  const task = context.tasks.find((t) => t._id === args.taskId);

  const display: ActionProposalDisplay = {
    taskTitle: task?.title,
    projectName: task?.projectName,
  };

  if (args.type === "task_status") {
    display.statusLabel = STATUS_LABELS[args.status] ?? args.status;
  }

  if (args.type === "task_assign") {
    const member = context.members.find((m) => m._id === args.assigneeId);
    display.assigneeName = member?.name;
  }

  return display;
}
