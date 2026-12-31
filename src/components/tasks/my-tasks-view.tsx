"use client";

import {
  useMemo,
  useOptimistic,
  useState,
  useTransition,
  type ElementType,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Inbox,
  Lock,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { cn, formatDate, isTaskBlocked } from "@/lib/utils";
import { updateTask } from "@/actions/task";
import { callAction } from "@/lib/call-action";
import {
  getDueDateBucket,
  groupMyTasks,
  type MyTaskGroupKey,
} from "@/lib/my-task-groups";
import type { MyTaskItem } from "@/lib/dal/task";
import EmptyState from "@/components/shared/empty-state";

const STATUS_OPTIONS = ["todo", "in-progress", "in-review", "done"] as const;
const PRIORITY_OPTIONS = ["low", "medium", "high", "urgent"] as const;

const STATUS_COLORS: Record<string, string> = {
  todo: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
  "in-progress":
    "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  "in-review":
    "bg-purple-100 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300",
  done: "bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-300",
};

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
  medium: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  high: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  urgent: "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300",
};

const GROUP_META: Record<
  MyTaskGroupKey,
  { label: string; icon: ElementType; className?: string }
> = {
  overdue: { label: "Overdue", icon: AlertCircle, className: "text-destructive" },
  today: { label: "Today", icon: CalendarDays },
  upcoming: { label: "Upcoming", icon: Calendar },
  "no-due": { label: "No due date", icon: Inbox },
  completed: { label: "Completed", icon: CheckCircle2 },
};

type StatusFilter = "open" | MyTaskItem["status"];
type StatusUpdate = { taskId: string; status: MyTaskItem["status"] };

interface MyTasksViewProps {
  tasks: MyTaskItem[];
  workspaceSlug: string;
  modifiableIds: string[];
}

