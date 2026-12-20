"use client";

import { useState, useTransition, useOptimistic } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Plus, X, ClipboardList, Trash2, Lock } from "lucide-react";
import toast from "react-hot-toast";
import { cn, formatDate, isTaskBlocked } from "@/lib/utils";
import { updateTask, deleteTask } from "@/actions/task";
import { callAction } from "@/lib/call-action";
import type { TaskItem } from "@/lib/dal/task";
import type { MemberWithUser } from "@/lib/dal/members";
import CreateTaskForm from "./create-task-form";
import Link from "next/link";
import EmptyState from "@/components/shared/empty-state";
import UserAvatar from "@/components/shared/user-avatar";

const STATUS_OPTIONS = ["todo", "in-progress", "in-review", "done"];
const PRIORITY_OPTIONS = ["low", "medium", "high", "urgent"];

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-blue-100 text-blue-600",
  high: "bg-orange-100 text-orange-600",
  urgent: "bg-red-100 text-red-600",
};

const STATUS_COLORS: Record<string, string> = {
  todo: "bg-slate-100 text-slate-600",
  "in-progress": "bg-blue-100 text-blue-600",
  "in-review": "bg-purple-100 text-purple-600",
  done: "bg-green-100 text-green-600",
};

interface TaskListViewProps {
  tasks: TaskItem[];
  members: MemberWithUser[];
  workspaceSlug: string;
  projectId: string;
  canManage: boolean;
}

