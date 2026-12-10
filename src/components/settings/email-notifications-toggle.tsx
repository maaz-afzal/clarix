"use client";

import { useState, useTransition } from "react";
import toast from "react-hot-toast";
import { Switch } from "@/components/ui/switch";
import { updateEmailNotificationPreference } from "@/actions/user";

interface EmailNotificationsToggleProps {
  initialEnabled: boolean;
}

export default function EmailNotificationsToggle({
  initialEnabled,
}: EmailNotificationsToggleProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [isPending, startTransition] = useTransition();

  function handleChange(checked: boolean) {
    setEnabled(checked);
    startTransition(async () => {
      const result = await updateEmailNotificationPreference({
        enabled: checked,
      });

      if (!result.success) {
        setEnabled(!checked);
        toast.error(result.error || "Failed to update preference");
        return;
      }

      toast.success(
        checked
          ? "Email notifications turned on"
          : "Email notifications turned off",
      );
    });
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border bg-card p-6">
      <div>
        <p className="text-sm font-medium">Email notifications</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Get an email when you&apos;re assigned a task, mentioned, or someone
          comments on your task.
        </p>
      </div>
      <Switch
        checked={enabled}
        onCheckedChange={handleChange}
        disabled={isPending}
        aria-label="Toggle email notifications"
      />
    </div>
  );
}
