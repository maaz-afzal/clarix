"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import WorkspaceMember from "@/models/WorkspaceMember";
import Invitation from "@/models/Invitation";
import User from "@/models/User";
import { verifyPermission } from "@/lib/authorization";
import { roleWithArticle } from "@/lib/permissions";
import {
  inviteMemberSchema,
  updateMemberRoleSchema,
} from "@/lib/validations/members";
import mongoose from "mongoose";
import { safeAction, ERROR_MESSAGES } from "@/lib/errors";
import { siteConfig } from "@/lib/site";
import { auth } from "@/lib/auth";
import { after } from "next/server";
import { createNotification } from "@/lib/notifications";
import { sendNotificationEmail } from "@/lib/email";
import { logActivity } from "@/lib/activity-log";
import { scheduleWorkspaceBroadcast } from "@/lib/pusher";
import { checkRateLimit } from "@/lib/rate-limit";

interface ActionResult {
  success: boolean;
  error?: string;
}

type InviteResult = ActionResult & { inviteUrl?: string };

export async function inviteMember(
  workspaceSlug: string,
  data: { email: string; role: string },
): Promise<InviteResult> {
  return safeAction<InviteResult>(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "member_invite",
    );

    const rateLimit = checkRateLimit(`invite:${userId}`, 20, 60 * 60 * 1000);
    if (!rateLimit.allowed) {
      return { success: false, error: ERROR_MESSAGES.RATE_LIMITED };
    }

    const result = inviteMemberSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const { email, role } = result.data;

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const existingUser = await User.findOne({ email });
      if (existingUser) {
        const existingMember = await WorkspaceMember.findOne({
          workspaceId: workspaceObjectId,
          userId: existingUser._id,
        });
        if (existingMember) {
          return { success: false, error: "This user is already a member" };
        }
      }

      const existingInvitation = await Invitation.findOne({
        workspaceId: workspaceObjectId,
        email,
        status: "pending",
        expiresAt: { $gt: new Date() },
      });
      if (existingInvitation) {
        return {
          success: false,
          error: "An invitation has already been sent to this email",
        };
      }

      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await Invitation.create({
        workspaceId: workspaceObjectId,
        email,
        role,
        token,
        invitedBy: new mongoose.Types.ObjectId(userId),
        expiresAt,
      });

      await logActivity(
        membership.workspaceId,
        undefined,
        undefined,
        userId,
        "invitation_sent",
        {
          email,
          role,
        },
      );

      const inviteUrl = `${siteConfig.url}/invite/${token}`;
      const inviter = await User.findById(userId).select("name").lean();
      const inviterName = inviter?.name ?? "Someone";
      const roleLabel = roleWithArticle(role);

      if (existingUser) {
        await createNotification({
          userId: existingUser._id.toString(),
          workspaceId: membership.workspaceId,
          type: "invitation",
          message: `${inviterName} invited you to join ${membership.workspaceName} as ${roleLabel}.`,
          link: `/invite/${token}`,
          emailHeading: `You've been invited to join ${membership.workspaceName}`,
        });
      } else {
        try {
          after(() =>
            sendNotificationEmail({
              to: email,
              heading: `You've been invited to join ${membership.workspaceName}`,
              message: `${inviterName} invited you to join ${membership.workspaceName} as ${roleLabel}. Create a free account to accept the invitation.`,
              link: inviteUrl,
              ctaLabel: "Accept invite",
              branding: {
                name: membership.workspaceName,
                color: membership.workspaceColor,
                logo: membership.workspaceLogo,
              },
            }),
          );
        } catch (error) {
          console.error("Could not schedule invite email:", error);
        }
      }

      scheduleWorkspaceBroadcast(membership.workspaceId);

      revalidatePath(`/${workspaceSlug}/settings/members`);

      return { success: true, inviteUrl };
    } catch (error) {
      console.error("Invite error:", error);
      return { success: false, error: "Could not send invitation" };
    }
  });
}