export default function TaskListView({
  tasks,
  members,
  workspaceSlug,
  projectId,
  canManage,
}: TaskListViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [optimisticTasks, setOptimisticStatus] = useOptimistic(
    tasks,
    (
      current: TaskItem[],
      update: { taskId: string; status: TaskItem["status"] },
    ) =>
      current.map((t) =>
        t._id === update.taskId ? { ...t, status: update.status } : t,
      ),
  );

  const [optimisticTasksWithDelete, setOptimisticDelete] = useOptimistic(
    optimisticTasks,
    (
      current: TaskItem[],
      update: { taskId: string; deleted?: boolean; task?: TaskItem },
    ) => {
      if (update.deleted) {
        return current.filter((t) => t._id !== update.taskId);
      }
      if (update.task) {
        return [...current, update.task];
      }
      return current;
    },
  );

  function updateFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${pathname}?${params.toString()}`);
  }

  function clearFilters() {
    router.push(pathname);
  }

  const hasFilters =
    searchParams.has("status") ||
    searchParams.has("priority") ||
    searchParams.has("assignee");

  function handleStatusChange(taskId: string, newStatus: string) {
    const status = newStatus as TaskItem["status"];

    startTransition(async () => {
      setOptimisticStatus({ taskId, status });
      const result = await callAction(() =>
        updateTask(workspaceSlug, taskId, { status }),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to update task status");
      }
    });
  }

  function handleDelete(taskId: string) {
    if (!confirm("Are you sure you want to delete this task?")) return;

    const deletedTask = optimisticTasksWithDelete.find((t) => t._id === taskId);

    startTransition(async () => {
      setOptimisticDelete({ taskId, deleted: true });
      const result = await callAction(() => deleteTask(workspaceSlug, taskId));
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete task");
        if (deletedTask) setOptimisticDelete({ taskId, task: deletedTask });
      } else {
        toast.success("Task deleted successfully");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="border-b px-6 py-3 flex items-center gap-3 flex-wrap">
        {/* Status filter */}
        <select
          value={searchParams.get("status") ?? ""}
          onChange={(e) => updateFilter("status", e.target.value)}
          className="text-sm border rounded-md px-2 py-1 bg-background"
        >
          <option value="">All Status</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace("-", " ")}
            </option>
          ))}
        </select>

        {/* Priority filter */}
        <select
          value={searchParams.get("priority") ?? ""}
          onChange={(e) => updateFilter("priority", e.target.value)}
          className="text-sm border rounded-md px-2 py-1 bg-background"
        >
          <option value="">All Priority</option>
          {PRIORITY_OPTIONS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        {/* Assignee filter */}
        <select
          value={searchParams.get("assignee") ?? ""}
          onChange={(e) => updateFilter("assignee", e.target.value)}
          className="text-sm border rounded-md px-2 py-1 bg-background"
        >
          <option value="">All Assignees</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.user.name}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="w-3 h-3" />
            Clear
          </button>
        )}

        <div className="ml-auto">
          {canManage && (
            <button
              onClick={() => setShowCreateForm(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-primary text-primary-foreground rounded-md text-sm hover:bg-primary/90"
            >
              <Plus className="w-4 h-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Create Task Form */}
      {showCreateForm && (
        <div className="border-b px-6 py-4 bg-muted/30">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium">New Task</h3>
            <button onClick={() => setShowCreateForm(false)}>
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
          <CreateTaskForm
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            members={members.map((m) => ({
              userId: m.userId,
              user: { name: m.user.name, image: m.user.image },
            }))}
            onSuccess={() => setShowCreateForm(false)}
          />
        </div>
      )}

      {/* Task Table */}
      <div className="flex-1 overflow-auto">
        {optimisticTasksWithDelete.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={hasFilters ? "No matching tasks" : "No tasks yet"}
            description={
              hasFilters
                ? "Adjust your filters to find what you're looking for."
                : canManage
                  ? "Create your first task to get started."
                  : "There are no tasks in this project yet."
            }
          >
            {!hasFilters && canManage && (
              <button
                onClick={() => setShowCreateForm(true)}
                className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90"
              >
                Create First Task
              </button>
            )}
          </EmptyState>
        ) : (
          <>
            {/* Tablet-landscape aur upar: table */}
            <table className="hidden w-full min-w-180 text-sm lg:table">
              <thead className="border-b bg-muted/30 sticky top-0">
                <tr>
                  <th className="text-left px-6 py-3 font-medium text-muted-foreground w-[40%]">
                    Title
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                    Priority
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                    Assignee
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                    Due Date
                  </th>
                  <th className="px-4 py-3 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {optimisticTasksWithDelete.map((task) => {
                  const isOverdue =
                    task.dueDate &&
                    new Date(task.dueDate) < new Date() &&
                    task.status !== "done";

                  return (
                    <tr
                      key={task._id}
                      className={cn(
                        "group hover:bg-muted/30 transition-colors",
                      )}
                    >
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/${workspaceSlug}/projects/${projectId}/tasks/${task._id}`}
                            className="font-medium line-clamp-1 hover:underline hover:text-primary transition-colors"
                          >
                            {task.title}
                          </Link>
                          {isTaskBlocked(task) && (
                            <span
                              className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
                              title="Blocked by unfinished tasks"
                            >
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Blocked
                            </span>
                          )}
                        </div>
                        {task.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                            {task.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            handleStatusChange(task._id, e.target.value)
                          }
                          className={cn(
                            "text-xs px-2 py-1 rounded-full font-medium border-0 cursor-pointer",
                            STATUS_COLORS[task.status],
                          )}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("-", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "text-xs px-2 py-0.5 rounded-full font-medium",
                            PRIORITY_COLORS[task.priority],
                          )}
                        >
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {task.assignee ? (
                          <div className="flex items-center gap-2">
                            <UserAvatar
                              name={task.assignee.name}
                              image={task.assignee.image}
                              size={20}
                              decorative
                            />
                            <span className="text-xs text-muted-foreground">
                              {task.assignee.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {task.dueDate ? (
                          <span
                            className={cn(
                              "text-xs",
                              isOverdue
                                ? "text-destructive font-medium"
                                : "text-muted-foreground",
                            )}
                          >
                            {formatDate(task.dueDate)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            No date
                          </span>
                        )}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleDelete(task._id)}
                            disabled={isPending}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-xs text-destructive hover:underline disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Phone aur tablet-portrait: stacked cards */}
            <div className="divide-y lg:hidden">
              {optimisticTasksWithDelete.map((task) => {
                const isOverdue =
                  task.dueDate &&
                  new Date(task.dueDate) < new Date() &&
                  task.status !== "done";

                return (
                  <div key={task._id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Link
                          href={`/${workspaceSlug}/projects/${projectId}/tasks/${task._id}`}
                          className="font-medium hover:underline hover:text-primary transition-colors"
                        >
                          {task.title}
                        </Link>
                        {isTaskBlocked(task) && (
                          <span
                            className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
                            title="Blocked by unfinished tasks"
                          >
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Blocked
                          </span>
                        )}
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleDelete(task._id)}
                          disabled={isPending}
                          className="shrink-0 text-destructive disabled:opacity-50"
                          aria-label="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {task.description && (
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <select
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(task._id, e.target.value)
                        }
                        className={cn(
                          "text-xs px-2 py-1 rounded-full font-medium border-0 cursor-pointer",
                          STATUS_COLORS[task.status],
                        )}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s.replace("-", " ")}
                          </option>
                        ))}
                      </select>

                      <span
                        className={cn(
                          "text-xs px-2 py-0.5 rounded-full font-medium",
                          PRIORITY_COLORS[task.priority],
                        )}
                      >
                        {task.priority}
                      </span>

                      {task.assignee ? (
                        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <UserAvatar
                            name={task.assignee.name}
                            image={task.assignee.image}
                            size={16}
                            decorative
                          />
                          {task.assignee.name}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Unassigned
                        </span>
                      )}

                      <span
                        className={cn(
                          "text-xs",
                          isOverdue
                            ? "text-destructive font-medium"
                            : "text-muted-foreground",
                        )}
                      >
                        {task.dueDate ? formatDate(task.dueDate) : "No date"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
