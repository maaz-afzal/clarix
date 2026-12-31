import { cache } from "react";
import connectDB from "@/lib/db";
import Project from "@/models/Project";
import ProjectTemplate from "@/models/ProjectTemplate";
import Task from "@/models/Task";
import mongoose from "mongoose";

export interface ProjectWithStats {
  _id: string;
  name: string;
  description?: string;
  color: string;
  status: string;
  createdAt: string;
  taskCount: number;
  completedCount: number;
}

export async function getProjectsByWorkspace(
  workspaceId: string,
  status?: "active" | "archived",
): Promise<ProjectWithStats[]> {
  await connectDB();

  const query = status
    ? { workspaceId, status, deletedAt: null }
    : { workspaceId, deletedAt: null };

  const projects = await Project.find(query).sort({ createdAt: -1 }).lean();

  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p._id);

  const taskStats = await Task.aggregate([
    { $match: { projectId: { $in: projectIds }, deletedAt: null } },
    {
      $group: {
        _id: "$projectId",
        total: { $sum: 1 },
        completed: {
          $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = taskStats.reduce(
    (acc, stat) => {
      acc[stat._id.toString()] = stat;
      return acc;
    },
    {} as Record<string, { total: number; completed: number }>,
  );

  return projects.map((p) => {
    const id = p._id.toString();
    const stats = statsMap[id];
    return {
      _id: id,
      name: p.name,
      description: p.description,
      color: p.color,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
      taskCount: stats?.total ?? 0,
      completedCount: stats?.completed ?? 0,
    };
  });
}

export const getProjectById = cache(async (projectId: string) => {
  if (!mongoose.isValidObjectId(projectId)) {
    return null;
  }

  try {
    await connectDB();

    const project = await Project.findOne({ _id: projectId, deletedAt: null }).lean();
    if (!project) return null;

    return {
      _id: project._id.toString(),
      workspaceId: project.workspaceId.toString(),
      name: project.name,
      description: project.description,
      color: project.color,
      status: project.status,
      createdBy: project.createdBy.toString(),
      createdAt: project.createdAt.toISOString(),
    };
  } catch (error) {
    console.error("Failed to fetch project:", error);
    throw new Error("Failed to fetch project");
  }
});

export async function getProjectsForNav(
  workspaceId: string,
): Promise<{ _id: string; name: string; color: string }[]> {
  try {
    await connectDB();

    const projects = await Project.find({
      workspaceId,
      status: "active",
      deletedAt: null,
    })
      .select("name color")
      .sort({ name: 1 })
      .limit(8)
      .lean();

    return projects.map((p) => ({
      _id: p._id.toString(),
      name: p.name,
      color: p.color,
    }));
  } catch (error) {
    console.error("Failed to fetch nav projects:", error);
    return [];
  }
}

export interface ProjectTemplateItem {
  _id: string;
  name: string;
  description?: string;
  color: string;
  taskCount: number;
  createdAt: string;
}

export async function getProjectTemplates(
  workspaceId: string,
): Promise<ProjectTemplateItem[]> {
  try {
    await connectDB();

    const templates = await ProjectTemplate.find({ workspaceId })
      .select("name description color tasks createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return templates.map((t) => ({
      _id: t._id.toString(),
      name: t.name,
      description: t.description,
      color: t.color,
      taskCount: t.tasks.length,
      createdAt: t.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error("Failed to fetch project templates:", error);
    return [];
  }
}
