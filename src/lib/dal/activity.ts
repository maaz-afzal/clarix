import connectDB from "@/lib/db";
import Activity from "@/models/Activity";
import Project from "@/models/Project";
import Task from "@/models/Task";
import mongoose from "mongoose";

export interface WorkspaceActivityItem {
  _id: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  user: {
    _id: string;
    name: string;
    image?: string;
  };
  projectId?: string;
  projectName?: string;
  taskId?: string;
}

export interface ActivityCursor {
  before: string;
  beforeId: string;
}

export interface WorkspaceActivityPage {
  items: WorkspaceActivityItem[];
  nextCursor: ActivityCursor | null;
}

export async function getWorkspaceActivity(
  workspaceId: string,
  options: { cursor?: ActivityCursor; limit?: number } = {},
): Promise<WorkspaceActivityPage> {
  const limit = options.limit ?? 25;

  try {
    await connectDB();

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
    const query: Record<string, unknown> = { workspaceId: workspaceObjectId };

    if (options.cursor) {
      const cursorDate = new Date(options.cursor.before);

      if (
        isNaN(cursorDate.getTime()) ||
        !mongoose.isValidObjectId(options.cursor.beforeId)
      ) {
        return { items: [], nextCursor: null };
      }

      query.$or = [
        { createdAt: { $lt: cursorDate } },
        {
          createdAt: cursorDate,
          _id: { $lt: new mongoose.Types.ObjectId(options.cursor.beforeId) },
        },
      ];
    }

    const [deletedProjects, deletedTasks] = await Promise.all([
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
        .select("_id")
        .lean(),
    ]);

    if (deletedProjects.length > 0) {
      query.projectId = { $nin: deletedProjects.map((p) => p._id) };
    }
    if (deletedTasks.length > 0) {
      query.taskId = { $nin: deletedTasks.map((t) => t._id) };
    }

    const activities = await Activity.find(query)
      .populate<{
        userId: {
          _id: mongoose.Types.ObjectId;
          name: string;
          image?: string;
        };
      }>("userId", "name image")
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = activities.length > limit;
    const page = hasMore ? activities.slice(0, limit) : activities;

    if (page.length === 0) return { items: [], nextCursor: null };

    const projectIds = page
      .map((a) => a.projectId)
      .filter((id): id is mongoose.Types.ObjectId => id != null);

    const projects =
      projectIds.length > 0
        ? await Project.find({ _id: { $in: projectIds } })
            .select("name")
            .lean()
        : [];

    const projectNameById = new Map(
      projects.map((p) => [p._id.toString(), p.name]),
    );

    const items: WorkspaceActivityItem[] = page.map((a) => {
      const user = a.userId as {
        _id: mongoose.Types.ObjectId;
        name: string;
        image?: string;
      };

      return {
        _id: a._id.toString(),
        action: a.action,
        metadata: (a.metadata ?? {}) as Record<string, unknown>,
        createdAt: a.createdAt.toISOString(),
        user: {
          _id: user._id.toString(),
          name: user.name,
          image: user.image,
        },
        projectId: a.projectId ? a.projectId.toString() : undefined,
        projectName: a.projectId
          ? projectNameById.get(a.projectId.toString())
          : undefined,
        taskId: a.taskId ? a.taskId.toString() : undefined,
      };
    });

    const last = page[page.length - 1];

    return {
      items,
      nextCursor: hasMore
        ? {
            before: last.createdAt.toISOString(),
            beforeId: last._id.toString(),
          }
        : null,
    };
  } catch (error) {
    console.error("Failed to fetch workspace activity:", error);
    return { items: [], nextCursor: null };
  }
}
