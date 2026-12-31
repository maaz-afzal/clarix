"use client";

import { useState, useMemo, useTransition, useOptimistic } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Plus, X, ClipboardList, Trash2, Lock, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import {
  cn,
  formatDate,
  filterTasksByDueDate,
  isTaskBlocked,
  isDueDateFilterValue,
  type DueDateFilter,
} from "@/lib/utils";
import {
  updateTask,
  deleteTask,
  restoreTask,
  bulkUpdateTasks,
  bulkDeleteTasks,
  bulkRestoreTasks,
} from "@/actions/task";
import { showUndoToast } from "@/lib/undo-toast";
import { deleteTaskFilter } from "@/actions/saved-filter";
import { callAction } from "@/lib/call-action";
import type { TaskItem, SavedFilterItem } from "@/lib/dal/task";
import type { MemberWithUser } from "@/lib/dal/members";
import type { LabelItem } from "@/lib/dal/label";
import type { BulkUpdateTasksInput } from "@/lib/validations/task";
import CreateTaskForm from "./create-task-form";
import SaveViewDialog from "./save-view-dialog";
import Link from "next/link";
import EmptyState from "@/components/shared/empty-state";
import UserAvatar from "@/components/shared/user-avatar";
import {
  sortTasks,
  type TaskSortField,
  type TaskSortOrder,
} from "@/lib/task-sorting";

const STATUS_OPTIONS = ["todo", "in-progress", "in-review", "done"];
const PRIORITY_OPTIONS = ["low", "medium", "high", "urgent"];
const TASK_SORT_OPTIONS: { value: TaskSortField; label: string }[] = [
  { value: "manual", label: "Manual order" },
  { value: "dueDate", label: "Due date" },
  { value: "priority", label: "Priority" },
  { value: "createdAt", label: "Date created" },
  { value: "title", label: "Title" },
];

const DUE_DATE_OPTIONS: { value: DueDateFilter; label: string }[] = [
  { value: "", label: "All Due Dates" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due Today" },
  { value: "next7", label: "Next 7 Days" },
  { value: "none", label: "No Due Date" },
];

const UNASSIGNED_VALUE = "__unassign";

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
  medium: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  high: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  urgent: "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300",
};

const STATUS_COLORS: Record<string, string> = {
  todo: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
  "in-progress": "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  "in-review": "bg-purple-100 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300",
  done: "bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-300",
};

interface TaskListViewProps {
  tasks: TaskItem[];
  members: MemberWithUser[];
  labels: LabelItem[];
  workspaceSlug: string;
  projectId: string;
  canManage: boolean;
  canDelete: boolean;
  modifiableIds: string[];
  savedFilters: SavedFilterItem[];
}

