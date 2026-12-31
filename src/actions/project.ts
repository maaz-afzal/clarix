"use server";

import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import Project from "@/models/Project";
import Task from "@/models/Task";
import { verifyPermission } from "@/lib/authorization";
import {
  createProjectSchema,
  updateProjectSchema,
  type CreateProjectInput,
  type UpdateProjectInput,
} from "@/lib/validations/project";
import mongoose from "mongoose";
import { safeAction } from "@/lib/errors";
import { deleteTasksWithRelated } from "@/lib/cascade";
import { scheduleProjectBroadcast } from "@/lib/pusher";

interface ActionResult {
  success: boolean;
  error?: string;
  projectId?: string;
}

export async function createProject(
  workspaceSlug: string,
  data: CreateProjectInput,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "project_create",
    );

    const result = createProjectSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    try {
      await connectDB();

      const project = await Project.create({
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        name: result.data.name,
        description: result.data.description,
        color: result.data.color,
        createdBy: new mongoose.Types.ObjectId(userId),
      });

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/dashboard`);

      return { success: true, projectId: project._id.toString() };
    } catch (error) {
      console.error("Project create error:", error);
      return { success: false, error: "Failed to create project" };
    }
  });
}

export async function updateProject(
  workspaceSlug: string,
  projectId: string,
  data: UpdateProjectInput,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "project_update",
    );

    if (!mongoose.isValidObjectId(projectId)) {
      return { success: false, error: "Project not found or access denied" };
    }

    const result = updateProjectSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    try {
      await connectDB();

      const project = await Project.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(projectId),
          workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
          deletedAt: null,
        },
        { $set: result.data },
        { new: true },
      );

      if (!project) {
        return { success: false, error: "Project not found or access denied" };
      }

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/projects/${projectId}`);
      revalidatePath(`/${workspaceSlug}/dashboard`);
      revalidatePath(`/${workspaceSlug}/my-tasks`);

      return { success: true };
    } catch (error) {
      console.error("Project update error:", error);
      return { success: false, error: "Failed to update project" };
    }
  });
}

export async function archiveProject(
  workspaceSlug: string,
  projectId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "project_update",
    );

    if (!mongoose.isValidObjectId(projectId)) {
      return { success: false, error: "Project not found or access denied" };
    }

    try {
      await connectDB();

      const project = await Project.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(projectId),
          workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
          deletedAt: null,
        },
        { status: "archived" },
        { new: true },
      );

      if (!project) {
        return { success: false, error: "Project not found or access denied" };
      }

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/dashboard`);
      revalidatePath(`/${workspaceSlug}/my-tasks`);

      return { success: true };
    } catch (error) {
      console.error("Archive error:", error);
      return { success: false, error: "Failed to archive project" };
    }
  });
}

export async function restoreProject(
  workspaceSlug: string,
  projectId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "project_update",
    );

    if (!mongoose.isValidObjectId(projectId)) {
      return { success: false, error: "Project not found or access denied" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );
      const projectObjectId = new mongoose.Types.ObjectId(projectId);

      const project = await Project.findOne({
        _id: projectObjectId,
        workspaceId: workspaceObjectId,
      });

      if (!project) {
        return { success: false, error: "Project not found or access denied" };
      }

      if (project.deletedAt) {
        await Project.updateOne(
          { _id: project._id, workspaceId: workspaceObjectId },
          { $set: { deletedAt: null, status: "active" } },
        );

        await Task.updateMany(
          {
            projectId: project._id,
            workspaceId: workspaceObjectId,
            deletedWithProject: project._id,
          },
          { $set: { deletedAt: null, deletedWithProject: null } },
        );
      } else if (project.status === "archived") {
        await Project.updateOne(
          { _id: project._id, workspaceId: workspaceObjectId },
          { $set: { status: "active" } },
        );
      }

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/projects/${projectId}`);
      revalidatePath(`/${workspaceSlug}/dashboard`);
      revalidatePath(`/${workspaceSlug}/my-tasks`);
      revalidatePath(`/${workspaceSlug}/trash`);
      scheduleProjectBroadcast(projectId);

      return { success: true };
    } catch (error) {
      console.error("Restore error:", error);
      return { success: false, error: "Failed to restore project" };
    }
  });
}

export async function deleteProject(
  workspaceSlug: string,
  projectId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "project_delete",
    );

    if (!mongoose.isValidObjectId(projectId)) {
      return { success: false, error: "Project not found or access denied" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );
      const projectObjectId = new mongoose.Types.ObjectId(projectId);

      const project = await Project.findOne({
        _id: projectObjectId,
        workspaceId: workspaceObjectId,
        deletedAt: null,
      });

      if (!project) {
        return { success: false, error: "Project not found or access denied" };
      }

      const deletedAt = new Date();

      await Project.updateOne(
        { _id: projectObjectId },
        { $set: { deletedAt } },
      );

      await Task.updateMany(
        {
          projectId: projectObjectId,
          workspaceId: workspaceObjectId,
          deletedAt: null,
        },
        { $set: { deletedAt, deletedWithProject: projectObjectId } },
      );

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/projects/${projectId}`, "layout");
      revalidatePath(`/${workspaceSlug}/dashboard`);
      revalidatePath(`/${workspaceSlug}/my-tasks`);
      revalidatePath(`/${workspaceSlug}/activity`);
      revalidatePath(`/${workspaceSlug}/trash`);

      return { success: true };
    } catch (error) {
      console.error("Delete error:", error);
      return { success: false, error: "Failed to delete project" };
    }
  });
}

export async function permanentlyDeleteProject(
  workspaceSlug: string,
  projectId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "project_delete",
    );

    if (!mongoose.isValidObjectId(projectId)) {
      return { success: false, error: "Project not found in Trash" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );
      const projectObjectId = new mongoose.Types.ObjectId(projectId);

      const project = await Project.findOne({
        _id: projectObjectId,
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      });

      if (!project) {
        return { success: false, error: "Project not found in Trash" };
      }

      await deleteTasksWithRelated({
        projectId: projectObjectId,
        workspaceId: workspaceObjectId,
      });

      await Project.deleteOne({
        _id: projectObjectId,
        workspaceId: workspaceObjectId,
      });

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/projects/${projectId}`, "layout");
      revalidatePath(`/${workspaceSlug}/dashboard`);
      revalidatePath(`/${workspaceSlug}/my-tasks`);
      revalidatePath(`/${workspaceSlug}/activity`);
      revalidatePath(`/${workspaceSlug}/trash`);

      return { success: true };
    } catch (error) {
      console.error("Permanent delete error:", error);
      return { success: false, error: "Failed to permanently delete project" };
    }
  });
}
