import { auth } from "@/lib/auth";
import { getWorkspaceMembership } from "@/lib/dal/workspace";
import { findProjectInWorkspace } from "@/lib/resource-access";
import { getTasksByProject, type TaskItem } from "@/lib/dal/task";
import { getProjectAnalytics, type ProjectAnalytics } from "@/lib/dal/analytics";

export interface ExportProjectInfo {
  _id: string;
  name: string;
  description?: string;
  status: string;
  createdAt: string;
}

export interface AuthorizedProjectExport {
  project: ExportProjectInfo;
  tasks: TaskItem[];
}

export interface AuthorizedProjectReport extends AuthorizedProjectExport {
  analytics: ProjectAnalytics;
}

function toExportProjectInfo(project: {
  _id: { toString(): string };
  name: string;
  description?: string;
  status: string;
  createdAt: Date;
}): ExportProjectInfo {
  return {
    _id: project._id.toString(),
    name: project.name,
    description: project.description,
    status: project.status,
    createdAt: project.createdAt.toISOString(),
  };
}

export async function getAuthorizedProjectForExport(
  workspaceSlug: string,
  projectId: string,
): Promise<AuthorizedProjectExport | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await getWorkspaceMembership(workspaceSlug, session.user.id);
  if (!membership) return null;

  const project = await findProjectInWorkspace(projectId, membership.workspaceId);
  if (!project) return null;

  const tasks = await getTasksByProject(projectId);

  return { project: toExportProjectInfo(project), tasks };
}

export async function getAuthorizedProjectReport(
  workspaceSlug: string,
  projectId: string,
): Promise<AuthorizedProjectReport | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await getWorkspaceMembership(workspaceSlug, session.user.id);
  if (!membership) return null;

  const project = await findProjectInWorkspace(projectId, membership.workspaceId);
  if (!project) return null;

  const [tasks, analytics] = await Promise.all([
    getTasksByProject(projectId),
    getProjectAnalytics(projectId, membership.workspaceId),
  ]);

  return { project: toExportProjectInfo(project), tasks, analytics };
}