export default function TaskListView({
  tasks,
  members,
  labels,
  workspaceSlug,
  projectId,
  canManage,
  canDelete,
  modifiableIds,
  savedFilters,
}: TaskListViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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

  const requestedSort = searchParams.get("sort") as TaskSortField | null;
  const sortBy: TaskSortField = TASK_SORT_OPTIONS.some(
    (option) => option.value === requestedSort,
  )
    ? requestedSort!
    : "manual";
  const requestedOrder = searchParams.get("order");
  const sortOrder: TaskSortOrder = requestedOrder === "desc" ? "desc" : "asc";

  const requestedDue = searchParams.get("due");
  const dueDateFilter: DueDateFilter = isDueDateFilterValue(requestedDue)
    ? requestedDue
    : "";

  const dueFilteredTasks = useMemo(
    () => filterTasksByDueDate(optimisticTasksWithDelete, dueDateFilter),
    [optimisticTasksWithDelete, dueDateFilter],
  );

  const sortedTasks = useMemo(
    () => sortTasks(dueFilteredTasks, sortBy, sortOrder),
    [dueFilteredTasks, sortBy, sortOrder],
  );

  const modifiableSet = useMemo(() => new Set(modifiableIds), [modifiableIds]);

  const selectedVisible = useMemo(
    () =>
      dueFilteredTasks.filter(
        (t) => selectedIds.has(t._id) && modifiableSet.has(t._id),
      ),
    [dueFilteredTasks, selectedIds, modifiableSet],
  );

  const selectableVisible = useMemo(
    () => dueFilteredTasks.filter((t) => modifiableSet.has(t._id)),
    [dueFilteredTasks, modifiableSet],
  );

  const allSelected =
    selectableVisible.length > 0 &&
    selectedVisible.length === selectableVisible.length;

  function toggleTask(taskId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelectedIds(
      allSelected ? new Set() : new Set(selectableVisible.map((t) => t._id)),
    );
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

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
    searchParams.has("assignee") ||
    searchParams.has("label") ||
    searchParams.has("due");

  const hasActiveSort = sortBy !== "manual";
  const hasActiveViewState = hasFilters || hasActiveSort;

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
    if (
      !confirm(
        "Move this task to Trash? You can restore it from Trash later.",
      )
    )
      return;

    const deletedTask = optimisticTasksWithDelete.find((t) => t._id === taskId);

    startTransition(async () => {
      setOptimisticDelete({ taskId, deleted: true });
      const result = await callAction(() => deleteTask(workspaceSlug, taskId));
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete task");
        if (deletedTask) setOptimisticDelete({ taskId, task: deletedTask });
      } else {
        showUndoToast("Task moved to Trash", async () => {
          const undo = await callAction(() =>
            restoreTask(workspaceSlug, taskId),
          );
          if (!undo.success) {
            toast.error(undo.error ?? "Failed to restore task");
            return;
          }
          toast.success("Task restored");
          router.refresh();
        });
        router.refresh();
      }
    });
  }

  function runBulkUpdate(
    fields: Pick<BulkUpdateTasksInput, "status" | "priority" | "assigneeId">,
  ) {
    const taskIds = selectedVisible.map((t) => t._id);
    if (taskIds.length === 0) return;

    startTransition(async () => {
      const result = await callAction(() =>
        bulkUpdateTasks(workspaceSlug, { taskIds, ...fields }),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to update tasks");
        return;
      }
      toast.success(
        `Updated ${taskIds.length} task${taskIds.length === 1 ? "" : "s"}`,
      );
      clearSelection();
      router.refresh();
    });
  }

  function handleBulkDelete() {
    const taskIds = selectedVisible.map((t) => t._id);
    if (taskIds.length === 0) return;

    if (
      !confirm(
        `Move ${taskIds.length} task${taskIds.length === 1 ? "" : "s"} to Trash? You can restore them from Trash later.`,
      )
    )
      return;

    startTransition(async () => {
      const result = await callAction(() =>
        bulkDeleteTasks(workspaceSlug, { taskIds }),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete tasks");
        return;
      }
      showUndoToast(
        `Moved ${taskIds.length} task${taskIds.length === 1 ? "" : "s"} to Trash`,
        async () => {
          const undo = await callAction(() =>
            bulkRestoreTasks(workspaceSlug, { taskIds }),
          );
          if (!undo.success) {
            toast.error(undo.error ?? "Failed to restore tasks");
            return;
          }
          toast.success("Tasks restored");
          router.refresh();
        },
      );
      clearSelection();
      router.refresh();
    });
  }

  function applyView(view: SavedFilterItem) {
    const params = new URLSearchParams();
    if (view.status) params.set("status", view.status);
    if (view.priority) params.set("priority", view.priority);
    if (view.assigneeId && members.some((m) => m.userId === view.assigneeId)) {
      params.set("assignee", view.assigneeId);
    }
    if (view.labelId && labels.some((label) => label._id === view.labelId)) {
      params.set("label", view.labelId);
    }
    if (view.dueDate) {
      params.set("due", view.dueDate);
    }

    if (view.sortBy && view.sortBy !== "manual") {
      params.set("sort", view.sortBy);
      if (view.sortOrder === "desc") {
        params.set("order", "desc");
      }
    }

    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function handleDeleteView(view: SavedFilterItem) {
    if (!confirm(`Delete saved view "${view.name}"?`)) return;

    startTransition(async () => {
      const result = await callAction(() =>
        deleteTaskFilter(workspaceSlug, view._id),
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete view");
        return;
      }
      toast.success("View deleted");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      {selectedVisible.length > 0 ? (
        <div className="border-b bg-muted/30 px-6 py-3 flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium">
            {selectedVisible.length} selected
          </span>

          <select
            value=""
            disabled={isPending}
            onChange={(e) =>
              e.target.value &&
              runBulkUpdate({ status: e.target.value as TaskItem["status"] })
            }
            aria-label="Set status for selected tasks"
            className="text-sm border rounded-md px-2 py-1 bg-background disabled:opacity-50"
          >
            <option value="">Status...</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replace("-", " ")}
              </option>
            ))}
          </select>

          <select
            value=""
            disabled={isPending}
            onChange={(e) => {
              const value = e.target.value;
              if (!value) return;
              runBulkUpdate({
                assigneeId: value === UNASSIGNED_VALUE ? "" : value,
              });
            }}
            aria-label="Set assignee for selected tasks"
            className="text-sm border rounded-md px-2 py-1 bg-background disabled:opacity-50"
          >
            <option value="">Assignee...</option>
            <option value={UNASSIGNED_VALUE}>Unassigned</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user.name}
              </option>
            ))}
          </select>

          <select
            value=""
            disabled={isPending}
            onChange={(e) =>
              e.target.value &&
              runBulkUpdate({
                priority: e.target.value as TaskItem["priority"],
              })
            }
            aria-label="Set priority for selected tasks"
            className="text-sm border rounded-md px-2 py-1 bg-background disabled:opacity-50"
          >
            <option value="">Priority...</option>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {canDelete && (
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={isPending}
              className="flex items-center gap-1.5 text-sm text-destructive hover:underline disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete
            </button>
          )}

          <button
            type="button"
            onClick={clearSelection}
            className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            Clear selection
          </button>

          {isPending && (
            <span className="text-xs text-muted-foreground" aria-live="polite">
              Applying...
            </span>
          )}
        </div>
      ) : (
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

          {/* Label filter */}
          {labels.length > 0 && (
            <select
              value={searchParams.get("label") ?? ""}
              onChange={(e) => updateFilter("label", e.target.value)}
              aria-label="Filter by label"
              className="text-sm border rounded-md px-2 py-1 bg-background"
            >
              <option value="">All Labels</option>
              {labels.map((label) => (
                <option key={label._id} value={label._id}>
                  {label.name}
                </option>
              ))}
            </select>
          )}

          {/* Due date filter */}
          <select
            value={dueDateFilter}
            onChange={(e) => updateFilter("due", e.target.value)}
            aria-label="Filter by due date"
            className="text-sm border rounded-md px-2 py-1 bg-background"
          >
            {DUE_DATE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              updateFilter("sort", e.target.value === "manual" ? "" : e.target.value)
            }
            aria-label="Sort tasks by"
            className="text-sm border rounded-md px-2 py-1 bg-background"
          >
            {TASK_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                Sort: {option.label}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) =>
              updateFilter("order", e.target.value === "asc" ? "" : e.target.value)
            }
            aria-label="Sort direction"
            disabled={sortBy === "manual"}
            className="text-sm border rounded-md px-2 py-1 bg-background disabled:opacity-50"
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>

          {hasActiveViewState && (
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
      )}

      {(savedFilters.length > 0 || hasActiveViewState) && (
        <div className="border-b px-6 py-2 flex items-center gap-2 flex-wrap">
          {savedFilters.map((view) => (
            <span
              key={view._id}
              className="inline-flex items-center gap-1 rounded-full border bg-muted/50 pl-3 pr-1.5 py-1 text-xs"
            >
              <button
                type="button"
                onClick={() => applyView(view)}
                className="hover:underline"
                title="Apply saved view"
              >
                {view.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteView(view)}
                aria-label={`Delete saved view: ${view.name}`}
                className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          {hasActiveViewState && (
            <button
              type="button"
              onClick={() => setSaveDialogOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-solid hover:text-foreground"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              Save current view
            </button>
          )}
        </div>
      )}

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
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      disabled={selectableVisible.length === 0}
                      ref={(el) => {
                        if (el) {
                          el.indeterminate =
                            selectedVisible.length > 0 && !allSelected;
                        }
                      }}
                      aria-label="Select all tasks"
                      className="h-4 w-4 align-middle rounded border-input accent-primary disabled:opacity-50"
                    />
                  </th>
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
                {sortedTasks.map((task) => {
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
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(task._id)}
                          onChange={() => toggleTask(task._id)}
                          disabled={!modifiableSet.has(task._id)}
                          aria-label={`Select task: ${task.title}`}
                          title={
                            modifiableSet.has(task._id)
                              ? undefined
                              : "You do not have permission to modify this task"
                          }
                          className="h-4 w-4 align-middle rounded border-input accent-primary disabled:opacity-50"
                        />
                      </td>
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
                          {task.recurrence && (
                            <span
                              className="shrink-0 text-muted-foreground"
                              title={`Repeats ${task.recurrence.frequency}`}
                            >
                              <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        {task.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                            {task.description}
                          </p>
                        )}
                        {task.labels.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 mt-1">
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
                      {canDelete && (
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleDelete(task._id)}
                            disabled={isPending}
                            aria-label={`Delete task: ${task.title}`}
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

            <div className="divide-y lg:hidden">
              {sortedTasks.map((task) => {
                const isOverdue =
                  task.dueDate &&
                  new Date(task.dueDate) < new Date() &&
                  task.status !== "done";

                return (
                  <div key={task._id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(task._id)}
                          onChange={() => toggleTask(task._id)}
                          disabled={!modifiableSet.has(task._id)}
                          aria-label={`Select task: ${task.title}`}
                          className="h-4 w-4 shrink-0 rounded border-input accent-primary disabled:opacity-50"
                        />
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
                        {task.recurrence && (
                          <span
                            className="shrink-0 text-muted-foreground"
                            title={`Repeats ${task.recurrence.frequency}`}
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(task._id)}
                          disabled={isPending}
                          className="shrink-0 text-destructive disabled:opacity-50"
                          aria-label={`Delete task: ${task.title}`}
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

      <SaveViewDialog
        workspaceSlug={workspaceSlug}
        filters={{
          status: searchParams.get("status") ?? undefined,
          priority: searchParams.get("priority") ?? undefined,
          assigneeId: searchParams.get("assignee") ?? undefined,
          labelId: searchParams.get("label") ?? undefined,
          dueDate: dueDateFilter || undefined,
          sortBy: sortBy === "manual" ? undefined : sortBy,
          sortOrder: sortOrder,
        }}
        isOpen={saveDialogOpen}
        onClose={() => setSaveDialogOpen(false)}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
