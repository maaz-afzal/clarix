"use server";

import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import Workspace from "@/models/Workspace";
import WorkspaceMember from "@/models/WorkspaceMember";
import { requireAuth, verifyPermission } from "@/lib/authorization";
import { generateSlug } from "@/lib/utils";
import {
  CreateWorkspaceInput,
  createWorkspaceSchema,
  WORKSPACE_NAME_TAKEN,
  workspaceNameSchema,
  UpdateWorkspaceInput,
  updateWorkspaceSchema,
} from "@/lib/validations/workspace";
import Task from "@/models/Task";
import Project from "@/models/Project";
import Activity from "@/models/Activity";
import Notification from "@/models/Notification";
import Invitation from "@/models/Invitation";
import Comment from "@/models/Comment";
import Attachment from "@/models/Attachment";
import Label from "@/models/Label";
import SavedFilter from "@/models/SavedFilter";
import ProjectTemplate from "@/models/ProjectTemplate";
import { Types } from "mongoose";
import { safeAction } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { deleteFile, workspaceLogoPublicId } from "@/lib/cloudinary";
import {
  isWorkspaceNameTaken,
  suggestWorkspaceNames,
} from "@/lib/dal/workspace-name";
import { seedSampleProject } from "@/lib/sample-project";
import { purgeExpiredTrashForWorkspace } from "@/lib/trash-purge";
import type { TrashRetentionDays } from "@/lib/trash-retention";

interface CreateWorkspaceResult {
  success: boolean;
  error?: string;
  slug?: string;
  suggestions?: string[];
}

interface CheckNameResult {
  success: boolean;
  error?: string;
  available?: boolean;
  suggestions?: string[];
}

async function nameTakenResult(name: string): Promise<CreateWorkspaceResult> {
  return {
    success: false,
    error: WORKSPACE_NAME_TAKEN,
    suggestions: await suggestWorkspaceNames(name),
  };
}

/** Live check while typing. createWorkspace checks again before saving. */
export async function checkWorkspaceName(
  name: string,
): Promise<CheckNameResult> {
  return safeAction(async (): Promise<CheckNameResult> => {
    const user = await requireAuth();

    const limit = checkRateLimit(`workspace-name:${user.id}`, 60, 60 * 1000);
    if (!limit.allowed) {
      return {
        success: false,
        error: "Too many checks. Please wait a moment.",
      };
    }

    const result = workspaceNameSchema.safeParse(name);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    await connectDB();

    if (await isWorkspaceNameTaken(result.data)) {
      return {
        success: true,
        available: false,
        suggestions: await suggestWorkspaceNames(result.data),
      };
    }

    return { success: true, available: true };
  });
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

interface UpdateWorkspaceResult {
  success: boolean;
  error?: string;
}

export async function createWorkspace(
  input: CreateWorkspaceInput,
): Promise<CreateWorkspaceResult> {
  return safeAction(async () => {
    const user = await requireAuth();
    const result = createWorkspaceSchema.safeParse(input);

    if (!result.success) {
      return {
        success: false,
        error: result.error.issues[0].message,
      };
    }

    const { name, color, template } = result.data;

    try {
      await connectDB();

      if (await isWorkspaceNameTaken(name)) {
        return nameTakenResult(name);
      }

      const workspace = await Workspace.create({
        name,
        slug: generateSlug(name),
        ownerId: user.id,
        ...(color && { color }),
      });

      try {
        await WorkspaceMember.create({
          workspaceId: workspace._id,
          userId: user.id,
          role: "owner",
        });
      } catch (error) {
        await Workspace.deleteOne({ _id: workspace._id });
        throw error;
      }

      if (template && template !== "blank") {
        try {
          await seedSampleProject({
            workspaceId: workspace._id.toString(),
            userId: user.id,
            template,
            color,
          });
        } catch (error) {
          console.error("Sample project seeding error:", error);
        }
      }

      return { success: true, slug: workspace.slug };
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return nameTakenResult(name);
      }

      console.error("Workspace create error:", error);
      return {
        success: false,
        error: "Could not create workspace. Please try again.",
      };
    }
  });
}

