"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Lock, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { addTaskDependency, removeTaskDependency } from "@/actions/task";
import type { TaskItem } from "@/lib/dal/task";

interface TaskDependenciesProps {
  task: TaskItem;
  workspaceSlug: string;
  projectId: string;
  projectTasks: {
    _id: string;
    title: string;
    status: TaskItem["status"];
  }[];
  canModify: boolean;
}

export default function TaskDependencies({
  task,
  workspaceSlug,
  projectId,
  projectTasks,
  canModify,
}: TaskDependenciesProps) {
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useState("");

  const currentDeps = task.blockedBy;
  const currentDepIds = new Set(currentDeps.map((dep) => dep._id));

  const availableTasks = projectTasks.filter(
    (t) => t._id !== task._id && !currentDepIds.has(t._id),
  );

  const isBlocked =
    task.status !== "done" &&
    currentDeps.some((dep) => dep.status !== "done");

  function handleAdd(dependencyId: string) {
    if (!dependencyId) return;

    startTransition(async () => {
      const result = await addTaskDependency(
        workspaceSlug,
        task._id,
        dependencyId,
      );
      if (!result.success) {
        toast.error(result.error ?? "Could not add dependency");
      }
      setSelected("");
    });
  }

  function handleRemove(dependencyId: string) {
    startTransition(async () => {
      const result = await removeTaskDependency(
        workspaceSlug,
        task._id,
        dependencyId,
      );
      if (!result.success) {
        toast.error(result.error ?? "Could not remove dependency");
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Dependencies
        </span>
        {isBlocked && (
          <span
            className="flex items-center gap-1 text-xs text-muted-foreground"
            title="This task is waiting on unfinished dependencies"
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            Blocked
          </span>
        )}
      </div>

      {currentDeps.length === 0 ? (
        <p className="text-xs text-muted-foreground">No dependencies</p>
      ) : (
        <ul className="space-y-1">
          {currentDeps.map((dep) => (
            <li key={dep._id} className="group flex items-center gap-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  dep.status === "done" ? "bg-green-500" : "bg-amber-500",
                )}
                aria-hidden="true"
              />
              <Link
                href={`/${workspaceSlug}/projects/${projectId}/tasks/${dep._id}`}
                className="flex-1 truncate text-xs hover:underline"
                title={dep.title}
              >
                {dep.title}
              </Link>
              {canModify && (
                <button
                  type="button"
                  onClick={() => handleRemove(dep._id)}
                  disabled={isPending}
                  aria-label={`Remove dependency: ${dep.title}`}
                  className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 disabled:opacity-50"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canModify && (
        <select
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            handleAdd(e.target.value);
          }}
          disabled={isPending || availableTasks.length === 0}
          aria-label="Add dependency"
          className="w-full rounded-lg border bg-background px-2 py-1.5 text-xs disabled:opacity-50"
        >
          <option value="">
            {availableTasks.length === 0
              ? "No tasks available"
              : "Add dependency..."}
          </option>
          {availableTasks.map((t) => (
            <option key={t._id} value={t._id}>
              {t.title}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}