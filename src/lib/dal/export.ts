import { auth } from "@/lib/auth";
import connectDB from "@/lib/db";
import mongoose from "mongoose";
import Task from "@/models/Task";
import { getWorkspaceMembership } from "@/lib/dal/workspace";
import { findProjectInWorkspace } from "@/lib/resource-access";
import {
  getTasksByProject,
  getTasksByWorkspace,
  type TaskItem,
} from "@/lib/dal/task";
import {
  getProjectAnalytics,
  type ProjectAnalytics,
} from "@/lib/dal/analytics";
import { getProjectsByWorkspace } from "@/lib/dal/project";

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

  const membership = await getWorkspaceMembership(
    workspaceSlug,
    session.user.id,
  );
  if (!membership) return null;

  const project = await findProjectInWorkspace(
    projectId,
    membership.workspaceId,
  );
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

  const membership = await getWorkspaceMembership(
    workspaceSlug,
    session.user.id,
  );
  if (!membership) return null;

  const project = await findProjectInWorkspace(
    projectId,
    membership.workspaceId,
  );
  if (!project) return null;

  const [tasks, analytics] = await Promise.all([
    getTasksByProject(projectId),
    getProjectAnalytics(projectId, membership.workspaceId),
  ]);

  return { project: toExportProjectInfo(project), tasks, analytics };
}

export interface ExportWorkspaceInfo {
  _id: string;
  name: string;
}

export interface WorkspaceTaskRow extends TaskItem {
  projectName: string;
}

export interface AuthorizedWorkspaceExport {
  workspace: ExportWorkspaceInfo;
  tasks: WorkspaceTaskRow[];
}

export interface ProjectSummaryRow {
  _id: string;
  name: string;
  status: string;
  taskCount: number;
  completedCount: number;
  overdueCount: number;
}

export interface AuthorizedWorkspaceReport {
  workspace: ExportWorkspaceInfo;
  projects: ProjectSummaryRow[];
  totals: { taskCount: number; completedCount: number; overdueCount: number };
}

async function getOverdueCountsByProject(
  workspaceId: string,
): Promise<{ projectId: string; count: number }[]> {
  await connectDB();

  const rows = await Task.aggregate([
    {
      $match: {
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        deletedAt: null,
        status: { $ne: "done" },
        dueDate: { $lt: new Date() },
      },
    },
    { $group: { _id: "$projectId", count: { $sum: 1 } } },
  ]);

  return rows.map((r) => ({ projectId: r._id.toString(), count: r.count }));
}
export async function getAuthorizedWorkspaceForExport(
  workspaceSlug: string,
): Promise<AuthorizedWorkspaceExport | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await getWorkspaceMembership(
    workspaceSlug,
    session.user.id,
  );
  if (!membership) return null;

  const [projects, tasks] = await Promise.all([
    getProjectsByWorkspace(membership.workspaceId),
    getTasksByWorkspace(membership.workspaceId),
  ]);

  const projectNameById = new Map(projects.map((p) => [p._id, p.name]));

  const rows: WorkspaceTaskRow[] = tasks.map((task) => ({
    ...task,
    projectName: projectNameById.get(task.projectId) ?? "Unknown project",
  }));

  return {
    workspace: { _id: membership.workspaceId, name: membership.workspaceName },
    tasks: rows,
  };
}
export async function getAuthorizedWorkspaceReport(
  workspaceSlug: string,
): Promise<AuthorizedWorkspaceReport | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await getWorkspaceMembership(
    workspaceSlug,
    session.user.id,
  );
  if (!membership) return null;

  const [projects, overdueRows] = await Promise.all([
    getProjectsByWorkspace(membership.workspaceId),
    getOverdueCountsByProject(membership.workspaceId),
  ]);

  const overdueByProject = new Map(
    overdueRows.map((r) => [r.projectId, r.count]),
  );

  const projectSummaries: ProjectSummaryRow[] = projects.map((p) => ({
    _id: p._id,
    name: p.name,
    status: p.status,
    taskCount: p.taskCount,
    completedCount: p.completedCount,
    overdueCount: overdueByProject.get(p._id) ?? 0,
  }));

  const totals = projectSummaries.reduce(
    (acc, p) => ({
      taskCount: acc.taskCount + p.taskCount,
      completedCount: acc.completedCount + p.completedCount,
      overdueCount: acc.overdueCount + p.overdueCount,
    }),
    { taskCount: 0, completedCount: 0, overdueCount: 0 },
  );

  return {
    workspace: { _id: membership.workspaceId, name: membership.workspaceName },
    projects: projectSummaries,
    totals,
  };
}
