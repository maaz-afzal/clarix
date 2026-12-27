import connectDB from "@/lib/db";
import Project from "@/models/Project";
import Task from "@/models/Task";
import Comment from "@/models/Comment";
import mongoose from "mongoose";
import { STARTER_TEMPLATES, type TemplateId } from "@/lib/starter-templates";

interface SeedSampleProjectParams {
  workspaceId: string;
  userId: string;
  template?: Exclude<TemplateId, "blank">;
  color?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export async function seedSampleProject({
  workspaceId,
  userId,
  template = "sample",
  color = "#6366f1",
}: SeedSampleProjectParams): Promise<void> {
  await connectDB();

  const starter = STARTER_TEMPLATES[template];
  const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const project = await Project.create({
    workspaceId: workspaceObjectId,
    name: starter.projectName,
    description: starter.projectDescription,
    color,
    status: "active",
    createdBy: userObjectId,
  });

  const positions: Record<string, number> = {};

  const createdTasks = await Task.insertMany(
    starter.tasks.map(({ assignToCreator, dueInDays, ...spec }) => {
      positions[spec.status] = (positions[spec.status] ?? 0) + 1000;

      return {
        ...spec,
        projectId: project._id,
        workspaceId: workspaceObjectId,
        createdBy: userObjectId,
        position: positions[spec.status],
        ...(assignToCreator && { assigneeId: userObjectId }),
        ...(dueInDays && {
          dueDate: new Date(Date.now() + dueInDays * DAY_MS),
        }),
        ...(spec.status === "done" && { completedAt: new Date() }),
      };
    }),
  );

  if (starter.welcomeComment) {
    await Comment.create({
      taskId: createdTasks[0]._id,
      userId: userObjectId,
      content: starter.welcomeComment,
    });
  }
}
