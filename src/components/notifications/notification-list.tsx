"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import toast from "react-hot-toast";
import { cn, formatRelativeTime } from "@/lib/utils";
import { markNotificationRead, markAllRead } from "@/actions/notification";
import type { NotificationItem } from "@/lib/dal/notifications";
import type { INotification } from "@/models/Notification";
import EmptyState from "@/components/shared/empty-state";

const NOTIFICATION_ICONS: Record<string, string> = {
  assignment: "📋",
  comment: "💬",
  invitation: "✉️",
  mention: "@",
  due_date: "📅",
};

// Groups ka order fix hai (random Map iteration order pe depend nahi karta).
const GROUP_ORDER = [
  "assignment",
  "mention",
  "comment",
  "invitation",
  "due_date",
] as const;

const GROUP_LABELS: Record<string, string> = {
  assignment: "Assignments",
  mention: "Mentions",
  comment: "Comments",
  invitation: "Invitations",
  due_date: "Due dates",
};

interface NotificationListProps {
  notifications: NotificationItem[];
  workspaceSlug: string;
  workspaceId: string;
}

export default function NotificationList({
  notifications,
  workspaceSlug,
  workspaceId,
}: NotificationListProps) {
  const [isPending, startTransition] = useTransition();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  function handleMarkRead(notificationId: string) {
    startTransition(async () => {
      await markNotificationRead(workspaceSlug, notificationId);
    });
  }

  function handleMarkAllRead(type?: INotification["type"]) {
    startTransition(async () => {
      const result = await markAllRead(workspaceSlug, workspaceId, type);
      if (!result.success) toast.error("Could not mark as read");
    });
  }

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="No notifications"
        description="When there's activity, it will show up here."
      />
    );
  }

  // Fixed order ke groups pehle, phir koi bhi anjaan type "Other" mein.
  const knownTypes = new Set<string>(GROUP_ORDER);
  const groupTypes: (INotification["type"] | "other")[] = [
    ...GROUP_ORDER.filter((type) =>
      notifications.some((n) => n.type === type),
    ),
    ...(notifications.some((n) => !knownTypes.has(n.type))
      ? (["other"] as const)
      : []),
  ];

  return (
    <div className="space-y-6">
      {unreadCount > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{unreadCount} unread</p>
          <button
            onClick={() => handleMarkAllRead()}
            disabled={isPending}
            className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 disabled:opacity-50"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all as read
          </button>
        </div>
      )}

      {groupTypes.map((groupType) => {
        const groupNotifications = notifications.filter((n) =>
          groupType === "other" ? !knownTypes.has(n.type) : n.type === groupType,
        );
        const groupUnreadCount = groupNotifications.filter(
          (n) => !n.isRead,
        ).length;

        return (
          <div key={groupType} className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {GROUP_LABELS[groupType] ?? "Other"} ({groupNotifications.length})
              </h2>
              {groupUnreadCount > 0 && (
                <button
                  onClick={() =>
                    handleMarkAllRead(groupType === "other" ? undefined : groupType)
                  }
                  disabled={isPending}
                  className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  Mark read
                </button>
              )}
            </div>

            {groupNotifications.map((notification) => {
              const icon = NOTIFICATION_ICONS[notification.type] ?? "🔔";

              const content = (
                <div
                  className={cn(
                    "flex items-start gap-3 p-3 rounded-lg border transition-colors",
                    !notification.isRead
                      ? "bg-primary/5 border-primary/20"
                      : "bg-card border-border",
                    notification.link && "cursor-pointer hover:bg-accent",
                  )}
                >
                  <span className="text-lg shrink-0 mt-0.5">{icon}</span>
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-sm",
                        !notification.isRead && "font-medium",
                      )}
                    >
                      {notification.message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatRelativeTime(notification.createdAt)}
                    </p>
                  </div>
                  {!notification.isRead && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleMarkRead(notification._id);
                      }}
                      disabled={isPending}
                      className="text-xs text-muted-foreground hover:text-foreground shrink-0 mt-1 disabled:opacity-50"
                      title="Mark as read"
                    >
                      ✕
                    </button>
                  )}
                </div>
              );

              if (notification.link) {
                return (
                  <Link
                    key={notification._id}
                    href={notification.link}
                    onClick={() =>
                      !notification.isRead && handleMarkRead(notification._id)
                    }
                  >
                    {content}
                  </Link>
                );
              }

              return <div key={notification._id}>{content}</div>;
            })}
          </div>
        );
      })}
    </div>
  );
}