export default function MyTasksView({
  tasks,
  workspaceSlug,
  modifiableIds,
}: MyTasksViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [query, setQuery] = useState("");

  const [optimisticTasks, applyStatus] = useOptimistic(
    tasks,
    (current: MyTaskItem[], update: StatusUpdate) =>
      current.map((task) =>
        task._id === update.taskId
          ? { ...task, status: update.status }
          : task,
      ),
  );

  const modifiableSet = useMemo(
    () => new Set(modifiableIds),
    [modifiableIds],
  );

  const projectOptions = useMemo(() => {
    const projects = new Map<string, string>();
    for (const task of optimisticTasks) {
      projects.set(task.projectId, task.projectName);
    }
    return [...projects.entries()].sort((a, b) =>
      a[1].localeCompare(b[1]),
    );
  }, [optimisticTasks]);

  const filteredTasks = useMemo(() => {
    const term = query.trim().toLowerCase();

    return optimisticTasks.filter((task) => {
      if (statusFilter === "open") {
        if (task.status === "done") return false;
      } else if (task.status !== statusFilter) {
        return false;
      }

      if (priorityFilter && task.priority !== priorityFilter) return false;
      if (projectFilter && task.projectId !== projectFilter) return false;

      if (term) {
        const matchesTitle = task.title.toLowerCase().includes(term);
        const matchesProject = task.projectName.toLowerCase().includes(term);
        const matchesLabel = task.labels.some((label) =>
          label.name.toLowerCase().includes(term),
        );
        if (!matchesTitle && !matchesProject && !matchesLabel) return false;
      }

      return true;
    });
  }, [
    optimisticTasks,
    statusFilter,
    priorityFilter,
    projectFilter,
    query,
  ]);

  const groups = useMemo(() => groupMyTasks(filteredTasks), [filteredTasks]);

  const hasFilters =
    statusFilter !== "open" ||
    priorityFilter !== "" ||
    projectFilter !== "" ||
    query.trim() !== "";

  function clearFilters() {
    setStatusFilter("open");
    setPriorityFilter("");
    setProjectFilter("");
    setQuery("");
  }

  function handleStatusChange(taskId: string, newStatus: string) {
    const status = newStatus as MyTaskItem["status"];

    startTransition(async () => {
      applyStatus({ taskId, status });
      const result = await callAction(() =>
        updateTask(workspaceSlug, taskId, { status }),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to update task status");
        return;
      }
      router.refresh();
    });
  }

  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No tasks assigned to you"
        description="When a teammate assigns you a task, it will show up here."
      >
        <Link
          href={`/${workspaceSlug}/projects`}
          className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Browse projects
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tasks..."
            aria-label="Search my tasks"
            className="h-9 w-full rounded-lg border bg-background pr-3 pl-9 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as StatusFilter)
          }
          aria-label="Filter by status"
          className="h-9 rounded-lg border bg-background px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          <option value="open">Open tasks</option>
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {status.replace("-", " ")}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(event) => setPriorityFilter(event.target.value)}
          aria-label="Filter by priority"
          className="h-9 rounded-lg border bg-background px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          <option value="">All priorities</option>
          {PRIORITY_OPTIONS.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>

        {projectOptions.length > 1 && (
          <select
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            aria-label="Filter by project"
            className="h-9 rounded-lg border bg-background px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring"
          >
            <option value="">All projects</option>
            {projectOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X className="size-3.5" aria-hidden />
            Clear filters
          </button>
        )}

        <p
          className="ml-auto text-xs text-muted-foreground"
          aria-live="polite"
        >
          {filteredTasks.length} {filteredTasks.length === 1 ? "task" : "tasks"}
        </p>
      </div>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No matching tasks"
          description="Try adjusting your filters or search."
        >
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
          >
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => {
            if (group.tasks.length === 0) return null;
            const meta = GROUP_META[group.key];
            const Icon = meta.icon;

            return (
              <section
                key={group.key}
                aria-labelledby={`my-tasks-group-${group.key}`}
              >
                <div className="mb-2 flex items-center gap-2">
                  <Icon
                    className={cn(
                      "size-4 text-muted-foreground",
                      meta.className,
                    )}
                    aria-hidden
                  />
                  <h2
                    id={`my-tasks-group-${group.key}`}
                    className={cn(
                      "text-sm font-semibold",
                      meta.className,
                    )}
                  >
                    {meta.label}
                  </h2>
                  <span className="min-w-5 rounded-full bg-muted px-1.5 py-0.5 text-center text-[11px] font-semibold text-muted-foreground">
                    {group.tasks.length}
                  </span>
                </div>

                <ul className="divide-y rounded-xl border bg-card">
                  {group.tasks.map((task) => {
                    const isOverdue =
                      task.status !== "done" &&
                      getDueDateBucket(task.dueDate) === "overdue";
                    const isBlocked = isTaskBlocked(task);
                    const canModify = modifiableSet.has(task._id);

                    return (
                      <li key={task._id} className="p-4">
                        <div className="flex min-w-0 items-start gap-3">
                          <select
                            value={task.status}
                            onChange={(event) =>
                              handleStatusChange(task._id, event.target.value)
                            }
                            disabled={!canModify || isPending}
                            aria-label={`Status for ${task.title}`}
                            className={cn(
                              "mt-0.5 shrink-0 cursor-pointer rounded-full border-0 px-2 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60",
                              STATUS_COLORS[task.status] ??
                                STATUS_COLORS.todo,
                            )}
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status.replace("-", " ")}
                              </option>
                            ))}
                          </select>

                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/${workspaceSlug}/projects/${task.projectId}/tasks/${task._id}`}
                              className="line-clamp-2 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              {task.title}
                            </Link>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="size-2 shrink-0 rounded-xs"
                                  style={{
                                    backgroundColor: task.projectColor,
                                  }}
                                  aria-hidden
                                />
                                {task.projectName}
                              </span>

                              {task.dueDate && (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1",
                                    isOverdue &&
                                      "font-medium text-destructive",
                                  )}
                                >
                                  <Calendar
                                    className="size-3"
                                    aria-hidden
                                  />
                                  {formatDate(task.dueDate)}
                                </span>
                              )}

                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 font-medium",
                                  PRIORITY_COLORS[task.priority],
                                )}
                              >
                                {task.priority}
                              </span>

                              {isBlocked && (
                                <span
                                  className="inline-flex items-center gap-1"
                                  title="Blocked by unfinished tasks"
                                >
                                  <Lock className="size-3" aria-hidden />
                                  Blocked
                                </span>
                              )}

                              {task.recurrence && (
                                <span
                                  className="inline-flex items-center"
                                  title={`Repeats ${task.recurrence.frequency}`}
                                >
                                  <RefreshCw
                                    className="size-3"
                                    aria-hidden
                                  />
                                </span>
                              )}

                              {task.labels.map((label) => (
                                <span
                                  key={label._id}
                                  className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                >
                                  <span
                                    className="size-1.5 shrink-0 rounded-full"
                                    style={{
                                      backgroundColor: label.color,
                                    }}
                                    aria-hidden
                                  />
                                  {label.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
