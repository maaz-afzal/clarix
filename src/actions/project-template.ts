"use server";

import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import Project from "@/models/Project";
import Task from "@/models/Task";
import ProjectTemplate from "@/models/ProjectTemplate";
import { verifyPermission } from "@/lib/authorization";
import {
  saveProjectTemplateSchema,
  createProjectFromTemplateSchema,
  type SaveProjectTemplateInput,
  type CreateProjectFromTemplateInput,
} from "@/lib/validations/project";
import mongoose from "mongoose";
import { safeAction } from "@/lib/errors";

interface TemplateActionResult {
  success: boolean;
  error?: string;
  projectId?: string;
}

const MAX_TEMPLATE_TASKS = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function saveProjectTemplate(
  workspaceSlug: string,
  projectId: string,
  data: SaveProjectTemplateInput,
): Promise<TemplateActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "project_update",
    );

    const result = saveProjectTemplateSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    if (!mongoose.isValidObjectId(projectId)) {
      return { success: false, error: "Project not found or access denied" };
    }

    try {
      await connectDB();

      const project = await Project.findOne({
        _id: new mongoose.Types.ObjectId(projectId),
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        deletedAt: null,
      }).lean();

      if (!project) {
        return { success: false, error: "Project not found or access denied" };
      }

      const tasks = await Task.find({
        projectId: project._id,
        deletedAt: null,
      })
        .select("title description priority position dueDate")
        .sort({ position: 1 })
        .lean();

      if (tasks.length > MAX_TEMPLATE_TASKS) {
        return {
          success: false,
          error: `A project can have at most ${MAX_TEMPLATE_TASKS} tasks in a template`,
        };
      }

      const projectCreatedMs = project.createdAt.getTime();

      await ProjectTemplate.create({
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        name: result.data.name,
        description: project.description,
        color: project.color,
        tasks: tasks.map((task) => ({
          title: task.title,
          description: task.description,
          priority: task.priority,
          position: task.position,
          dueDateOffsetDays: task.dueDate
            ? Math.max(
                0,
                Math.round(
                  (task.dueDate.getTime() - projectCreatedMs) / DAY_MS,
                ),
              )
            : undefined,
        })),
        createdBy: new mongoose.Types.ObjectId(userId),
      });

      revalidatePath(`/${workspaceSlug}/projects`);

      return { success: true };
    } catch (error) {
      console.error("Save template error:", error);
      return { success: false, error: "Could not save template" };
    }
  });
}

export async function createProjectFromTemplate(
  workspaceSlug: string,
  data: CreateProjectFromTemplateInput,
): Promise<TemplateActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "project_create",
    );

    const result = createProjectFromTemplateSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    try {
      await connectDB();

      const template = await ProjectTemplate.findOne({
        _id: new mongoose.Types.ObjectId(result.data.templateId),
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
      }).lean();

      if (!template) {
        return {
          success: false,
          error: "Template not found or access denied",
        };
      }

      const project = await Project.create({
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        name: result.data.name,
        description: result.data.description,
        color: result.data.color ?? template.color,
        createdBy: new mongoose.Types.ObjectId(userId),
      });

      if (template.tasks.length > 0) {
        const now = Date.now();

        await Task.insertMany(
          template.tasks.map((task) => ({
            projectId: project._id,
            workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
            title: task.title,
            description: task.description,
            status: "todo" as const,
            priority: task.priority,
            position: task.position,
            createdBy: new mongoose.Types.ObjectId(userId),
            dueDate:
              typeof task.dueDateOffsetDays === "number"
                ? new Date(now + task.dueDateOffsetDays * DAY_MS)
                : undefined,
          })),
        );
      }

      revalidatePath(`/${workspaceSlug}/projects`);
      revalidatePath(`/${workspaceSlug}/dashboard`);

      return { success: true, projectId: project._id.toString() };
    } catch (error) {
      console.error("Create from template error:", error);
      return {
        success: false,
        error: "Failed to create project from template",
      };
    }
  });
}

export async function deleteProjectTemplate(
  workspaceSlug: string,
  templateId: string,
): Promise<TemplateActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "project_update",
    );

    if (!mongoose.isValidObjectId(templateId)) {
      return { success: false, error: "Template not found or access denied" };
    }

    try {
      await connectDB();

      const deleted = await ProjectTemplate.findOneAndDelete({
        _id: new mongoose.Types.ObjectId(templateId),
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
      });

      if (!deleted) {
        return { success: false, error: "Template not found or access denied" };
      }

      revalidatePath(`/${workspaceSlug}/projects`);

      return { success: true };
    } catch (error) {
      console.error("Delete template error:", error);
      return { success: false, error: "Could not delete template" };
    }
  });
}
