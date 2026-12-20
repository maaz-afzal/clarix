import connectDB from "@/lib/db";
import Project from "@/models/Project";
import Task from "@/models/Task";
import Comment from "@/models/Comment";
import mongoose from "mongoose";

interface SeedSampleProjectParams {
  workspaceId: string;
  userId: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export async function seedSampleProject({
  workspaceId,
  userId,
}: SeedSampleProjectParams): Promise<void> {
  await connectDB();

  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const project = await Project.create({
    workspaceId: workspaceObjectId,
    name: "Sample Project",
    description:
      "This is a sample project to help you try out Clarix's main features. Explore it freely, and delete it whenever you're ready (project menu → Delete).",
    color: "#6366f1",
    status: "active",
    createdBy: userObjectId,
  });

  const taskSpecs = [
    {
      title: "Read the welcome guide",
      description:
        "You're all set up! This task is already done — a small demo of how completed work looks.",
      status: "done" as const,
      priority: "low" as const,
      position: 1000,
      completedAt: new Date(),
    },
    {
      title: "Explore the Kanban board",
      description:
        "Open this project's board view and drag tasks between columns — status updates save instantly.",
      status: "in-progress" as const,
      priority: "medium" as const,
      position: 1000,
    },
    {
      title: "Create your first real project",
      description:
        'Head to the Projects page and create a project for your actual work. This task is assigned to you, so it also shows under "My Tasks" on your dashboard.',
      status: "todo" as const,
      priority: "high" as const,
      position: 1000,
      assigneeId: userObjectId,
    },
    {
      title: "Invite your teammates",
      description:
        "Go to Settings → Members and invite your team by email — they'll get an invitation link.",
      status: "todo" as const,
      priority: "medium" as const,
      position: 2000,
    },
    {
      title: "Try AI task tools",
      description:
        "While creating a task, try the AI description generator, task breakdown, and priority suggester.",
      status: "todo" as const,
      priority: "low" as const,
      position: 3000,
    },
    {
      title: "Check your dashboard",
      description:
        "Your dashboard shows progress, overdue work, and recent activity. This task has a due date, so it also appears on the calendar.",
      status: "todo" as const,
      priority: "medium" as const,
      position: 4000,
      dueDate: new Date(Date.now() + 3 * DAY_MS),
    },
  ];

  const createdTasks = await Task.insertMany(
    taskSpecs.map((spec) => ({
      projectId: project._id,
      workspaceId: workspaceObjectId,
      createdBy: userObjectId,
      ...spec,
    })),
  );

  await Comment.create({
    taskId: createdTasks[0]._id,
    userId: userObjectId,
    content:
      "Welcome to Clarix! This is a sample comment — you can comment on any task, attach files, and mention teammates with @.",
  });
}
