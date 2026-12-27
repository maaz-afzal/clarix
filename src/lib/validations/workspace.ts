import { z } from "zod";
import { hasUsableSlug } from "@/lib/workspace-slug";
import { TEMPLATE_IDS } from "@/lib/starter-templates";

export const WORKSPACE_COLORS = [
  "#5e3f8f",
  "#6366f1",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
] as const;

export const WORKSPACE_NAME_TAKEN = "This workspace name is already taken.";

export const workspaceNameSchema = z
  .string()
  .trim()
  .min(2, "Workspace name must be at least 2 characters")
  .max(50, "Workspace name cannot exceed 50 characters")
  .refine(
    hasUsableSlug,
    "Include at least 2 English letters or numbers, they are used in the URL",
  );

export const createWorkspaceSchema = z.object({
  name: workspaceNameSchema,
  color: z.enum(WORKSPACE_COLORS).optional(),
  template: z.enum(TEMPLATE_IDS).optional(),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;


export const DEFAULT_WORKSPACE_COLOR = "#6366f1";

export type WorkspaceColor = (typeof WORKSPACE_COLORS)[number];

export const updateWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(50, "Workspace name cannot exceed 50 characters")
    .optional(),
  description: z
    .string()
    .max(500, "Description cannot exceed 500 characters")
    .trim()
    .optional()
    .or(z.literal("")),
  color: z
    .enum(WORKSPACE_COLORS, { message: "Valid color is required" })
    .optional(),
});

export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