export async function removeMember(
  workspaceSlug: string,
  targetUserId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "member_remove",
    );

    if (targetUserId === userId) {
      return { success: false, error: "You cannot remove yourself" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const targetMember = await WorkspaceMember.findOne({
        workspaceId: workspaceObjectId,
        userId: new mongoose.Types.ObjectId(targetUserId),
      });

      if (!targetMember) {
        return { success: false, error: "Member not found" };
      }

      if (targetMember.role === "owner") {
        return { success: false, error: "Owner cannot be removed" };
      }

      await WorkspaceMember.findByIdAndDelete(targetMember._id);

      const targetUser = await User.findById(targetUserId)
        .select("name")
        .lean();

      await logActivity(
        membership.workspaceId,
        undefined,
        undefined,
        userId,
        "member_removed",
        { memberName: targetUser?.name ?? "A member" },
      );

      revalidatePath(`/${workspaceSlug}/settings/members`);
      return { success: true };
    } catch (error) {
      console.error("Remove member error:", error);
      return { success: false, error: "Could not remove member" };
    }
  });
}

export async function updateMemberRole(
  workspaceSlug: string,
  targetUserId: string,
  newRole: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "member_role_change",
    );

    if (targetUserId === userId) {
      return { success: false, error: "You cannot change your own role" };
    }

    const result = updateMemberRoleSchema.safeParse({ role: newRole });
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    try {
      await connectDB();

      const updated = await WorkspaceMember.findOneAndUpdate(
        {
          workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
          userId: new mongoose.Types.ObjectId(targetUserId),
        },
        { role: result.data.role },
      );

      if (!updated) {
        return { success: false, error: "Member not found" };
      }

      const targetUser = await User.findById(targetUserId)
        .select("name")
        .lean();

      await logActivity(
        membership.workspaceId,
        undefined,
        undefined,
        userId,
        "member_role_changed",
        {
          memberName: targetUser?.name ?? "A member",
          from: updated.role,
          to: result.data.role,
        },
      );

      revalidatePath(`/${workspaceSlug}/settings/members`);
      return { success: true };
    } catch (error) {
      console.error("Update role error:", error);
      return { success: false, error: "Could not update role" };
    }
  });
}

export async function cancelInvitation(
  workspaceSlug: string,
  invitationId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "member_invite",
    );

    try {
      await connectDB();

      const deleted = await Invitation.findOneAndDelete({
        _id: new mongoose.Types.ObjectId(invitationId),
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
      });

      if (!deleted) {
        return { success: false, error: "Invitation not found" };
      }

      scheduleWorkspaceBroadcast(membership.workspaceId);

      revalidatePath(`/${workspaceSlug}/settings/members`);
      return { success: true };
    } catch (error) {
      console.error("Cancel invitation error:", error);
      return { success: false, error: "Could not cancel invitation" };
    }
  });
}

export async function resendInvitation(
  workspaceSlug: string,
  invitationId: string,
): Promise<ActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "member_invite",
    );

    const rateLimit = checkRateLimit(`invite:${userId}`, 20, 60 * 60 * 1000);
    if (!rateLimit.allowed) {
      return { success: false, error: ERROR_MESSAGES.RATE_LIMITED };
    }

    if (!mongoose.isValidObjectId(invitationId)) {
      return { success: false, error: "Invitation not found" };
    }

    try {
      await connectDB();

      const invitation = await Invitation.findOne({
        _id: new mongoose.Types.ObjectId(invitationId),
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        status: "pending",
        expiresAt: { $gt: new Date() },
      });

      if (!invitation) {
        return { success: false, error: "Invitation not found" };
      }

      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await Invitation.findByIdAndUpdate(invitation._id, {
        token,
        expiresAt,
      });

      const inviteUrl = `${siteConfig.url}/invite/${token}`;
      const inviter = await User.findById(userId).select("name").lean();
      const inviterName = inviter?.name ?? "Someone";
      const roleLabel = roleWithArticle(invitation.role);

      const existingUser = await User.findOne({ email: invitation.email });

      if (existingUser) {
        await createNotification({
          userId: existingUser._id.toString(),
          workspaceId: membership.workspaceId,
          type: "invitation",
          message: `${inviterName} invited you to join ${membership.workspaceName} as ${roleLabel}.`,
          link: `/invite/${token}`,
          emailHeading: `You've been invited to join ${membership.workspaceName}`,
        });
      } else {
        try {
          after(() =>
            sendNotificationEmail({
              to: invitation.email,
              heading: `You've been invited to join ${membership.workspaceName}`,
              message: `${inviterName} invited you to join ${membership.workspaceName} as ${roleLabel}. Create a free account to accept the invitation.`,
              link: inviteUrl,
              ctaLabel: "Accept invite",
              branding: {
                name: membership.workspaceName,
                color: membership.workspaceColor,
                logo: membership.workspaceLogo,
              },
            }),
          );
        } catch (error) {
          console.error("Could not schedule invite email:", error);
        }
      }

      scheduleWorkspaceBroadcast(membership.workspaceId);

      revalidatePath(`/${workspaceSlug}/settings/members`);

      return { success: true };
    } catch (error) {
      console.error("Resend invitation error:", error);
      return { success: false, error: "Could not resend invitation" };
    }
  });
}

