import type { TaskItem } from "@/lib/dal/task";
import type { WorkspaceTaskRow } from "@/lib/dal/export";

const STATUS_LABELS: Record<TaskItem["status"], string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  "in-review": "In Review",
  done: "Done",
};

const PRIORITY_LABELS: Record<TaskItem["priority"], string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const CSV_COLUMNS = [
  "Title",
  "Description",
  "Status",
  "Priority",
  "Assignee",
  "Due Date",
  "Created At",
] as const;

// Excel/Sheets ke liye "=", "+", "-", "@" se shuru hone wali value ko
// formula samjha ja sakta hai (CSV injection). Safe tarike se escape karo.
function escapeCsvField(value: string): string {
  const needsFormulaGuard = /^[=+\-@]/.test(value);
  const safeValue = needsFormulaGuard ? `'${value}` : value;

  const needsQuoting = /[",\n\r]/.test(safeValue);
  if (!needsQuoting) return safeValue;

  return `"${safeValue.replace(/"/g, '""')}"`;
}

function formatDate(value: string | undefined): string {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

export function buildTasksCsv(tasks: TaskItem[]): string {
  const rows = tasks.map((task) => {
    const fields = [
      task.title,
      task.description ?? "",
      STATUS_LABELS[task.status],
      PRIORITY_LABELS[task.priority],
      task.assignee?.name ?? "Unassigned",
      formatDate(task.dueDate),
      formatDate(task.createdAt),
    ];
    return fields.map(escapeCsvField).join(",");
  });

  // Excel mein UTF-8 characters (jaise non-English assignee names) sahi
  // dikhane ke liye BOM zaroori hai.
  const BOM = "\uFEFF";
  return BOM + [CSV_COLUMNS.join(","), ...rows].join("\r\n");
}

const WORKSPACE_CSV_COLUMNS = ["Project", ...CSV_COLUMNS] as const;

// buildTasksCsv jaisa hi hai, bas ek extra "Project" column pehle - poori
// workspace ke tasks ek file mein distinguish karne ke liye.
export function buildWorkspaceTasksCsv(tasks: WorkspaceTaskRow[]): string {
  const rows = tasks.map((task) => {
    const fields = [
      task.projectName,
      task.title,
      task.description ?? "",
      STATUS_LABELS[task.status],
      PRIORITY_LABELS[task.priority],
      task.assignee?.name ?? "Unassigned",
      formatDate(task.dueDate),
      formatDate(task.createdAt),
    ];
    return fields.map(escapeCsvField).join(",");
  });

  const BOM = "\uFEFF";
  return BOM + [WORKSPACE_CSV_COLUMNS.join(","), ...rows].join("\r\n");
}
