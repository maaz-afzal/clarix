import {
  requireWorkspaceMember,
  hasPermission,
  canModifyTask,
} from "@/lib/authorization";
import { getProjectById } from "@/lib/dal/project";
import { getTasksByProject, getTaskFilters } from "@/lib/dal/task";
import { getWorkspaceMembers } from "@/lib/dal/members";
import { getLabelsByWorkspace } from "@/lib/dal/label";
import { notFound } from "next/navigation";
import TaskListView from "@/components/tasks/task-list-view";
import type { MemberRole } from "@/lib/authorization";
import type { Metadata } from "next";
import { getAuthorizedProjectName } from "@/lib/dal/metadata";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspaceSlug, projectId } = await params;
  const name = await getAuthorizedProjectName(workspaceSlug, projectId);
  return { title: name ? `Task List | ${name}` : "Task List" };
}

type Props = {
  params: Promise<{ workspaceSlug: string; projectId: string }>;
  searchParams: Promise<{
    status?: string;
    priority?: string;
    assignee?: string;
    label?: string;
    due?: string;
  }>;
};

export default async function ListPage({ params, searchParams }: Props) {
  const { workspaceSlug, projectId } = await params;
  const filters = await searchParams;

  const { user, membership } = await requireWorkspaceMember(workspaceSlug);
  const project = await getProjectById(projectId);

  if (!project || project.workspaceId !== membership.workspaceId) {
    notFound();
  }

  const [tasks, members, savedFilters, labels] = await Promise.all([
    getTasksByProject(projectId, {
      status: filters.status,
      priority: filters.priority,
      assigneeId: filters.assignee,
      labelId: filters.label,
    }),
    getWorkspaceMembers(membership.workspaceId),
    getTaskFilters(membership.workspaceId, user.id),
    getLabelsByWorkspace(membership.workspaceId),
  ]);

  const role = membership.role as MemberRole;
  const canManage = hasPermission(role, "task_create");
  const canDelete = hasPermission(role, "task_delete");

  const modifiableIds = tasks
    .filter((task) => canModifyTask(task, user.id, role))
    .map((task) => task._id);

  return (
    <TaskListView
      tasks={tasks}
      members={members}
      labels={labels}
      workspaceSlug={workspaceSlug}
      projectId={projectId}
      canManage={canManage}
      canDelete={canDelete}
      modifiableIds={modifiableIds}
      savedFilters={savedFilters}
    />
  );
}
