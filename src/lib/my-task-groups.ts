export type MyTaskGroupKey =
  | "overdue"
  | "today"
  | "upcoming"
  | "no-due"
  | "completed";

export interface MyTaskGroup<T> {
  key: MyTaskGroupKey;
  tasks: T[];
}

interface GroupableTask {
  status: string;
  priority: string;
  dueDate?: string;
  title: string;
}

export type DueDateBucket = "overdue" | "today" | "upcoming" | "no-due";

const PRIORITY_ORDER: Record<string, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getDueDateBucket(
  dueDate: string | undefined,
  now: Date = new Date(),
): DueDateBucket {
  if (!dueDate) return "no-due";

  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return "no-due";

  const today = startOfLocalDay(now);
  const dueLocal = startOfLocalDay(parsed);

  if (dueLocal < today) return "overdue";
  if (dueLocal.getTime() === today.getTime()) return "today";
  return "upcoming";
}

function byPriorityThenTitle<T extends GroupableTask>(a: T, b: T): number {
  const priorityDiff =
    (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
  if (priorityDiff !== 0) return priorityDiff;
  return a.title.localeCompare(b.title);
}

function byDueDateAscending<T extends GroupableTask>(a: T, b: T): number {
  const dateDiff =
    new Date(a.dueDate as string).getTime() -
    new Date(b.dueDate as string).getTime();
  if (dateDiff !== 0) return dateDiff;
  return byPriorityThenTitle(a, b);
}

function byDueDateDescending<T extends GroupableTask>(a: T, b: T): number {
  return byDueDateAscending(b, a);
}

export function groupMyTasks<T extends GroupableTask>(
  tasks: readonly T[],
  now: Date = new Date(),
): MyTaskGroup<T>[] {
  const buckets: Record<MyTaskGroupKey, T[]> = {
    overdue: [],
    today: [],
    upcoming: [],
    "no-due": [],
    completed: [],
  };

  for (const task of tasks) {
    if (task.status === "done") {
      buckets.completed.push(task);
      continue;
    }

    buckets[getDueDateBucket(task.dueDate, now)].push(task);
  }

  buckets.overdue.sort(byDueDateAscending);
  buckets.today.sort(byPriorityThenTitle);
  buckets.upcoming.sort(byDueDateAscending);
  buckets["no-due"].sort(byPriorityThenTitle);
  buckets.completed.sort((a, b) => {
    if (a.dueDate && b.dueDate) return byDueDateDescending(a, b);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return byPriorityThenTitle(a, b);
  });

  return (
    ["overdue", "today", "upcoming", "no-due", "completed"] as const
  ).map((key) => ({ key, tasks: buckets[key] }));
}
