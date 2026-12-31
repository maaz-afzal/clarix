"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Clock,
  FolderKanban,
  ListTodo,
  RotateCcw,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { callAction } from "@/lib/call-action";
import { formatDate } from "@/lib/utils";
import EmptyState from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  restoreTask,
  permanentlyDeleteTask,
} from "@/actions/task";
import {
  restoreProject,
  permanentlyDeleteProject,
} from "@/actions/project";
import { emptyTrash, restoreAllTrash } from "@/actions/trash";
import type {
  TrashProjectItem,
  TrashTaskItem,
} from "@/lib/dal/trash";

interface TrashViewProps {
  workspaceSlug: string;
  tasks: TrashTaskItem[];
  projects: TrashProjectItem[];
  canManage: boolean;
}

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
  medium: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  high: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  urgent: "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300",
};

export default function TrashView({
  workspaceSlug,
  tasks,
  projects,
  canManage,
}: TrashViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  const isEmpty = tasks.length === 0 && projects.length === 0;

  function run(action: () => Promise<void>, id: string) {
    setBusyId(id);
    startTransition(async () => {
      try {
        await action();
      } finally {
        setBusyId(null);
        router.refresh();
      }
    });
  }

  function handleRestoreProject(project: TrashProjectItem) {
    run(async () => {
      const result = await callAction(() =>
        restoreProject(workspaceSlug, project._id),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to restore project");
        return;
      }
      toast.success(`Restored "${project.name}"`);
    }, `project-${project._id}`);
  }

  function handleDeleteProject(project: TrashProjectItem) {
    if (
      !confirm(
        `Permanently delete "${project.name}"${
          project.taskCount > 0
            ? ` and its ${project.taskCount} task${project.taskCount === 1 ? "" : "s"}`
            : ""
        }? This cannot be undone.`,
      )
    ) {
      return;
    }

    run(async () => {
      const result = await callAction(() =>
        permanentlyDeleteProject(workspaceSlug, project._id),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete project");
        return;
      }
      toast.success(`Permanently deleted "${project.name}"`);
    }, `project-${project._id}`);
  }

  function handleRestoreTask(task: TrashTaskItem) {
    run(async () => {
      const result = await callAction(() =>
        restoreTask(workspaceSlug, task._id),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to restore task");
        return;
      }
      toast.success(`Restored "${task.title}"`);
    }, `task-${task._id}`);
  }

  function handleDeleteTask(task: TrashTaskItem) {
    if (
      !confirm(
        `Permanently delete "${task.title}"? This cannot be undone.`,
      )
    ) {
      return;
    }

    run(async () => {
      const result = await callAction(() =>
        permanentlyDeleteTask(workspaceSlug, task._id),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete task");
        return;
      }
      toast.success(`Permanently deleted "${task.title}"`);
    }, `task-${task._id}`);
  }

  function handleRestoreAll() {
    run(async () => {
      const result = await callAction(() => restoreAllTrash(workspaceSlug));
      if (!result.success) {
        toast.error(result.error ?? "Failed to restore Trash");
        return;
      }
      const total =
        (result.restoredProjects ?? 0) + (result.restoredTasks ?? 0);
      toast.success(`Restored ${total} item${total === 1 ? "" : "s"}`);
    }, "restore-all");
  }

  function handleEmptyTrash() {
    if (
      !confirm(
        "Permanently delete everything in Trash? This cannot be undone.",
      )
    ) {
      return;
    }

    run(async () => {
      const result = await callAction(() => emptyTrash(workspaceSlug));
      if (!result.success) {
        toast.error(result.error ?? "Failed to empty Trash");
        return;
      }
      toast.success("Trash emptied");
    }, "empty");
  }

  if (isEmpty) {
    return (
      <EmptyState
        icon={Trash2}
        title="Trash is empty"
        description="Deleted projects and tasks will appear here so you can restore them."
      />
    );
  }

  const disabled = !canManage || isPending;

  return (
    <div className="max-w-4xl space-y-8">
      {canManage && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRestoreAll}
            disabled={disabled}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {busyId === "restore-all" ? "Restoring..." : "Restore all"}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleEmptyTrash}
            disabled={disabled}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {busyId === "empty" ? "Emptying..." : "Empty Trash"}
          </Button>
        </div>
      )}

      {!canManage && (
        <p className="text-sm text-muted-foreground">
          Only workspace owners and admins can restore or permanently delete
          items.
        </p>
      )}

      {projects.length > 0 && (
        <section aria-labelledby="trash-projects-heading" className="space-y-3">
          <h2
            id="trash-projects-heading"
            className="text-sm font-semibold text-muted-foreground uppercase tracking-wider"
          >
            Projects ({projects.length})
          </h2>
          <ul className="divide-y rounded-lg border bg-card">
            {projects.map((project) => {
              const busy = busyId === `project-${project._id}`;
              return (
                <li
                  key={project._id}
                  className={`flex flex-wrap items-center gap-3 p-4 ${
                    busy ? "opacity-60" : ""
                  }`}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
                    style={{ backgroundColor: `${project.color}20` }}
                  >
                    <FolderKanban
                      className="h-4 w-4"
                      style={{ color: project.color }}
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {project.name}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span>
                        {project.taskCount} task
                        {project.taskCount === 1 ? "" : "s"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Deleted {formatDate(project.deletedAt)}
                      </span>
                      {project.expiresAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Expires {formatDate(project.expiresAt)}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRestoreProject(project)}
                        disabled={disabled}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDeleteProject(project)}
                        disabled={disabled}
                        aria-label={`Permanently delete ${project.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete forever
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tasks.length > 0 && (
        <section aria-labelledby="trash-tasks-heading" className="space-y-3">
          <h2
            id="trash-tasks-heading"
            className="text-sm font-semibold text-muted-foreground uppercase tracking-wider"
          >
            Tasks ({tasks.length})
          </h2>
          <ul className="divide-y rounded-lg border bg-card">
            {tasks.map((task) => {
              const busy = busyId === `task-${task._id}`;
              return (
                <li
                  key={task._id}
                  className={`flex flex-wrap items-center gap-3 p-4 ${
                    busy ? "opacity-60" : ""
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                    <ListTodo
                      className="h-4 w-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">
                        {task.title}
                      </p>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                          PRIORITY_COLORS[task.priority] ?? ""
                        }`}
                      >
                        {task.priority}
                      </span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: task.projectColor }}
                          aria-hidden="true"
                        />
                        {task.projectName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Deleted {formatDate(task.deletedAt)}
                      </span>
                      {task.expiresAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Expires {formatDate(task.expiresAt)}
                          </span>
                        </>
                      )}
                      {task.deletedWithProject && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Deleted with project</span>
                        </>
                      )}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRestoreTask(task)}
                        disabled={disabled}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDeleteTask(task)}
                        disabled={disabled}
                        aria-label={`Permanently delete ${task.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete forever
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
