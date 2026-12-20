"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { format, isToday, isYesterday } from "date-fns";
import { History } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import { formatActivityMessage } from "@/lib/activity-messages";
import type { ActivityCursor, WorkspaceActivityItem } from "@/lib/dal/activity";
import UserAvatar from "@/components/shared/user-avatar";
import EmptyState from "@/components/shared/empty-state";

interface ActivityTimelineProps {
  workspaceSlug: string;
  initialItems: WorkspaceActivityItem[];
  initialCursor: ActivityCursor | null;
}

function dayLabel(date: Date): string {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "MMM d, yyyy");
}

export default function ActivityTimeline({
  workspaceSlug,
  initialItems,
  initialCursor,
}: ActivityTimelineProps) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No activity yet"
        description="When your team creates tasks, changes statuses, or comments, it will show up here."
      />
    );
  }

  function loadMore() {
    if (!cursor) return;

    startTransition(async () => {
      setError(null);

      const params = new URLSearchParams({
        workspaceSlug,
        before: cursor.before,
        beforeId: cursor.beforeId,
      });

      try {
        const response = await fetch(`/api/activity?${params.toString()}`, {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to load activity");
        }

        const data: {
          items: WorkspaceActivityItem[];
          nextCursor: ActivityCursor | null;
        } = await response.json();

        setItems((prev) => [...prev, ...data.items]);
        setCursor(data.nextCursor);
      } catch {
        setError("Could not load more activity. Please try again.");
      }
    });
  }

  const groups: { label: string; items: WorkspaceActivityItem[] }[] = [];
  for (const item of items) {
    const label = dayLabel(new Date(item.createdAt));
    const lastGroup = groups[groups.length - 1];

    if (lastGroup && lastGroup.label === label) {
      lastGroup.items.push(item);
    } else {
      groups.push({ label, items: [item] });
    }
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.label} aria-label={group.label}>
          <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {group.label}
          </h2>

          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const message = formatActivityMessage(
                item.action,
                item.metadata,
                item.projectName,
              );

              const hasTaskLink = Boolean(item.taskId && item.projectId);

              return (
                <li
                  key={item._id}
                  className="flex gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50"
                >
                  <UserAvatar
                    name={item.user.name}
                    image={item.user.image}
                    size={28}
                    decorative
                  />

                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-medium">{item.user.name}</span>{" "}
                      {hasTaskLink ? (
                        <Link
                          href={`/${workspaceSlug}/projects/${item.projectId}/tasks/${item.taskId}`}
                          className="text-muted-foreground transition-colors hover:text-foreground hover:underline"
                        >
                          {message}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">{message}</span>
                      )}
                    </p>

                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {cursor ? (
        <button
          type="button"
          onClick={loadMore}
          disabled={isPending}
          className="w-full rounded-lg border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
        >
          {isPending ? "Loading..." : "Load more"}
        </button>
      ) : (
        <p className="text-center text-xs text-muted-foreground">
          You&apos;re all caught up
        </p>
      )}
    </div>
  );
}
