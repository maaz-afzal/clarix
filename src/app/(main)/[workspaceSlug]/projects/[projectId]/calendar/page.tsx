import { requireWorkspaceMember } from "@/lib/authorization";
import { getProjectById } from "@/lib/dal/project";
import { getTasksByProject } from "@/lib/dal/task";
import { notFound } from "next/navigation";
import CalendarView from "@/components/tasks/calendar-view";
import type { Metadata } from "next";
import { getAuthorizedProjectName } from "@/lib/dal/metadata";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspaceSlug, projectId } = await params;
  const name = await getAuthorizedProjectName(workspaceSlug, projectId);
  return { title: name ? `Calendar | ${name}` : "Calendar" };
}

type Props = {
  params: Promise<{ workspaceSlug: string; projectId: string }>;
};

export default async function CalendarPage({ params }: Props) {
  const { workspaceSlug, projectId } = await params;

  const { user, membership } = await requireWorkspaceMember(workspaceSlug);

  const project = await getProjectById(projectId);
  if (!project || project.workspaceId !== membership.workspaceId) {
    notFound();
  }

  const tasks = await getTasksByProject(projectId);

  return (
    <CalendarView
      tasks={tasks}
      workspaceSlug={workspaceSlug}
      projectId={projectId}
      currentUserId={user.id}
      role={membership.role}
    />
  );
}
