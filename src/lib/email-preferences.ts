import {
  EMAIL_NOTIFICATION_TYPES,
  type EmailNotificationType,
} from "@/lib/validations/user";

export function isEmailNotificationEnabled(
  preference: unknown,
  type: EmailNotificationType | "due_date",
): boolean {
  if (typeof preference === "boolean") return preference;

  if (preference && typeof preference === "object") {
    const value = (preference as Record<string, unknown>)[type];
    if (typeof value === "boolean") return value;
  }

  return true;
}

export function normalizeEmailPreferences(
  preference: unknown,
): Record<EmailNotificationType, boolean> {
  return Object.fromEntries(
    EMAIL_NOTIFICATION_TYPES.map((type) => [
      type,
      isEmailNotificationEnabled(preference, type),
    ]),
  ) as Record<EmailNotificationType, boolean>;
}
