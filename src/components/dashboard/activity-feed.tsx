import { formatRelativeTime } from "@/lib/utils";
import { formatActivityMessage } from "@/lib/activity-messages";
import type { RecentActivityItem } from "@/lib/dal/dashboard";
import UserAvatar from "@/components/shared/user-avatar";

interface ActivityFeedProps {
  activities: RecentActivityItem[];
}

export default function ActivityFeed({ activities }: ActivityFeedProps) {
  if (activities.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-6">
        No recent activity
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {activities.map((activity) => (
        <div key={activity._id} className="flex gap-3">
          <UserAvatar name={activity.user.name} image={activity.user.image} size={28} decorative />
          <div className="flex-1 min-w-0">
            <p className="text-sm">
              <span className="font-medium">{activity.user.name}</span>{" "}
              <span className="text-muted-foreground">
                {formatActivityMessage(
                  activity.action,
                  activity.metadata,
                  activity.projectName,
                )}
              </span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {formatRelativeTime(activity.createdAt)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
