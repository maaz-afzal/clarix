import { z } from "zod";

export const LABEL_COLORS = [
  "#6366f1",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
] as const;

export type LabelColor = (typeof LABEL_COLORS)[number];

export const createLabelSchema = z.object({
  name: z
    .string()
    .min(1, "Label name is required")
    .max(30, "Label name cannot exceed 30 characters")
    .trim(),
  color: z.enum(LABEL_COLORS, { message: "Valid color is required" }),
});

export type CreateLabelInput = z.infer<typeof createLabelSchema>;

export const updateLabelSchema = z
  .object({
    name: z
      .string()
      .min(1, "Label name is required")
      .max(30, "Label name cannot exceed 30 characters")
      .trim()
      .optional(),
    color: z
      .enum(LABEL_COLORS, { message: "Valid color is required" })
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.color !== undefined, {
    message: "Nothing to update",
  });

export type UpdateLabelInput = z.infer<typeof updateLabelSchema>;
