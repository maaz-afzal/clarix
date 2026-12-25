"use server";

import connectDB from "@/lib/db";
import SavedFilter from "@/models/SavedFilter";
import Label from "@/models/Label";
import WorkspaceMember from "@/models/WorkspaceMember";
import { verifyWorkspaceMember } from "@/lib/authorization";
import {
  saveTaskFilterSchema,
  type SaveTaskFilterInput,
} from "@/lib/validations/task";
import mongoose from "mongoose";
import { safeAction } from "@/lib/errors";

interface SavedFilterActionResult {
  success: boolean;
  error?: string;
}

export async function saveTaskFilter(
  workspaceSlug: string,
  data: SaveTaskFilterInput,
): Promise<SavedFilterActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyWorkspaceMember(workspaceSlug);

    const result = saveTaskFilterSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const {
      name,
      status,
      priority,
      assigneeId,
      labelId,
      dueDate,
      sortBy,
      sortOrder,
    } = result.data;

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );
      const userObjectId = new mongoose.Types.ObjectId(userId);

      if (labelId) {
        const labelExists = await Label.exists({
          _id: new mongoose.Types.ObjectId(labelId),
          workspaceId: workspaceObjectId,
        });

        if (!labelExists) {
          return {
            success: false,
            error: "Label must belong to this workspace",
          };
        }
      }

      if (assigneeId) {
        const member = await WorkspaceMember.exists({
          workspaceId: workspaceObjectId,
          userId: new mongoose.Types.ObjectId(assigneeId),
        });
        if (!member) {
          return {
            success: false,
            error: "Assignee must be a member of this workspace",
          };
        }
      }

      const existing = await SavedFilter.findOne({
        workspaceId: workspaceObjectId,
        userId: userObjectId,
        name,
      });

      if (existing) {
        return {
          success: false,
          error: "A view with this name already exists",
        };
      }

      await SavedFilter.create({
        workspaceId: workspaceObjectId,
        userId: userObjectId,
        name,
        status,
        priority,
        assigneeId: assigneeId
          ? new mongoose.Types.ObjectId(assigneeId)
          : undefined,
        labelId: labelId
          ? new mongoose.Types.ObjectId(labelId)
          : undefined,
        dueDate,
        sortBy,
        sortOrder,
      });

      return { success: true };
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        return {
          success: false,
          error: "A view with this name already exists",
        };
      }
      console.error("Save task filter error:", error);
      return { success: false, error: "Could not save view" };
    }
  });
}

export async function deleteTaskFilter(
  workspaceSlug: string,
  filterId: string,
): Promise<SavedFilterActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyWorkspaceMember(workspaceSlug);

    if (!mongoose.isValidObjectId(filterId)) {
      return { success: false, error: "View not found" };
    }

    try {
      await connectDB();

      const deleted = await SavedFilter.findOneAndDelete({
        _id: new mongoose.Types.ObjectId(filterId),
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        userId: new mongoose.Types.ObjectId(userId),
      });

      if (!deleted) {
        return { success: false, error: "View not found" };
      }

      return { success: true };
    } catch (error) {
      console.error("Delete task filter error:", error);
      return { success: false, error: "Could not delete view" };
    }
  });
}
