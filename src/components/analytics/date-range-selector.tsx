import Link from "next/link";
import { cn } from "@/lib/utils";
import { ANALYTICS_RANGE_OPTIONS, type AnalyticsRangeDays } from "@/lib/dal/analytics";

interface DateRangeSelectorProps {
  workspaceSlug: string;
  projectId: string;
  activeDays: AnalyticsRangeDays;
}

const DEFAULT_DAYS: AnalyticsRangeDays = 14;

export default function DateRangeSelector({
  workspaceSlug,
  projectId,
  activeDays,
}: DateRangeSelectorProps) {
  const basePath = `/${workspaceSlug}/projects/${projectId}/analytics`;

  return (
    <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
      {ANALYTICS_RANGE_OPTIONS.map((days) => (
        <Link
          key={days}
          href={days === DEFAULT_DAYS ? basePath : `${basePath}?range=${days}`}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            days === activeDays
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted",
          )}
        >
          {days}D
        </Link>
      ))}
    </div>
  );
}
