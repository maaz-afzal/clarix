import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Task "blocked" tab mana jata hai jab wo khud done na ho aur uski koi bhi
// dependency (blockedBy) done na ho.
export function isTaskBlocked(task: {
  status: string;
  blockedBy?: { status: string }[];
}): boolean {
  return (
    task.status !== "done" &&
    (task.blockedBy ?? []).some((dep) => dep.status !== "done")
  );
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Future date ke liye relative time (formatRelativeTime past ke liye hai).
// Expiry countdowns jahan use hota hai. Floor use hota hai taake countdown
// honest rahe ("in 2 days" jab 2 din 20 baje baaq hon).
export function formatTimeUntil(date: string | Date): string {
  const ms = new Date(date).getTime() - Date.now();

  if (ms <= 0) return "expired";

  const hours = Math.floor(ms / (1000 * 60 * 60));
  if (hours < 1) return "in less than an hour";
  if (hours < 24) return `in ${hours} hour${hours === 1 ? "" : "s"}`;

  const days = Math.floor(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}`;
}

export function formatRelativeTime(date: string | Date): string {
  const now = new Date();
  const then = new Date(date);
  const diff = now.getTime() - then.getTime();

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}

export type DueDateFilter = "" | "overdue" | "today" | "next7" | "none";

export function isDueDateFilterValue(
  value: string | null,
): value is DueDateFilter {
  return (
    value !== null &&
    (value === "overdue" ||
      value === "today" ||
      value === "next7" ||
      value === "none")
  );
}

/**
 * Normalize a date to the start of its local calendar day. All comparisons are
 * then done in the user's browser-local timezone instead of UTC. The same
 * instant can fall on different local calendar days in different timezones, so
 * filtering is based on the viewer's local date, not the stored UTC instant.
 */
function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Filter tasks by their due date using the user's browser-local calendar day.
 *
 * Boundaries (all in local time):
 * - "" / "all": every task (default)
 * - "overdue": due date strictly before today, excluding tasks already done
 * - "today": due date falls on the current calendar day
 * - "next7": due date after today and on/before the 7th calendar day from today
 * - "none": no due date set
 */
export function filterTasksByDueDate<T extends { dueDate?: string; status: string }>(
  tasks: readonly T[],
  filter: DueDateFilter,
): T[] {
  if (filter === "") {
    return [...tasks];
  }

  const today = startOfLocalDay(new Date());
  const nextSevenDays = new Date(today);
  nextSevenDays.setDate(today.getDate() + 7);

  return tasks.filter((task) => {
    if (!task.dueDate) {
      return filter === "none";
    }

    const dueLocal = startOfLocalDay(new Date(task.dueDate));

    switch (filter) {
      case "overdue":
        return dueLocal < today && task.status !== "done";
      case "today":
        return dueLocal.getTime() === today.getTime();
      case "next7":
        return dueLocal > today && dueLocal <= nextSevenDays;
      case "none":
        return false;
      default:
        return true;
    }
  });
}
