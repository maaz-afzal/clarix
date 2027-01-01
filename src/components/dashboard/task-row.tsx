import Link from "next/link";
import { cn, formatDate } from "@/lib/utils";

const PRIORITY: Record<string, { level: number; color: string }> = {
  low: { level: 1, color: "bg-slate-400" },
  medium: { level: 2, color: "bg-blue-500" },
  high: { level: 3, color: "bg-orange-500" },
  urgent: { level: 4, color: "bg-red-500" },
};

const STATUS_COLORS: Record<string, string> = {
  todo: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300",
  "in-progress":
    "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  "in-review":
    "bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300",
  done: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
};

function PriorityBars({ priority }: { priority: string }) {
  const { level, color } = PRIORITY[priority] ?? PRIORITY.low;

  return (
    <span
      role="img"
      aria-label={`${priority} priority`}
      title={`${priority} priority`}
      className="flex h-3.5 shrink-0 items-end gap-0.5"
    >
      {[1, 2, 3, 4].map((bar) => (
        <span
          key={bar}
          style={{ height: `${25 * bar}%` }}
          className={cn(
            "w-0.75 rounded-full",
            bar <= level ? color : "bg-muted",
          )}
        />
      ))}
    </span>
  );
}

interface TaskRowProps {
  href: string;
  title: string;
  projectName: string;
  priority: string;
  dueDate: string | null;
  isLate: boolean;
  status?: string;
}

export function TaskRow({
  href,
  title,
  projectName,
  priority,
  dueDate,
  isLate,
  status,
}: TaskRowProps) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <PriorityBars priority={priority} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{title}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {projectName}
          </span>
        </span>
        {status && (
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize max-sm:hidden",
              STATUS_COLORS[status] ?? STATUS_COLORS.todo,
            )}
          >
            {status.replace("-", " ")}
          </span>
        )}
        {dueDate && (
          <span
            className={cn(
              "shrink-0 text-xs tabular-nums",
              isLate
                ? "font-medium text-red-600 dark:text-red-400"
                : "text-muted-foreground",
            )}
          >
            <span className="sr-only">Due </span>
            {formatDate(dueDate)}
          </span>
        )}
      </Link>
    </li>
  );
}
