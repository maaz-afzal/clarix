import connectDB from "@/lib/db";
import Activity from "@/models/Activity";
import mongoose from "mongoose";

export async function logActivity(
  workspaceId: string,
  projectId: string | undefined,
  taskId: string | undefined,
  userId: string,
  action: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    await connectDB();
    await Activity.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      projectId: projectId ? new mongoose.Types.ObjectId(projectId) : undefined,
      taskId: taskId ? new mongoose.Types.ObjectId(taskId) : undefined,
      userId: new mongoose.Types.ObjectId(userId),
      action,
      metadata,
    });
  } catch {}
}
