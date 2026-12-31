import { cache } from "react";
import connectDB from "@/lib/db";
import Task, { type ITask } from "@/models/Task";
import "@/models/Label";
import Project from "@/models/Project";
import SavedFilter from "@/models/SavedFilter";
import mongoose from "mongoose";

export interface TaskItem {
  _id: string;
  projectId: string;
  workspaceId: string;
  title: string;
  description?: string;
  status: "todo" | "in-progress" | "in-review" | "done";
  priority: "low" | "medium" | "high" | "urgent";
  assigneeId?: string;
  assignee?: {
    _id: string;
    name: string;
    image?: string;
  };
  createdBy: string;
  dueDate?: string;
  position: number;
  recurrence?: {
    frequency: "daily" | "weekly" | "monthly";
  };
  blockedBy: {
    _id: string;
    title: string;
    status: "todo" | "in-progress" | "in-review" | "done";
  }[];
  labels: {
    _id: string;
    name: string;
    color: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

interface PopulatedAssignee {
  _id: mongoose.Types.ObjectId;
  name: string;
  image?: string;
}

interface PopulatedDependency {
  _id: mongoose.Types.ObjectId;
  title: string;
  status: ITask["status"];
}

interface PopulatedLabel {
  _id: mongoose.Types.ObjectId;
  name: string;
  color: string;
}

type LeanTaskDoc = {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  status: ITask["status"];
  priority: ITask["priority"];
  assigneeId: PopulatedAssignee | null;
  blockedBy?: PopulatedDependency[];
  labels?: PopulatedLabel[];
  createdBy: mongoose.Types.ObjectId;
  dueDate?: Date;
  position: number;
  recurrence?: {
    frequency: "daily" | "weekly" | "monthly";
  };
  createdAt: Date;
  updatedAt: Date;
};

function toTaskItem(task: LeanTaskDoc): TaskItem {
  return {
    _id: task._id.toString(),
    projectId: task.projectId.toString(),
    workspaceId: task.workspaceId.toString(),
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId?._id.toString(),
    assignee: task.assigneeId
      ? {
          _id: task.assigneeId._id.toString(),
          name: task.assigneeId.name,
          image: task.assigneeId.image,
        }
      : undefined,
    blockedBy: (task.blockedBy ?? [])
      .filter((dep): dep is PopulatedDependency => Boolean(dep?._id))
      .map((dep) => ({
        _id: dep._id.toString(),
        title: dep.title,
        status: dep.status,
      })),
    labels: (task.labels ?? []).map((label) => ({
      _id: label._id.toString(),
      name: label.name,
      color: label.color,
    })),
    createdBy: task.createdBy.toString(),
    dueDate: task.dueDate?.toISOString(),
    position: task.position,
    recurrence: task.recurrence
      ? { frequency: task.recurrence.frequency }
      : undefined,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export interface TaskStats {
  byStatus: {
    todo: number;
    "in-progress": number;
    "in-review": number;
    done: number;
  };
  byPriority: {
    low: number;
    medium: number;
    high: number;
    urgent: number;
  };
}

export async function getTasksByProject(
  projectId: string,
  filters?: {
    status?: string;
    priority?: string;
    assigneeId?: string;
    labelId?: string;
  },
): Promise<TaskItem[]> {
  try {
    await connectDB();

    const query: Record<string, unknown> = {
      projectId: new mongoose.Types.ObjectId(projectId),
      deletedAt: null,
    };

    if (filters?.status) query.status = filters.status;
    if (filters?.priority) query.priority = filters.priority;
    if (filters?.assigneeId) {
      query.assigneeId = new mongoose.Types.ObjectId(filters.assigneeId);
    }
    if (filters?.labelId && mongoose.isValidObjectId(filters.labelId)) {
      query.labels = new mongoose.Types.ObjectId(filters.labelId);
    }

    const tasks = await Task.find(query)
      .populate<{
        assigneeId: PopulatedAssignee | null;
      }>("assigneeId", "name image")
      .populate<{
        blockedBy: PopulatedDependency[];
      }>({ path: "blockedBy", match: { deletedAt: null }, select: "title status" })
      .populate<{
        labels: PopulatedLabel[];
      }>("labels", "name color")
      .sort({ position: 1 })
      .lean();

    return tasks.map((task) => toTaskItem(task));
  } catch (error) {
    console.error("Failed to fetch tasks:", error);
    throw new Error("Failed to fetch tasks");
  }
}
export async function getTasksByWorkspace(
  workspaceId: string,
): Promise<TaskItem[]> {
  try {
    await connectDB();

    const tasks = await Task.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      deletedAt: null,
    })
      .populate<{ assigneeId: PopulatedAssignee | null }>(
        "assigneeId",
        "name image",
      )
      .populate<{ blockedBy: PopulatedDependency[] }>({
        path: "blockedBy",
        match: { deletedAt: null },
        select: "title status",
      })
      .populate<{ labels: PopulatedLabel[] }>("labels", "name color")
      .sort({ projectId: 1, position: 1 })
      .lean();

    return tasks.map((task) => toTaskItem(task));
  } catch (error) {
    console.error("Failed to fetch workspace tasks:", error);
    throw new Error("Failed to fetch tasks");
  }
}

export interface MyTaskItem extends TaskItem {
  projectName: string;
  projectColor: string;
}

export async function getMyTasksForWorkspace(
  workspaceId: string,
  userId: string,
): Promise<MyTaskItem[]> {
  if (
    !mongoose.isValidObjectId(workspaceId) ||
    !mongoose.isValidObjectId(userId)
  ) {
    return [];
  }

  try {
    await connectDB();

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
    const tasks = await Task.find({
      workspaceId: workspaceObjectId,
      assigneeId: new mongoose.Types.ObjectId(userId),
      deletedAt: null,
    })
      .populate<{ assigneeId: PopulatedAssignee | null }>(
        "assigneeId",
        "name image",
      )
      .populate<{ blockedBy: PopulatedDependency[] }>({
        path: "blockedBy",
        match: { deletedAt: null },
        select: "title status",
      })
      .populate<{ labels: PopulatedLabel[] }>("labels", "name color")
      .sort({ dueDate: 1, createdAt: -1 })
      .lean();

    if (tasks.length === 0) return [];

    const projectIds = [
      ...new Set(tasks.map((task) => task.projectId.toString())),
    ];
    const projects = await Project.find({
      _id: {
        $in: projectIds.map((id) => new mongoose.Types.ObjectId(id)),
      },
      workspaceId: workspaceObjectId,
      deletedAt: null,
    })
      .select("name color")
      .lean();

    const projectMap = projects.reduce(
      (acc, project) => {
        acc[project._id.toString()] = {
          name: project.name,
          color: project.color,
        };
        return acc;
      },
      {} as Record<string, { name: string; color: string }>,
    );

    return tasks.map((task) => {
      const project = projectMap[task.projectId.toString()];
      return {
        ...toTaskItem(task),
        projectName: project?.name ?? "Unknown",
        projectColor: project?.color ?? "#6366f1",
      };
    });
  } catch (error) {
    console.error("Failed to fetch my tasks:", error);
    return [];
  }
}

export async function getTaskStatsByWorkspace(
  workspaceId: string,
): Promise<TaskStats> {
  try {
    await connectDB();

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);

    const [statusStats, priorityStats] = await Promise.all([
      Task.aggregate([
        {
          $match: { workspaceId: workspaceObjectId, deletedAt: null },
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),

      Task.aggregate([
        {
          $match: { workspaceId: workspaceObjectId, deletedAt: null },
        },
        {
          $group: {
            _id: "$priority",
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const byStatus: TaskStats["byStatus"] = {
      todo: 0,
      "in-progress": 0,
      "in-review": 0,
      done: 0,
    };

    const byPriority: TaskStats["byPriority"] = {
      low: 0,
      medium: 0,
      high: 0,
      urgent: 0,
    };

    for (const stat of statusStats) {
      if (stat._id in byStatus) {
        byStatus[stat._id as keyof TaskStats["byStatus"]] = stat.count;
      }
    }

    for (const stat of priorityStats) {
      if (stat._id in byPriority) {
        byPriority[stat._id as keyof TaskStats["byPriority"]] = stat.count;
      }
    }

    return {
      byStatus,
      byPriority,
    };
  } catch (error) {
    console.error("Failed to fetch task stats:", error);
    throw new Error("Failed to fetch task stats");
  }
}

export const getTaskById = cache(
  async (taskId: string): Promise<TaskItem | null> => {
    if (!mongoose.isValidObjectId(taskId)) {
      return null;
    }

    try {
      await connectDB();

      const task = await Task.findOne({ _id: taskId, deletedAt: null })
        .populate<{
          assigneeId: PopulatedAssignee | null;
        }>("assigneeId", "name image")
        .populate<{
          blockedBy: PopulatedDependency[];
        }>({ path: "blockedBy", match: { deletedAt: null }, select: "title status" })
        .populate<{
          labels: PopulatedLabel[];
        }>("labels", "name color")
        .lean();

      if (!task) return null;

      return toTaskItem(task);
    } catch (error) {
      console.error("Failed to fetch task:", error);
      return null;
    }
  },
);

export interface SavedFilterItem {
  _id: string;
  name: string;
  status?: "todo" | "in-progress" | "in-review" | "done";
  priority?: "low" | "medium" | "high" | "urgent";
  assigneeId?: string;
  labelId?: string;
  dueDate?: "overdue" | "today" | "next7" | "none";
  sortBy?: "manual" | "dueDate" | "priority" | "createdAt" | "title";
  sortOrder?: "asc" | "desc";
}

export async function getTaskFilters(
  workspaceId: string,
  userId: string,
): Promise<SavedFilterItem[]> {
  try {
    await connectDB();

    const filters = await SavedFilter.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
    })
      .sort({ name: 1 })
      .lean();

    return filters.map((f) => ({
      _id: f._id.toString(),
      name: f.name,
      status: f.status,
      priority: f.priority,
      assigneeId: f.assigneeId?.toString(),
      labelId: f.labelId?.toString(),
      dueDate: f.dueDate,
      sortBy: f.sortBy,
      sortOrder: f.sortOrder,
    }));
  } catch (error) {
    console.error("Failed to fetch saved filters:", error);
    return [];
  }
}
