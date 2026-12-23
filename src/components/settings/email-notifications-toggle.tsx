"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Switch } from "@/components/ui/switch";
import { updateEmailNotificationPreference } from "@/actions/user";
import {
  EMAIL_NOTIFICATION_TYPES,
  type EmailNotificationType,
} from "@/lib/validations/user";

interface EmailNotificationsToggleProps {
  initialPreferences: Record<EmailNotificationType, boolean>;
}

const LABELS: Record<
  EmailNotificationType,
  { title: string; description: string }
> = {
  assignment: {
    title: "Task assignments",
    description: "When you're assigned to a task.",
  },
  comment: {
    title: "Comments",
    description: "When someone comments on a task you're assigned to.",
  },
  mention: {
    title: "Mentions",
    description: "When someone @mentions you in a comment.",
  },
  invitation: {
    title: "Workspace invites",
    description: "When you're invited to a workspace.",
  },
  due_date: {
    title: "Due date reminders",
    description:
      "When a task you're assigned to is due soon or becomes overdue.",
  },
};

export default function EmailNotificationsToggle({
  initialPreferences,
}: EmailNotificationsToggleProps) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const [pendingType, setPendingType] = useState<EmailNotificationType | null>(
    null,
  );

  function handleChange(type: EmailNotificationType, checked: boolean) {
    setPreferences((prev) => ({ ...prev, [type]: checked }));
    setPendingType(type);

    updateEmailNotificationPreference({ type, enabled: checked })
      .then((result) => {
        if (!result.success) {
          setPreferences((prev) => ({ ...prev, [type]: !checked }));
          toast.error(result.error || "Failed to update preference");
          return;
        }
        toast.success(
          checked
            ? `${LABELS[type].title} emails turned on`
            : `${LABELS[type].title} emails turned off`,
        );
      })
      .finally(() => setPendingType(null));
  }

  return (
    <div className="rounded-xl border bg-card divide-y">
      <div className="p-6 pb-4">
        <p className="text-sm font-medium">Email notifications</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose what you get emailed about.
        </p>
      </div>
      {EMAIL_NOTIFICATION_TYPES.map((type) => (
        <div
          key={type}
          className="flex items-center justify-between gap-4 p-6 pt-4"
        >
          <div>
            <p className="text-sm font-medium">{LABELS[type].title}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {LABELS[type].description}
            </p>
          </div>
          <Switch
            checked={preferences[type]}
            onCheckedChange={(checked) => handleChange(type, checked)}
            disabled={pendingType === type}
            aria-label={`Toggle ${LABELS[type].title} email notifications`}
          />
        </div>
      ))}
    </div>
  );
}
