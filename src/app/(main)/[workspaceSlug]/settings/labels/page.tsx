import { requireWorkspaceMember, hasPermission } from "@/lib/authorization";
import { getLabelsByWorkspace } from "@/lib/dal/label";
import LabelManager from "@/components/settings/label-manager";
import type { MemberRole } from "@/lib/authorization";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Labels" };

type Props = {
  params: Promise<{ workspaceSlug: string }>;
};

export default async function LabelsSettingsPage({ params }: Props) {
  const { workspaceSlug } = await params;
  const { membership } = await requireWorkspaceMember(workspaceSlug);

  if (!hasPermission(membership.role as MemberRole, "label_manage")) {
    redirect(`/${workspaceSlug}/settings`);
  }

  const labels = await getLabelsByWorkspace(membership.workspaceId);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Labels</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Workspace-wide labels for tasks. Members can apply them from the task
          sidebar.
        </p>
      </div>

      <LabelManager workspaceSlug={workspaceSlug} initialLabels={labels} />
    </div>
  );
}