export async function updateWorkspace(
  workspaceSlug: string,
  input: UpdateWorkspaceInput,
): Promise<UpdateWorkspaceResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "workspace_update",
    );

    const { name, description, color, trashRetentionDays } = input;

    const result = updateWorkspaceSchema.safeParse({
      name: name !== null ? name : undefined,
      description: description !== null ? description : undefined,
      color,
      trashRetentionDays,
    });

    if (!result.success) {
      return {
        success: false,
        error: result.error.issues[0].message,
      };
    }

    const updateData: {
      name?: string;
      description?: string;
      color?: string;
      trashRetentionDays?: TrashRetentionDays;
    } = {};

    if (result.data.name !== undefined) updateData.name = result.data.name;

    if (result.data.description !== undefined)
      updateData.description = result.data.description;

    if (result.data.color !== undefined) updateData.color = result.data.color;

    if (result.data.trashRetentionDays !== undefined)
      updateData.trashRetentionDays = result.data.trashRetentionDays;

    try {
      await connectDB();

      if (updateData.name !== undefined) {
        const current = await Workspace.findOne({ slug: workspaceSlug })
          .select("name")
          .lean();
        const renamed =
          current?.name.toLowerCase() !== updateData.name.toLowerCase();

        if (
          renamed &&
          (await isWorkspaceNameTaken(updateData.name, workspaceSlug))
        ) {
          return { success: false, error: WORKSPACE_NAME_TAKEN };
        }
      }

      const workspace = await Workspace.findOneAndUpdate(
        { slug: workspaceSlug },
        { $set: updateData },
        { new: true },
      );

      if (!workspace) {
        return {
          success: false,
          error: "Workspace not found.",
        };
      }

      if (updateData.trashRetentionDays !== undefined) {
        await purgeExpiredTrashForWorkspace(membership.workspaceId);
        revalidatePath(`/${workspaceSlug}/trash`);
      }

      revalidatePath(`/${workspaceSlug}`, "layout");

      return {
        success: true,
      };
    } catch (error) {
      console.error("Workspace update error:", error);

      return {
        success: false,
        error: "Could not update workspace. Please try again.",
      };
    }
  });
}

export async function removeWorkspaceLogo(
  workspaceSlug: string,
): Promise<UpdateWorkspaceResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "workspace_update",
    );

    try {
      await connectDB();

      const workspace = await Workspace.findOne({ slug: workspaceSlug })
        .select("logo")
        .lean();

      if (!workspace) {
        return { success: false, error: "Workspace not found." };
      }

      if (workspace.logo) {
        await deleteFile(
          workspaceLogoPublicId(membership.workspaceId),
          "image",
        );
      }

      await Workspace.updateOne(
        { _id: workspace._id },
        { $set: { logo: null } },
      );

      revalidatePath(`/${workspaceSlug}`, "layout");
      revalidatePath(`/${workspaceSlug}/settings`);

      return { success: true };
    } catch (error) {
      console.error("Workspace logo removal error:", error);
      return { success: false, error: "Failed to remove workspace logo" };
    }
  });
}

export async function deleteWorkspace(
  workspaceSlug: string,
): Promise<{ success: boolean; error?: string }> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "workspace_delete",
    );

    if (membership.role !== "owner") {
      return {
        success: false,
        error: "Only the workspace owner can delete it",
      };
    }

    try {
      await connectDB();

      const workspaceObjectId = new Types.ObjectId(membership.workspaceId);

      const workspace = await Workspace.findOne({ slug: workspaceSlug })
        .select("logo")
        .lean();

      if (workspace?.logo) {
        try {
          await deleteFile(
            workspaceLogoPublicId(workspaceObjectId.toString()),
            "image",
          );
        } catch (error) {
          console.error(
            "Failed to delete workspace logo from Cloudinary:",
            error,
          );
        }
      }

      const tasks = await Task.find({ workspaceId: workspaceObjectId })
        .select("_id")
        .lean();

      const taskIds = tasks.map((t) => t._id);

      if (taskIds.length > 0) {
        await Promise.all([
          Comment.deleteMany({ taskId: { $in: taskIds } }),
          Activity.deleteMany({ taskId: { $in: taskIds } }),
        ]);

        const attachments = await Attachment.find({ taskId: { $in: taskIds } })
          .select("publicId resourceType")
          .lean();

        if (attachments.length > 0) {
          const cloudinaryResults = await Promise.allSettled(
            attachments.map((a) =>
              deleteFile(a.publicId, a.resourceType ?? "image"),
            ),
          );

          cloudinaryResults.forEach((result, index) => {
            if (result.status === "rejected") {
              console.error(
                `Failed to delete Cloudinary file for attachment ${attachments[index]._id}:`,
                result.reason,
              );
            }
          });
        }

        await Attachment.deleteMany({ taskId: { $in: taskIds } });
      }

      await Promise.all([
        Task.deleteMany({ workspaceId: workspaceObjectId }),
        Project.deleteMany({ workspaceId: workspaceObjectId }),
        WorkspaceMember.deleteMany({ workspaceId: workspaceObjectId }),
        Notification.deleteMany({ workspaceId: workspaceObjectId }),
        Activity.deleteMany({ workspaceId: workspaceObjectId }),
        Invitation.deleteMany({ workspaceId: workspaceObjectId }),
        Label.deleteMany({ workspaceId: workspaceObjectId }),
        SavedFilter.deleteMany({ workspaceId: workspaceObjectId }),
        ProjectTemplate.deleteMany({ workspaceId: workspaceObjectId }),
        Workspace.findOneAndDelete({ slug: workspaceSlug }),
      ]);

      return { success: true };
    } catch (error) {
      console.error("Delete workspace error:", error);
      return { success: false, error: "Failed to delete workspace" };
    }
  });
}
