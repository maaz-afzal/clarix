import { after } from "next/server";
import connectDB from "@/lib/db";
import Notification from "@/models/Notification";
import User from "@/models/User";
import Workspace from "@/models/Workspace";
import mongoose from "mongoose";
import { sendNotificationEmail, type EmailBranding } from "@/lib/email";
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
  emailHeading?: string;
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

        const branding = await getInvitationBranding(input);

        await sendNotificationEmail({
          to: user.email,
          heading: input.emailHeading ?? EMAIL_HEADINGS[input.type],
          message: input.message,
          link: input.link ? `${siteConfig.url}${input.link}` : undefined,
          branding,
        });
      } catch (error) {
        console.error("Notification email error:", error);
      }
    });
  } catch (error) {
    console.error("Could not schedule notification email:", error);
  }
}

async function getInvitationBranding(
  input: CreateNotificationInput,
): Promise<EmailBranding | undefined> {
  if (input.type !== "invitation") return undefined;

  try {
    const workspace = await Workspace.findById(input.workspaceId)
      .select("name color logo")
      .lean();

    if (!workspace) return undefined;

    return {
      name: workspace.name,
      color: workspace.color,
      logo: workspace.logo,
    };
  } catch (error) {
    console.error("Could not load workspace branding for email:", error);
    return undefined;
  }
}

function scheduleNotificationBroadcast(userId: string): void {
  try {
    after(() => broadcastNewNotification(userId));
  } catch (error) {
    console.error("Could not schedule notification broadcast:", error);
  }
}
