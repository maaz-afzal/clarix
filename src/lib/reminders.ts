import { after } from "next/server";
import connectDB from "@/lib/db";
import Task from "@/models/Task";
import Notification from "@/models/Notification";
import { createNotification } from "@/lib/notifications";
import mongoose from "mongoose";

const REMINDER_BATCH_LIMIT = 50;
const DUE_SOON_WINDOW_MS = 24 * 60 * 60 * 1000;

type ReminderKind = "due_soon" | "overdue";

function reminderKey(kind: ReminderKind, taskId: string, dueDate: Date) {
  return `${kind}:${taskId}:${dueDate.toISOString().slice(0, 10)}`;
}

export async function checkDueDateReminders(
  workspaceId: string,
  workspaceSlug: string,
): Promise<void> {
  try {
    await connectDB();

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
    const now = Date.now();
    const dueSoonCutoff = new Date(now + DUE_SOON_WINDOW_MS);

    const candidates = await Task.find({
      workspaceId: workspaceObjectId,
      deletedAt: null,
      status: { $ne: "done" },
      assigneeId: { $ne: null },
      dueDate: { $ne: null, $lte: dueSoonCutoff },
    })
      .select("title projectId assigneeId dueDate")
      .sort({ dueDate: 1 })
      .limit(REMINDER_BATCH_LIMIT)
      .lean();

    const planned = candidates
      .filter((task) => task.dueDate != null && task.assigneeId != null)
      .map((task) => {
        const dueDate = task.dueDate as Date;
        const kind: ReminderKind =
          dueDate.getTime() <= now ? "overdue" : "due_soon";
        return {
          task,
          kind,
          key: reminderKey(kind, task._id.toString(), dueDate),
        };
      });

    if (planned.length === 0) return;

    const existing = await Notification.find({
      reminderKey: { $in: planned.map((p) => p.key) },
    })
      .select("reminderKey")
      .lean();

    const existingKeys = new Set(
      existing
        .map((n) => n.reminderKey)
        .filter((key): key is string => Boolean(key)),
    );

    for (const plan of planned) {
      if (existingKeys.has(plan.key)) continue;

      const { task, kind, key } = plan;
      const message =
        kind === "overdue"
          ? `Your task "${task.title}" is overdue`
          : `Your task "${task.title}" is due soon`;

      try {
        await createNotification({
          userId: task.assigneeId!.toString(),
          workspaceId,
          type: "due_date",
          message,
          link: `/${workspaceSlug}/projects/${task.projectId.toString()}/tasks/${task._id.toString()}`,
          reminderKey: key,
        });
      } catch (error) {
        console.error("Due date reminder create error:", error);
      }
    }
  } catch (error) {
    console.error("Due date reminder check error:", error);
  }
}

export function scheduleDueDateCheck(
  workspaceId: string,
  workspaceSlug: string,
): void {
  try {
    after(() => checkDueDateReminders(workspaceId, workspaceSlug));
  } catch (error) {
    console.error("Could not schedule due date check:", error);
  }
}
