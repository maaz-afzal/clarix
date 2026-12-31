import { requireWorkspaceMember, hasPermission } from "@/lib/authorization";
import { getTrashForWorkspace } from "@/lib/dal/trash";
import TrashView from "@/components/trash/trash-view";
import type { MemberRole } from "@/lib/authorization";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Trash" };

type Props = {
  params: Promise<{ workspaceSlug: string }>;
};

export default async function TrashPage({ params }: Props) {
  const { workspaceSlug } = await params;
  const { membership } = await requireWorkspaceMember(workspaceSlug);

  const trash = await getTrashForWorkspace(membership.workspaceId);
  const canManage = hasPermission(
    membership.role as MemberRole,
    "task_delete",
  );

  return (
    <div className="p-6 w-full">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Trash</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Deleted projects and tasks from {membership.workspaceName}. Restore
          them or delete them permanently.
        </p>
      </div>

      <TrashView
        workspaceSlug={workspaceSlug}
        tasks={trash.tasks}
        projects={trash.projects}
        canManage={canManage}
      />
    </div>
  );
}
