import connectDB from "@/lib/db";
import Label from "@/models/Label";
import Task from "@/models/Task";
import mongoose from "mongoose";

export interface LabelItem {
  _id: string;
  name: string;
  color: string;
  taskCount: number;
}

export async function getLabelsByWorkspace(
  workspaceId: string,
): Promise<LabelItem[]> {
  try {
    await connectDB();

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);

    const [labels, taskCounts] = await Promise.all([
      Label.find({ workspaceId: workspaceObjectId }).sort({ name: 1 }).lean(),
      Task.aggregate([
        { $match: { workspaceId: workspaceObjectId, deletedAt: null } },
        { $unwind: "$labels" },
        { $group: { _id: "$labels", count: { $sum: 1 } } },
      ]),
    ]);

    const countByLabelId = new Map(
      taskCounts.map((c) => [c._id.toString(), c.count]),
    );

    return labels.map((l) => ({
      _id: l._id.toString(),
      name: l.name,
      color: l.color,
      taskCount: countByLabelId.get(l._id.toString()) ?? 0,
    }));
  } catch (error) {
    console.error("Failed to fetch labels:", error);
    return [];
  }
}
