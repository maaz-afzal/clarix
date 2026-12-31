import connectDB from "@/lib/db";
import Project from "@/models/Project";
import Task from "@/models/Task";
import mongoose from "mongoose";

export interface TrashTaskItem {
  _id: string;
  title: string;
  status: "todo" | "in-progress" | "in-review" | "done";
  priority: "low" | "medium" | "high" | "urgent";
  projectId: string;
  projectName: string;
  projectColor: string;
  deletedAt: string;
  deletedWithProject: boolean;
}

export interface TrashProjectItem {
  _id: string;
  name: string;
  description?: string;
  color: string;
  status: string;
  deletedAt: string;
  taskCount: number;
}

export interface TrashContents {
  tasks: TrashTaskItem[];
  projects: TrashProjectItem[];
}

export async function getTrashForWorkspace(
  workspaceId: string,
): Promise<TrashContents> {
  if (!mongoose.isValidObjectId(workspaceId)) {
    return { tasks: [], projects: [] };
  }

  try {
    await connectDB();

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);

    const [tasks, projects] = await Promise.all([
      Task.find({
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      })
        .select(
          "title status priority projectId deletedAt deletedWithProject",
        )
        .sort({ deletedAt: -1 })
        .lean(),
      Project.find({
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      })
        .sort({ deletedAt: -1 })
        .lean(),
    ]);

    if (tasks.length === 0 && projects.length === 0) {
      return { tasks: [], projects: [] };
    }

    const projectIds = [
      ...new Set([
        ...projects.map((p) => p._id.toString()),
        ...tasks.map((t) => t.projectId.toString()),
      ]),
    ];

    const projectsById = await Project.find({
      _id: {
        $in: projectIds.map((id) => new mongoose.Types.ObjectId(id)),
      },
      workspaceId: workspaceObjectId,
    })
      .select("name color")
      .lean();

    const projectMap = new Map(
      projectsById.map((p) => [p._id.toString(), p]),
    );

    const projectTaskCounts =
      projects.length > 0
        ? await Task.aggregate([
            {
              $match: {
                workspaceId: workspaceObjectId,
                deletedAt: { $ne: null },
                deletedWithProject: { $in: projects.map((p) => p._id) },
              },
            },
            { $group: { _id: "$deletedWithProject", count: { $sum: 1 } } },
          ])
        : [];

    const countByProject = new Map(
      projectTaskCounts.map((row) => [row._id.toString(), row.count as number]),
    );

    return {
      tasks: tasks.map((task) => {
        const project = projectMap.get(task.projectId.toString());
        return {
          _id: task._id.toString(),
          title: task.title,
          status: task.status,
          priority: task.priority,
          projectId: task.projectId.toString(),
          projectName: project?.name ?? "Unknown project",
          projectColor: project?.color ?? "#6366f1",
          deletedAt: task.deletedAt!.toISOString(),
          deletedWithProject: Boolean(task.deletedWithProject),
        };
      }),
      projects: projects.map((project) => ({
        _id: project._id.toString(),
        name: project.name,
        description: project.description,
        color: project.color,
        status: project.status,
        deletedAt: project.deletedAt!.toISOString(),
        taskCount: countByProject.get(project._id.toString()) ?? 0,
      })),
    };
  } catch (error) {
    console.error("Failed to fetch trash:", error);
    return { tasks: [], projects: [] };
  }
}
