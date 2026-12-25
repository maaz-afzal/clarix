import type { TaskItem } from "@/lib/dal/task";

export type TaskSortField = "manual" | "dueDate" | "priority" | "createdAt" | "title";
export type TaskSortOrder = "asc" | "desc";

type SortableTask = Pick<
  TaskItem,
  "_id" | "position" | "priority" | "dueDate" | "createdAt" | "title"
>;

const PRIORITY_RANK: Record<TaskItem["priority"], number> = {
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4,
};

export function sortTasks<T extends SortableTask>(
  tasks: readonly T[],
  field: TaskSortField,
  order: TaskSortOrder,
): T[] {
  const direction = order === "asc" ? 1 : -1;

  return [...tasks].sort((a, b) => {
    if (field === "dueDate") {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return (Date.parse(a.dueDate) - Date.parse(b.dueDate)) * direction;
    }

    if (field === "priority") {
      return (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) * direction;
    }

    if (field === "createdAt") {
      return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * direction;
    }

    if (field === "title") {
      return a.title.localeCompare(b.title) * direction;
    }

    return a.position - b.position;
  });
}
