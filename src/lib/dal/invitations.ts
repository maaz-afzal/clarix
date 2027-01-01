import { cache } from "react";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Invitation from "@/models/Invitation";
import WorkspaceMember from "@/models/WorkspaceMember";
import { DEFAULT_WORKSPACE_COLOR } from "@/lib/validations/workspace";

export interface InvitationPreview {
  _id: string;
  email: string;
  role: "admin" | "member";
  status: "pending" | "accepted" | "expired";
  expiresAt: string;
  invitedByName: string;
  workspace: {
    _id: string;
    name: string;
    slug: string;
    color: string;
    logo: string | null;
  };
}

export const getInvitationPreview = cache(
  async (token: string): Promise<InvitationPreview | null> => {
    if (!token || token.length > 256) return null;

    try {
      await connectDB();

      const invitation = await Invitation.findOne({ token })
        .populate<{
          workspaceId: {
            _id: mongoose.Types.ObjectId;
            name: string;
            slug: string;
            color?: string;
            logo?: string | null;
          } | null;
        }>("workspaceId", "name slug color logo")
        .populate<{ invitedBy: { name?: string } | null }>(
          "invitedBy",
          "name",
        )
        .lean();

      if (!invitation) return null;

      const workspace = invitation.workspaceId;
      if (!workspace || typeof workspace !== "object" || !workspace._id) {
        return null;
      }

      const inviter = invitation.invitedBy;
      const invitedByName =
        inviter && typeof inviter === "object" && inviter.name
          ? inviter.name
          : "A teammate";

      return {
        _id: invitation._id.toString(),
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        expiresAt: invitation.expiresAt.toISOString(),
        invitedByName,
        workspace: {
          _id: workspace._id.toString(),
          name: workspace.name,
          slug: workspace.slug,
          color: workspace.color ?? DEFAULT_WORKSPACE_COLOR,
          logo: workspace.logo ?? null,
        },
      };
    } catch (error) {
      console.error("Failed to fetch invitation preview:", error);
      throw new Error("Failed to load invitation");
    }
  },
);

export async function isWorkspaceMember(
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  if (
    !mongoose.Types.ObjectId.isValid(workspaceId) ||
    !mongoose.Types.ObjectId.isValid(userId)
  ) {
    return false;
  }

  await connectDB();

  const membership = await WorkspaceMember.exists({
    workspaceId: new mongoose.Types.ObjectId(workspaceId),
    userId: new mongoose.Types.ObjectId(userId),
  });

  return Boolean(membership);
}
