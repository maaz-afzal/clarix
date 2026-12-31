"use server";

import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import Project from "@/models/Project";
import Task from "@/models/Task";
import { verifyPermission } from "@/lib/authorization";
import { deleteTasksWithRelated } from "@/lib/cascade";
import { safeAction } from "@/lib/errors";
import { scheduleProjectBroadcast } from "@/lib/pusher";
import mongoose from "mongoose";

interface TrashActionResult {
  success: boolean;
  error?: string;
  restoredProjects?: number;
  restoredTasks?: number;
}

function revalidateTrashPaths(workspaceSlug: string) {
  revalidatePath(`/${workspaceSlug}/projects`);
  revalidatePath(`/${workspaceSlug}/dashboard`);
  revalidatePath(`/${workspaceSlug}/my-tasks`);
  revalidatePath(`/${workspaceSlug}/activity`);
  revalidatePath(`/${workspaceSlug}/trash`);
}

export async function restoreAllTrash(
  workspaceSlug: string,
): Promise<TrashActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "task_delete",
    );

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const [trashedProjects, trashedTasks, existingProjects] =
        await Promise.all([
          Project.find({
            workspaceId: workspaceObjectId,
            deletedAt: { $ne: null },
          })
            .select("_id")
            .lean(),
          Task.find({
            workspaceId: workspaceObjectId,
            deletedAt: { $ne: null },
          })
            .select("_id projectId")
            .lean(),
          Project.find({ workspaceId: workspaceObjectId })
            .select("_id")
            .lean(),
        ]);

      const restoredProjectIds = trashedProjects.map((project) => project._id);
      const existingProjectIds = new Set(
        existingProjects.map((project) => project._id.toString()),
      );
      const restorableTasks = trashedTasks.filter((task) =>
        existingProjectIds.has(task.projectId.toString()),
      );
      const restorableTaskIds = restorableTasks.map((task) => task._id);

      if (restoredProjectIds.length > 0) {
        await Project.updateMany(
          {
            _id: { $in: restoredProjectIds },
            workspaceId: workspaceObjectId,
          },
          { $set: { deletedAt: null, status: "active" } },
        );
      }

      let restoredTasks = 0;
      if (restorableTaskIds.length > 0) {
        const taskResult = await Task.updateMany(
          {
            _id: { $in: restorableTaskIds },
            workspaceId: workspaceObjectId,
            deletedAt: { $ne: null },
          },
          { $set: { deletedAt: null, deletedWithProject: null } },
        );
        restoredTasks = taskResult.modifiedCount ?? 0;
      }

      const affectedProjectIds = new Set([
        ...restoredProjectIds.map((id) => id.toString()),
        ...restorableTasks.map((task) => task.projectId.toString()),
      ]);

      revalidateTrashPaths(workspaceSlug);
      for (const projectId of affectedProjectIds) {
        revalidatePath(`/${workspaceSlug}/projects/${projectId}`, "layout");
        scheduleProjectBroadcast(projectId);
      }

      return {
        success: true,
        restoredProjects: restoredProjectIds.length,
        restoredTasks,
      };
    } catch (error) {
      console.error("Restore all trash error:", error);
      return { success: false, error: "Could not restore Trash" };
    }
  });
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

      revalidateTrashPaths(workspaceSlug);

      return { success: true };
    } catch (error) {
      console.error("Empty trash error:", error);
      return { success: false, error: "Could not empty Trash" };
    }
  });
}
