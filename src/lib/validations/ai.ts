import { z } from "zod";

export const generatePrioritySuggestionSchema = z.object({
  title: z.string().min(3).max(500),
  description: z.string().max(2000).optional(),
});

export const streamDescriptionRequestSchema = z.object({
  title: z
    .string()
    .min(3, "Title must be at least 3 characters")
    .max(500, "Title is too long"),
  projectName: z.string().optional(),
  context: z.string().max(500, "Context is too long").optional(),
  workspaceSlug: z.string().min(1),
});

export type StreamDescriptionRequest = z.infer<
  typeof streamDescriptionRequestSchema
>;

export const generateTaskBreakdownSchema = z.object({
  title: z.string().min(3).max(500),
  description: z.string().max(2000).optional(),
  projectName: z.string().optional(),
});

export type GenerateTaskBreakdownInput = z.infer<
  typeof generateTaskBreakdownSchema
>;

export const copilotChatRequestSchema = z.object({
  workspaceSlug: z.string().min(1),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z
          .string()
          .min(1, "Message cannot be empty")
          .max(2000, "Message cannot exceed 2000 characters"),
      }),
    )
    .min(1, "Message is required")
    .max(10, "Conversation is too long")
    .refine((messages) => messages[messages.length - 1].role === "user", {
      message: "The last message must be from the user",
    }),
});

export type CopilotChatRequest = z.infer<typeof copilotChatRequestSchema>;

const copilotObjectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

export const proposeActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("task_status"),
    taskId: copilotObjectId,
    status: z.enum(["todo", "in-progress", "in-review", "done"]),
  }),
  z.object({
    type: z.literal("task_assign"),
    taskId: copilotObjectId,
    assigneeId: copilotObjectId,
  }),
  z.object({
    type: z.literal("task_create"),
    projectId: copilotObjectId,
    title: z.string().min(1, "Title is required").max(500, "Title is too long"),
    description: z.string().max(5000).optional(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  }),
]);

export type ProposeActionInput = z.infer<typeof proposeActionSchema>;
