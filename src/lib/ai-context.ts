import connectDB from "@/lib/db";
import Task from "@/models/Task";
import { getProjectsByWorkspace } from "@/lib/dal/project";
import { getWorkspaceMembers } from "@/lib/dal/members";
import mongoose from "mongoose";

const COPILOT_TASK_LIMIT = 150;

export interface WorkspaceAIContext {
  projects: {
    _id: string;
    name: string;
    status: string;
    taskCount: number;
    completedCount: number;
  }[];
  tasks: {
    _id: string;
    projectId: string;
    title: string;
    status: string;
    priority: string;
    dueDate?: string;
    assignee?: string;
    projectName: string;
  }[];
  members: {
    _id: string;
    name: string;
    role: string;
  }[];
  aggregates: {
    totalTasks: number;
    overdueTasks: number;
    byStatus: Record<string, number>;
  };
}

export async function getWorkspaceAIContext(
  workspaceId: string,
): Promise<WorkspaceAIContext> {
  await connectDB();

  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);

  const [projects, members] = await Promise.all([
    getProjectsByWorkspace(workspaceId),
    getWorkspaceMembers(workspaceId),
  ]);

  const projectNameById = new Map(projects.map((p) => [p._id, p.name]));

  const taskDocs = await Task.find({
    workspaceId: workspaceObjectId,
    deletedAt: null,
  })
    .sort({ updatedAt: -1 })
    .limit(COPILOT_TASK_LIMIT)
    .select("title status priority dueDate assigneeId projectId")
    .populate<{ assigneeId: { name: string } | null }>("assigneeId", "name")
    .lean();

  const tasks = taskDocs.map((t) => ({
    _id: t._id.toString(),
    projectId: t.projectId.toString(),
    title: t.title,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate?.toISOString(),
    assignee: (t.assigneeId as { name: string } | null)?.name,
    projectName:
      projectNameById.get(t.projectId.toString()) ?? "Unknown project",
  }));

  const [totalTasks, overdueTasks, statusAgg] = await Promise.all([
    Task.countDocuments({ workspaceId: workspaceObjectId, deletedAt: null }),
    Task.countDocuments({
      workspaceId: workspaceObjectId,
      deletedAt: null,
      status: { $ne: "done" },
      dueDate: { $lt: new Date() },
    }),
    Task.aggregate([
      { $match: { workspaceId: workspaceObjectId, deletedAt: null } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  return {
    projects: projects.map((p) => ({
      _id: p._id,
      name: p.name,
      status: p.status,
      taskCount: p.taskCount,
      completedCount: p.completedCount,
    })),
    tasks,
    members: members.map((m) => ({
      _id: m.userId,
      name: m.user.name,
      role: m.role,
    })),
    aggregates: {
      totalTasks,
      overdueTasks,
      byStatus: Object.fromEntries(
        statusAgg.map((s) => [s._id as string, s.count]),
      ),
    },
  };
}
