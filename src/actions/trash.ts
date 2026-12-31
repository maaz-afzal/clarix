"use server";

import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import Project from "@/models/Project";
import { verifyPermission } from "@/lib/authorization";
import { deleteTasksWithRelated } from "@/lib/cascade";
import { safeAction } from "@/lib/errors";
import mongoose from "mongoose";

interface TrashActionResult {
  success: boolean;
  error?: string;
}

export async function emptyTrash(
  workspaceSlug: string,
): Promise<TrashActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "project_delete",
    );

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const trashedProjectIds = await Project.find({
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      })
        .select("_id")
        .lean()
        .then((projects) => projects.map((p) => p._id));

      await deleteTasksWithRelated({
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      });

      if (trashedProjectIds.length > 0) {
        await Project.deleteMany({
          _id: { $in: trashedProjectIds },
          workspaceId: workspaceObjectId,
        });
      }

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/dashboard`);
      revalidatePath(`/${workspaceSlug}/my-tasks`);
      revalidatePath(`/${workspaceSlug}/activity`);
      revalidatePath(`/${workspaceSlug}/trash`);

      return { success: true };
    } catch (error) {
      console.error("Empty trash error:", error);
      return { success: false, error: "Could not empty Trash" };
    }
  });
}
