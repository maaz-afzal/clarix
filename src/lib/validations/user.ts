import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long")
    .trim(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const EMAIL_NOTIFICATION_TYPES = [
  "assignment",
  "comment",
  "mention",
  "invitation",
  "due_date",
] as const;

export type EmailNotificationType = (typeof EMAIL_NOTIFICATION_TYPES)[number];

export const updateEmailNotificationsSchema = z.object({
  type: z.enum(EMAIL_NOTIFICATION_TYPES),
  enabled: z.boolean(),
});

export type UpdateEmailNotificationsInput = z.infer<
  typeof updateEmailNotificationsSchema
>;
