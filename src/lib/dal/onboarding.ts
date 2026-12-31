import connectDB from "@/lib/db";
import Workspace from "@/models/Workspace";
import WorkspaceMember from "@/models/WorkspaceMember";
import Invitation from "@/models/Invitation";
import Project from "@/models/Project";
import Task from "@/models/Task";

export async function getOnboardingSummary(workspaceId: string) {
  await connectDB();

  const [workspace, members, invites, projects, tasks] = await Promise.all([
    Workspace.findById(workspaceId).select("name color slug").lean(),
    WorkspaceMember.countDocuments({ workspaceId }),
    Invitation.countDocuments({
      workspaceId,
      status: "pending",
      expiresAt: { $gt: new Date() },
    }),
    Project.countDocuments({ workspaceId, deletedAt: null }),
    Task.countDocuments({ workspaceId, deletedAt: null }),
  ]);

  if (!workspace) return null;

  return {
    name: workspace.name,
    slug: workspace.slug,
    color: workspace.color,
    members,
    invites,
    projects,
    tasks,
  };
}
