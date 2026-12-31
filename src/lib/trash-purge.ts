import connectDB from "@/lib/db";
import Workspace from "@/models/Workspace";
import Project from "@/models/Project";
import Task from "@/models/Task";
import { deleteTasksWithRelated } from "@/lib/cascade";
import {
  getTrashRetentionCutoff,
  normalizeTrashRetentionDays,
  type TrashRetentionDays,
} from "@/lib/trash-retention";
import mongoose from "mongoose";

export interface TrashPurgeResult {
  projects: number;
  tasks: number;
}

export interface TrashPurgeSummary extends TrashPurgeResult {
  workspaces: number;
}

async function purgeExpiredTrash(
  workspaceObjectId: mongoose.Types.ObjectId,
  retentionDays: TrashRetentionDays,
  now: Date,
): Promise<TrashPurgeResult> {
  const cutoff = getTrashRetentionCutoff(retentionDays, now);
  if (!cutoff) {
    return { projects: 0, tasks: 0 };
  }

  const expiredProjects = await Project.find({
    workspaceId: workspaceObjectId,
    deletedAt: { $ne: null, $lte: cutoff },
  })
    .select("_id")
    .lean();

  const expiredProjectIds = expiredProjects.map((project) => project._id);
  let deletedProjects = 0;
  let deletedTasks = 0;

  if (expiredProjectIds.length > 0) {
    const projectTaskCount = await Task.countDocuments({
      workspaceId: workspaceObjectId,
      projectId: { $in: expiredProjectIds },
    });

    await deleteTasksWithRelated({
      workspaceId: workspaceObjectId,
      projectId: { $in: expiredProjectIds },
    });

    const result = await Project.deleteMany({
      _id: { $in: expiredProjectIds },
      workspaceId: workspaceObjectId,
    });

    deletedProjects = result.deletedCount ?? 0;
    deletedTasks += projectTaskCount;
  }

  const expiredTaskFilter = {
    workspaceId: workspaceObjectId,
    deletedAt: { $ne: null, $lte: cutoff },
  };
  const remainingExpiredTasks = await Task.countDocuments(expiredTaskFilter);

  if (remainingExpiredTasks > 0) {
    await deleteTasksWithRelated(expiredTaskFilter);
    deletedTasks += remainingExpiredTasks;
  }

  return { projects: deletedProjects, tasks: deletedTasks };
}

export async function purgeExpiredTrashForWorkspace(
  workspaceId: string,
  now: Date = new Date(),
): Promise<TrashPurgeResult> {
  if (!mongoose.isValidObjectId(workspaceId)) {
    return { projects: 0, tasks: 0 };
  }

  await connectDB();

  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  const workspace = await Workspace.findOne({ _id: workspaceObjectId })
    .select("trashRetentionDays")
    .lean();

  if (!workspace) {
    return { projects: 0, tasks: 0 };
  }

  return purgeExpiredTrash(
    workspaceObjectId,
    normalizeTrashRetentionDays(workspace.trashRetentionDays),
    now,
  );
}

export async function purgeExpiredTrashForAllWorkspaces(
  now: Date = new Date(),
): Promise<TrashPurgeSummary> {
  await connectDB();

  const workspaces = await Workspace.find({})
    .select("_id trashRetentionDays")
    .lean();

  let processedWorkspaces = 0;
  let deletedProjects = 0;
  let deletedTasks = 0;

  for (const workspace of workspaces) {
    const retentionDays = normalizeTrashRetentionDays(
      workspace.trashRetentionDays,
    );
    if (retentionDays === 0) continue;

    const result = await purgeExpiredTrash(
      workspace._id,
      retentionDays,
      now,
    );
    processedWorkspaces += 1;
    deletedProjects += result.projects;
    deletedTasks += result.tasks;
  }

  return {
    workspaces: processedWorkspaces,
    projects: deletedProjects,
    tasks: deletedTasks,
  };
}