export async function acceptInvitation(token: string): Promise<{
  success: boolean;
  error?: string;
  workspaceSlug?: string;
}> {
  return safeAction(async () => {
    const session = await auth();

    if (!session?.user?.id) {
      throw new Error("UNAUTHENTICATED");
    }

    if (
      typeof token !== "string" ||
      token.length === 0 ||
      token.length > 256
    ) {
      return {
        success: false,
        error: "Invitation is not valid or has expired",
      };
    }

    try {
      await connectDB();

      const invitation = await Invitation.findOne({
        token,
        status: { $in: ["pending", "accepted"] },
        expiresAt: { $gt: new Date() },
      }).populate<{
        workspaceId: { _id: mongoose.Types.ObjectId; slug: string } | null;
      }>("workspaceId", "slug");

      if (!invitation) {
        return {
          success: false,
          error: "Invitation is not valid or has expired",
        };
      }

      const workspace = invitation.workspaceId;
      if (!workspace || typeof workspace !== "object" || !workspace._id) {
        return {
          success: false,
          error: "Invitation is not valid or has expired",
        };
      }

      const sessionEmail = session.user.email?.toLowerCase();
      if (!sessionEmail || invitation.email !== sessionEmail) {
        return {
          success: false,
          error: "This invitation was sent to a different email address",
        };
      }

      const existingMember = await WorkspaceMember.findOne({
        workspaceId: workspace._id,
        userId: new mongoose.Types.ObjectId(session.user.id),
      });

      if (existingMember) {
        if (invitation.status === "pending") {
          await Invitation.findByIdAndUpdate(invitation._id, {
            status: "accepted",
          });
        }
        scheduleWorkspaceBroadcast(workspace._id.toString());
        return { success: true, workspaceSlug: workspace.slug };
      }

      if (invitation.status !== "pending") {
        return {
          success: false,
          error: "Invitation is not valid or has expired",
        };
      }

      let joined = false;
      try {
        await WorkspaceMember.create({
          workspaceId: workspace._id,
          userId: new mongoose.Types.ObjectId(session.user.id),
          role: invitation.role,
        });
        joined = true;
      } catch (error) {
        const duplicateKey =
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          (error as { code?: number }).code === 11000;

        if (!duplicateKey) throw error;
      }

      await Invitation.findByIdAndUpdate(invitation._id, {
        status: "accepted",
      });

      if (joined) {
        await logActivity(
          workspace._id.toString(),
          undefined,
          undefined,
          session.user.id,
          "member_joined",
          { role: invitation.role },
        );
      }

      scheduleWorkspaceBroadcast(workspace._id.toString());

      return { success: true, workspaceSlug: workspace.slug };
    } catch (error) {
      console.error("Accept invitation error:", error);
      return { success: false, error: "Could not accept invitation" };
    }
  });
}
