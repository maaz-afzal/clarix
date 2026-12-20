import { requireWorkspaceMember } from "@/lib/authorization";
import { getWorkspaceActivity } from "@/lib/dal/activity";
import ActivityTimeline from "@/components/activity/activity-timeline";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Activity" };

type Props = {
  params: Promise<{ workspaceSlug: string }>;
};

export default async function ActivityPage({ params }: Props) {
  const { workspaceSlug } = await params;
  const { membership } = await requireWorkspaceMember(workspaceSlug);

  const { items, nextCursor } = await getWorkspaceActivity(
    membership.workspaceId,
    { limit: 25 },
  );

  return (
    <div className="p-6 w-full">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Activity</h1>
        <p className="text-sm text-muted-foreground mt-1">
          What&apos;s happened in this workspace
        </p>
      </div>

      <div className="max-w-3xl">
        <ActivityTimeline
          workspaceSlug={workspaceSlug}
          initialItems={items}
          initialCursor={nextCursor}
        />
      </div>
    </div>
  );
}
