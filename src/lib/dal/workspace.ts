import { cache } from "react";
import connectDB from "@/lib/db";
import Workspace from "@/models/Workspace";
import WorkspaceMember from "@/models/WorkspaceMember";
import { DEFAULT_WORKSPACE_COLOR } from "@/lib/validations/workspace";
import { normalizeTrashRetentionDays } from "@/lib/trash-retention";
import mongoose from "mongoose";

export const getWorkspaceBySlug = cache(async (slug: string) => {
  try {
    await connectDB();
    const workspace = await Workspace.findOne({ slug }).lean();
    if (!workspace) return null;

    return {
      _id: workspace._id.toString(),
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description,
      color: workspace.color ?? DEFAULT_WORKSPACE_COLOR,
      logo: workspace.logo ?? null,
      trashRetentionDays: normalizeTrashRetentionDays(
        workspace.trashRetentionDays,
      ),
      ownerId: workspace.ownerId.toString(),
    };
  } catch (error) {
    console.error("Failed to fetch workspace:", error);
    throw new Error("Failed to load workspace");
  }
});

export const getWorkspaceMembership = cache(
  async (workspaceSlug: string, userId: string) => {
    try {
      await connectDB();

      const workspace = await Workspace.findOne({ slug: workspaceSlug }).lean();
      if (!workspace) return null;

      const membership = await WorkspaceMember.findOne({
        workspaceId: workspace._id,
        userId: new mongoose.Types.ObjectId(userId),
      }).lean();

      if (!membership) return null;

      return {
        workspaceId: workspace._id.toString(),
        workspaceName: workspace.name,
        workspaceSlug: workspace.slug,
        workspaceColor: workspace.color ?? DEFAULT_WORKSPACE_COLOR,
        workspaceLogo: workspace.logo ?? null,
        trashRetentionDays: normalizeTrashRetentionDays(
          workspace.trashRetentionDays,
        ),
        userId: membership.userId.toString(),
        role: membership.role,
      };
    } catch (error) {
      console.error("Failed to fetch workspace membership:", error);
      throw new Error("Membership check failed");
    }
  },
);

export async function getWorkspacesByUser(userId: string) {
  try {
    await connectDB();

    const rows = await WorkspaceMember.aggregate<{
      role: string;
      workspace: {
        _id: mongoose.Types.ObjectId;
        name: string;
        slug: string;
        color?: string;
        logo?: string | null;
      };
    }>([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
        },
      },
      { $sort: { joinedAt: 1 } },
      {
        $lookup: {
          from: Workspace.collection.name,
          localField: "workspaceId",
          foreignField: "_id",
          as: "workspace",
        },
      },
      { $unwind: "$workspace" },
      {
        $project: {
          role: 1,
          "workspace._id": 1,
          "workspace.name": 1,
          "workspace.slug": 1,
          "workspace.color": 1,
          "workspace.logo": 1,
        },
      },
    ]);

    return rows.map((r) => ({
      _id: r.workspace._id.toString(),
      name: r.workspace.name,
      slug: r.workspace.slug,
      color: r.workspace.color ?? DEFAULT_WORKSPACE_COLOR,
      logo: r.workspace.logo ?? null,
      role: r.role ?? "member",
    }));
  } catch (error) {
    console.error("Failed to fetch user workspaces:", error);
    throw new Error("Failed to load workspaces");
  }
}
