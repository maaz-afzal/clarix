import { addDays, addWeeks, addMonths } from "date-fns";
import connectDB from "@/lib/db";
import Task from "@/models/Task";
import { logActivity } from "@/lib/activity-log";
import { scheduleProjectBroadcast } from "@/lib/pusher";
import mongoose from "mongoose";

export type RecurrenceFrequency = "daily" | "weekly" | "monthly";

export function nextRecurrenceDueDate(
  dueDate: Date,
  frequency: RecurrenceFrequency,
): Date {
  switch (frequency) {
    case "daily":
      return addDays(dueDate, 1);
    case "weekly":
      return addWeeks(dueDate, 1);
    case "monthly":
      return addMonths(dueDate, 1);
  }
}

export async function spawnNextRecurrence(
  parentTaskId: string,
  actorUserId: string,
): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(parentTaskId)) return;

    await connectDB();

    const parent = await Task.findOne({
      _id: parentTaskId,
      deletedAt: null,
    }).lean();
    if (!parent || !parent.recurrence || !parent.dueDate) return;

    const existingChild = await Task.exists({
      recurrenceOf: parent._id,
    });
    if (existingChild) return;

    const nextDueDate = nextRecurrenceDueDate(
      parent.dueDate,
      parent.recurrence.frequency,
    );

    const lastTask = await Task.findOne({
      projectId: parent.projectId,
      status: "todo",
      deletedAt: null,
    })
      .sort({ position: -1 })
      .lean();

    const position = lastTask ? lastTask.position + 1000 : 1000;

    const child = await Task.create({
      projectId: parent.projectId,
      workspaceId: parent.workspaceId,
      title: parent.title,
      description: parent.description,
      status: "todo",
      priority: parent.priority,
      assigneeId: parent.assigneeId,
      createdBy: new mongoose.Types.ObjectId(actorUserId),
      dueDate: nextDueDate,
      position,
      recurrence: parent.recurrence,
      recurrenceOf: parent._id,
    });

    await logActivity(
      parent.workspaceId.toString(),
      parent.projectId.toString(),
      child._id.toString(),
      actorUserId,
      "task_created",
      { taskTitle: child.title, recurring: true },
    );

    scheduleProjectBroadcast(parent.projectId.toString());
  } catch (error) {
    console.error("Recurrence spawn error:", error);
  }
}
