import Link from "next/link";
import {
  AlertCircle,
  CheckSquare,
  FolderKanban,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { DashboardStats } from "@/lib/dal/dashboard";
import { cn } from "@/lib/utils";

function Stat({
  label,
  value,
  hint,
  icon: Icon,
  href,
  danger,
  children,
}: {
  label: string;
  value: number;
  hint: string;
  icon: LucideIcon;
  href?: string;
  danger?: boolean;
  children?: React.ReactNode;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className={cn("size-4", danger && "text-red-500")} aria-hidden />
        {label}
      </span>
      <span className="mt-4 flex items-end justify-between gap-3">
        <span>
          <span
            className={cn(
              "block text-3xl font-semibold tracking-tight tabular-nums",
              danger && "text-red-600 dark:text-red-400",
            )}
          >
            {value}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {hint}
          </span>
        </span>
        {children}
      </span>
    </>
  );
  const style = "block h-full bg-card p-5";

  return href ? (
    <Link
      href={href}
      className={cn(
        style,
        "transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={style}>{body}</div>
  );
}

function Ring({ percent }: { percent: number }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" className="size-12 -rotate-90">
      <circle
        cx="18"
        cy="18"
        r="15"
        fill="none"
        strokeWidth="4"
        className="stroke-muted"
      />
      {percent > 0 && (
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${percent} 100`}
          className="stroke-emerald-500"
        />
      )}
    </svg>
  );
}

export default function StatsCards({
  stats,
  workspaceSlug,
}: {
  stats: DashboardStats;
  workspaceSlug: string;
}) {
  const completionRate =
    stats.totalTasks > 0
      ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
      : 0;

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border lg:grid-cols-4">
      <Stat
        label="Projects"
        value={stats.totalProjects}
        hint="Active"
        icon={FolderKanban}
        href={`/${workspaceSlug}/projects`}
      />
      <Stat
        label="Tasks"
        value={stats.totalTasks}
        hint="Across all projects"
        icon={CheckSquare}
      />
      <Stat
        label="Completed"
        value={stats.completedTasks}
        hint={`${completionRate}% completion rate`}
        icon={TrendingUp}
      >
        <Ring percent={completionRate} />
      </Stat>
      <Stat
        label="Overdue"
        value={stats.overdueTasks}
        hint={stats.overdueTasks > 0 ? "Needs attention" : "All on track"}
        icon={AlertCircle}
        danger={stats.overdueTasks > 0}
      />
    </div>
  );
}
