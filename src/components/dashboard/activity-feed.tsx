import { History } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import { formatActivityMessage } from "@/lib/activity-messages";
import type { RecentActivityItem } from "@/lib/dal/dashboard";
import UserAvatar from "@/components/shared/user-avatar";
import { EmptyState } from "./panel";

interface ActivityFeedProps {
  activities: RecentActivityItem[];
}

export default function ActivityFeed({ activities }: ActivityFeedProps) {
  if (activities.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No recent activity"
        text="Changes made by your team will appear here."
      />
    );
  }

  return (
    <ol className="px-5 py-4">
      {activities.map((activity) => (
        <li
          key={activity._id}
          className="relative flex gap-3 pb-5 last:pb-0 not-last:before:absolute not-last:before:top-8 not-last:before:bottom-1 not-last:before:left-3.5 not-last:before:w-px not-last:before:bg-border"
        >
          <UserAvatar
            name={activity.user.name}
            image={activity.user.image}
            size={28}
            decorative
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-snug wrap-break-wordbreak-words">
              <span className="font-medium">{activity.user.name}</span>{" "}
              <span className="text-muted-foreground">
                {formatActivityMessage(
                  activity.action,
                  activity.metadata,
                  activity.projectName,
                )}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground/80">
              {formatRelativeTime(activity.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
