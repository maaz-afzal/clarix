"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  MoreHorizontal,
  Calendar,
  AlertCircle,
  Lock,
  RefreshCw,
  Trash2,
  Pencil,
  GripVertical,
} from "lucide-react";
import type { DraggableAttributes } from "@dnd-kit/core";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { cn, formatDate, isTaskBlocked } from "@/lib/utils";
import { deleteTask, restoreTask } from "@/actions/task";
import { showUndoToast } from "@/lib/undo-toast";
import type { TaskItem } from "@/lib/dal/task";
import UserAvatar from "@/components/shared/user-avatar";

const PRIORITY_CONFIG = {
  low: { label: "Low", color: "text-slate-500" },
  medium: { label: "Medium", color: "text-blue-500" },
  high: { label: "High", color: "text-orange-500" },
  urgent: { label: "Urgent", color: "text-red-500" },
};

interface TaskCardProps {
  task: TaskItem;
  workspaceSlug: string;
  projectId: string;
  onEdit?: (task: TaskItem) => void;
  isDragging?: boolean;
  dragListeners?: Record<string, unknown>;
  dragAttributes?: DraggableAttributes;
}

export default function TaskCard({
  task,
  workspaceSlug,
  projectId,
  onEdit,
  isDragging = false,
  dragAttributes,
  dragListeners,
}: TaskCardProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== "done";

  const isBlocked = isTaskBlocked(task);
  const priority = PRIORITY_CONFIG[task.priority];

  function handleDelete() {
    setMenuOpen(false);
    if (
      !confirm(
        "Move this task to Trash? You can restore it from Trash later.",
      )
    )
      return;

    startTransition(async () => {
      const result = await deleteTask(workspaceSlug, task._id);
      if (!result.success) {
        toast.error(result.error || "Failed to delete task");
        return;
      }
      showUndoToast("Task moved to Trash", async () => {
        const undo = await restoreTask(workspaceSlug, task._id);
        if (!undo.success) {
          toast.error(undo.error || "Failed to restore task");
          return;
        }
        toast.success("Task restored");
        router.refresh();
      });
      router.refresh();
    });
  }

  return (
    <div
      className={cn(
        "bg-card border rounded-lg p-3 space-y-2 cursor-grab active:cursor-grabbing group",
        isDragging && "shadow-lg rotate-2 opacity-90",
        isPending && "opacity-50",
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-2">
        <div
          role="button"
          tabIndex={0}
          aria-label={`Move task: ${task.title}`}
          className="mt-0.5 cursor-grab active:cursor-grabbing shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
          {...dragAttributes}
          {...(dragListeners ?? {})}
        >
          <GripVertical className="w-3.5 h-3.5" />
        </div>

        <Link
          href={`/${workspaceSlug}/projects/${projectId}/tasks/${task._id}`}
          className="text-sm font-medium line-clamp-2 flex-1 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {task.title}
        </Link>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((o) => !o);
            }}
            aria-label={`Actions for task ${task.title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-0.5 rounded hover:bg-accent"
          >
            <MoreHorizontal
              className="w-3.5 h-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-5 z-20 bg-card border rounded-lg shadow-md min-w-32 py-1">
                {onEdit && (
                  <button
                    className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-accent"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(task);
                    }}
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                )}
                <button
                  className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-accent text-destructive"
                  onClick={handleDelete}
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Description preview */}
      {task.description && (
        <p className="text-xs text-muted-foreground line-clamp-1">
          {task.description}
        </p>
      )}

      {/* Labels */}
      {task.labels.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {task.labels.map((label) => (
            <span
              key={label._id}
              className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: label.color }}
                aria-hidden="true"
              />
              {label.name}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Priority */}
          <span className={cn("text-xs font-medium", priority.color)}>
            {priority.label}
          </span>

          {/* Due date */}
          {task.dueDate && (
            <div
              className={cn(
                "flex items-center gap-1 text-xs",
                isOverdue ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {isOverdue ? (
                <AlertCircle className="w-3 h-3" />
              ) : (
                <Calendar className="w-3 h-3" />
              )}
              {formatDate(task.dueDate)}
            </div>
          )}

          {/* Blocked by unfinished dependencies */}
          {isBlocked && (
            <span
              className="flex items-center gap-1 text-xs text-muted-foreground"
              title="Blocked by unfinished tasks"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              Blocked
            </span>
          )}

          {/* Recurring task */}
          {task.recurrence && (
            <span
              className="flex items-center text-muted-foreground"
              title={`Repeats ${task.recurrence.frequency}`}
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
            </span>
          )}
        </div>

        {/* Assignee */}
        {task.assignee && (
          <UserAvatar
            name={task.assignee.name}
            image={task.assignee.image}
            size={20}
          />
        )}
      </div>
    </div>
  );
}
