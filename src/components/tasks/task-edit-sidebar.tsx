"use client";

import { useId, useState, useTransition } from "react";
import toast from "react-hot-toast";
import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { updateTask } from "@/actions/task";
import { type UpdateTaskInput } from "@/lib/validations/task";
import type { TaskItem } from "@/lib/dal/task";
import type { MemberWithUser } from "@/lib/dal/members";
import type { LabelItem } from "@/lib/dal/label";
import PrioritySuggester from "@/components/ai/priority-suggester";

const STATUS_OPTIONS = [
  { value: "todo", label: "Todo" },
  { value: "in-progress", label: "In Progress" },
  { value: "in-review", label: "In Review" },
  { value: "done", label: "Done" },
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const RECURRENCE_OPTIONS = [
  { value: "none", label: "Does not repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

interface TaskEditSidebarProps {
  task: TaskItem;
  members: MemberWithUser[];
  labels: LabelItem[];
  workspaceSlug: string;
}

export default function TaskEditSidebar({
  task,
  members,
  labels,
  workspaceSlug,
}: TaskEditSidebarProps) {
  const uid = useId();
  const [isPending, startTransition] = useTransition();
  const [localValues, setLocalValues] = useState<Partial<UpdateTaskInput>>({});

  const getValue = (field: keyof UpdateTaskInput): string => {
    const local = localValues[field];
    if (typeof local === "string") return local;
    switch (field) {
      case "status":
        return task.status;
      case "priority":
        return task.priority;
      case "assigneeId":
        return task.assigneeId ?? "";
      case "dueDate":
        return task.dueDate
          ? new Date(task.dueDate).toISOString().split("T")[0]
          : "";
      default:
        return "";
    }
  };

  function onFieldChange(field: keyof UpdateTaskInput, value: string) {
    setLocalValues((prev) => ({ ...prev, [field]: value }));
    startTransition(async () => {
      const result = await updateTask(workspaceSlug, task._id, {
        [field]: value,
      });
      if (!result.success) {
        toast.error(result.error ?? "Could not update task");
      }
      setLocalValues((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    });
  }

  function handleRecurrenceChange(value: string) {
    const recurrence =
      value === "none" ? null : (value as "daily" | "weekly" | "monthly");

    startTransition(async () => {
      const result = await updateTask(workspaceSlug, task._id, {
        recurrence,
      });
      if (!result.success) {
        toast.error(result.error ?? "Could not update task");
      }
    });
  }

  function toggleLabel(labelId: string) {
    const current = task.labels.map((l) => l._id);
    const next = current.includes(labelId)
      ? current.filter((id) => id !== labelId)
      : [...current, labelId];

    startTransition(async () => {
      const result = await updateTask(workspaceSlug, task._id, {
        labelIds: next,
      });
      if (!result.success) {
        toast.error(result.error ?? "Could not update labels");
      }
    });
  }

  return (
    <div className="space-y-4 text-sm">
      {/* Status */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${uid}-status`}
          className="text-xs font-medium text-muted-foreground uppercase tracking-wide"
        >
          Status
        </label>
        <select
          id={`${uid}-status`}
          value={getValue("status")}
          disabled={isPending}
          onChange={(e) => onFieldChange("status", e.target.value)}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background disabled:opacity-50"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Priority */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`${uid}-priority`}
            className="text-xs font-medium text-muted-foreground uppercase tracking-wide"
          >
            Priority
          </label>
          <PrioritySuggester
            workspaceSlug={workspaceSlug}
            taskTitle={task.title}
            taskDescription={task.description}
            currentPriority={getValue("priority") as string}
            onAccept={(p) => onFieldChange("priority", p)}
          />
        </div>
        <select
          id={`${uid}-priority`}
          value={getValue("priority")}
          disabled={isPending}
          onChange={(e) => onFieldChange("priority", e.target.value)}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background disabled:opacity-50"
        >
          {PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Assignee */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${uid}-assignee`}
          className="text-xs font-medium text-muted-foreground uppercase tracking-wide"
        >
          Assignee
        </label>
        <select
          id={`${uid}-assignee`}
          value={getValue("assigneeId")}
          disabled={isPending}
          onChange={(e) => onFieldChange("assigneeId", e.target.value)}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background disabled:opacity-50"
        >
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.user.name}
            </option>
          ))}
        </select>
      </div>

      {/* Due Date */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${uid}-due`}
          className="text-xs font-medium text-muted-foreground uppercase tracking-wide"
        >
          Due Date
        </label>
        <input
          id={`${uid}-due`}
          type="date"
          value={getValue("dueDate")}
          disabled={isPending}
          onChange={(e) => onFieldChange("dueDate", e.target.value)}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background disabled:opacity-50"
        />
      </div>

      {/* Repeat */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${uid}-recurrence`}
          className="text-xs font-medium text-muted-foreground uppercase tracking-wide"
        >
          Repeat
        </label>
        <select
          id={`${uid}-recurrence`}
          value={task.recurrence?.frequency ?? "none"}
          disabled={isPending}
          onChange={(e) => handleRecurrenceChange(e.target.value)}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background disabled:opacity-50"
        >
          {RECURRENCE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Labels */}
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Labels
        </span>
        <DropdownMenu>
          {/* Base UI Trigger khud <button> render karta hai — render prop
              se hamara custom button use hota hai (nested button nahi). */}
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                disabled={isPending}
                aria-label="Edit labels"
                className="w-full flex items-center justify-between gap-2 px-3 py-2 border rounded-lg text-sm bg-background hover:bg-accent/50 transition-colors disabled:opacity-50"
              />
            }
          >
            {task.labels.length === 0 ? (
              <span className="text-muted-foreground">No labels</span>
            ) : (
              <span className="flex flex-wrap gap-1">
                {task.labels.map((label) => (
                  <span
                    key={label._id}
                    className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px]"
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: label.color }}
                      aria-hidden="true"
                    />
                    {label.name}
                  </span>
                ))}
              </span>
            )}
            <ChevronDown
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {labels.length === 0 ? (
              <p className="px-2 py-1.5 text-xs text-muted-foreground">
                No labels yet — create them in Settings → Labels
              </p>
            ) : (
              labels.map((label) => {
                const applied = task.labels.some(
                  (l) => l._id === label._id,
                );
                return (
                  <DropdownMenuItem
                    key={label._id}
                    // Multi-select: menu khula rahe taake lagataar
                    // labels toggle kiye ja sakein.
                    closeOnClick={false}
                    onClick={() => toggleLabel(label._id)}
                    className="flex items-center gap-2"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: label.color }}
                      aria-hidden="true"
                    />
                    <span className="flex-1 truncate">{label.name}</span>
                    {applied && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </DropdownMenuItem>
                );
              })
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isPending && <p className="text-xs text-muted-foreground">Saving...</p>}
    </div>
  );
}
