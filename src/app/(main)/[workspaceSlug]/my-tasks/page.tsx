import { requireWorkspaceMember, canModifyTask } from "@/lib/authorization";
import { getMyTasksForWorkspace } from "@/lib/dal/task";
import MyTasksView from "@/components/tasks/my-tasks-view";
import type { MemberRole } from "@/lib/authorization";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Tasks" };

type Props = {
  params: Promise<{ workspaceSlug: string }>;
};

export default async function MyTasksPage({ params }: Props) {
  const { workspaceSlug } = await params;
  const { user, membership } = await requireWorkspaceMember(workspaceSlug);

  const tasks = await getMyTasksForWorkspace(
    membership.workspaceId,
    user.id,
  );
  const role = membership.role as MemberRole;
  const modifiableIds = tasks
    .filter((task) => canModifyTask(task, user.id, role))
    .map((task) => task._id);

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">My Tasks</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tasks assigned to you across {membership.workspaceName}
        </p>
      </div>

      <MyTasksView
        tasks={tasks}
        workspaceSlug={workspaceSlug}
        modifiableIds={modifiableIds}
      />
    </div>
  );
}
