import { after } from "next/server";
import connectDB from "@/lib/db";
import Notification from "@/models/Notification";
import User from "@/models/User";
import mongoose from "mongoose";
import { sendNotificationEmail } from "@/lib/email";
import { broadcastNewNotification } from "@/lib/pusher";
import { isEmailNotificationEnabled } from "@/lib/email-preferences";
import { siteConfig } from "@/lib/site";

interface CreateNotificationInput {
  userId: string;
  workspaceId: string;
  type: "assignment" | "comment" | "invitation" | "mention" | "due_date";
  message: string;
  link?: string;
  reminderKey?: string;
}

const EMAIL_HEADINGS: Record<CreateNotificationInput["type"], string> = {
  assignment: "You've been assigned a task",
  comment: "New comment on your task",
  invitation: "You've been invited to a workspace",
  mention: "You were mentioned",
  due_date: "Task due date reminder",
};

export async function createNotification(
  input: CreateNotificationInput,
): Promise<void> {
  try {
    await connectDB();
    await Notification.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      workspaceId: new mongoose.Types.ObjectId(input.workspaceId),
      type: input.type,
      message: input.message,
      link: input.link,
      reminderKey: input.reminderKey,
    });
  } catch (error) {
    console.error("Notification create error:", error);
    return;
  }

  scheduleNotificationEmail(input);
  scheduleNotificationBroadcast(input.userId);
}

function scheduleNotificationEmail(input: CreateNotificationInput): void {
  try {
    after(async () => {
      try {
        const user = await User.findById(input.userId)
          .select("email emailNotifications")
          .lean();

        if (!user) return;
        if (!isEmailNotificationEnabled(user.emailNotifications, input.type)) {
          return;
        }

        await sendNotificationEmail({
          to: user.email,
          heading: EMAIL_HEADINGS[input.type],
          message: input.message,
          link: input.link ? `${siteConfig.url}${input.link}` : undefined,
        });
      } catch (error) {
        console.error("Notification email error:", error);
      }
    });
  } catch (error) {
    console.error("Could not schedule notification email:", error);
  }
}

function scheduleNotificationBroadcast(userId: string): void {
  try {
    after(() => broadcastNewNotification(userId));
  } catch (error) {
    console.error("Could not schedule notification broadcast:", error);
  }
}
