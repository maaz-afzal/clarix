import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long")
    .trim(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateEmailNotificationsSchema = z.object({
  enabled: z.boolean(),
});

export type UpdateEmailNotificationsInput = z.infer<
  typeof updateEmailNotificationsSchema
>;
