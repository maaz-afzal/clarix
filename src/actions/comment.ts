"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { verifyPermission, verifyWorkspaceMember } from "@/lib/authorization";
import { createCommentSchema } from "@/lib/validations/task";
import mongoose from "mongoose";
import Comment from "@/models/Comment";
import { deleteCommentWithAttachments } from "@/lib/cascade";
import { createNotification } from "@/lib/notifications";
import { getWorkspaceMembers } from "@/lib/dal/members";
import { parseMentions } from "@/lib/mentions";
import { logActivity } from "@/lib/activity-log";
import { safeAction, ERROR_MESSAGES } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  findTaskInWorkspace,
  findCommentInWorkspace,
} from "@/lib/resource-access";

interface CommentResult {
  success: boolean;
  error?: string;
  commentId?: string;
}

export async function addComment(
  workspaceSlug: string,
  taskId: string,
  data: { content: string },
): Promise<CommentResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "comment_create",
    );

    const rateLimit = checkRateLimit(`comment:${userId}`, 20, 5 * 60 * 1000);
    if (!rateLimit.allowed) {
      return { success: false, error: ERROR_MESSAGES.RATE_LIMITED };
    }

    const result = createCommentSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const task = await findTaskInWorkspace(taskId, membership.workspaceId);
    if (!task) throw new Error("NOT_FOUND");

    try {
      const session = await auth();
      const commenterName = session?.user?.name ?? "A user";

      const comment = await Comment.create({
        taskId: task._id,
        userId: new mongoose.Types.ObjectId(userId),
        content: result.data.content,
      });

      if (task.assigneeId && task.assigneeId.toString() !== userId) {
        await createNotification({
          userId: task.assigneeId.toString(),
          workspaceId: task.workspaceId.toString(),
          type: "comment",
          message: `${commenterName} commented on your task: "${task.title}"`,
          link: `/${workspaceSlug}/projects/${task.projectId.toString()}/tasks/${task._id.toString()}`,
        });
      }

      const members = await getWorkspaceMembers(membership.workspaceId);
      const mentionedUserIds = parseMentions(
        result.data.content,
        members.map((m) => ({ userId: m.userId, name: m.user.name })),
      );

      for (const mentionedUserId of mentionedUserIds) {
        if (mentionedUserId === userId) continue;
        if (task.assigneeId && mentionedUserId === task.assigneeId.toString()) {
          continue;
        }

        await createNotification({
          userId: mentionedUserId,
          workspaceId: task.workspaceId.toString(),
          type: "mention",
          message: `${commenterName} mentioned you in a comment on "${task.title}"`,
          link: `/${workspaceSlug}/projects/${task.projectId.toString()}/tasks/${task._id.toString()}`,
        });
      }

      await logActivity(
        membership.workspaceId,
        task.projectId.toString(),
        task._id.toString(),
        userId,
        "comment_added",
        { taskTitle: task.title },
      );

      revalidatePath(
        `/${workspaceSlug}/projects/${task.projectId.toString()}`,
        "layout",
      );

      return { success: true, commentId: comment._id.toString() };
    } catch (error) {
      console.error("Comment error:", error);
      return { success: false, error: "Comment not added" };
    }
  });
}

export async function deleteComment(
  workspaceSlug: string,
  commentId: string,
): Promise<CommentResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyWorkspaceMember(workspaceSlug);

    const found = await findCommentInWorkspace(
      commentId,
      membership.workspaceId,
    );
    if (!found) throw new Error("NOT_FOUND");

    const isOwner = found.comment.userId.toString() === userId;
    const isAdmin = ["owner", "admin"].includes(membership.role);

    if (!isOwner && !isAdmin) {
      return { success: false, error: "You are not the owner of this comment" };
    }

    try {
      await deleteCommentWithAttachments(found.comment._id);

      revalidatePath(
        `/${workspaceSlug}/projects/${found.task.projectId.toString()}`,
        "layout",
      );

      return { success: true };
    } catch (error) {
      console.error("Delete comment error:", error);
      return { success: false, error: "Comment not deleted" };
    }
  });
}
