import { requireWorkspaceMember, hasPermission } from "@/lib/authorization";
import { getWorkspaceMembers, getPendingInvitations } from "@/lib/dal/members";
import InviteMemberForm from "@/components/members/invite-member-form";
import MembersList from "@/components/members/members-list";
import { ROLE_PERMISSION_SUMMARY } from "@/lib/permissions";
import type { MemberRole } from "@/lib/authorization";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Members" };

type Props = {
  params: Promise<{ workspaceSlug: string }>;
};

export default async function MembersPage({ params }: Props) {
  const { workspaceSlug } = await params;
  const { user, membership } = await requireWorkspaceMember(workspaceSlug);

  const canInvite = hasPermission(
    membership.role as MemberRole,
    "member_invite",
  );

  const [members, pendingInvitations] = await Promise.all([
    getWorkspaceMembers(membership.workspaceId),
    canInvite
      ? getPendingInvitations(membership.workspaceId)
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      {/* Invite Section */}
      {canInvite && (
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">Invite Members</h2>
            <p className="text-sm text-muted-foreground">
              Invite team members to the workspace
            </p>
          </div>
          <InviteMemberForm workspaceSlug={workspaceSlug} />
        </div>
      )}

      {/* Members List */}
      <MembersList
        workspaceSlug={workspaceSlug}
        workspaceId={membership.workspaceId}
        members={members}
        pendingInvitations={pendingInvitations}
        currentUserId={user.id}
        currentUserRole={membership.role}
      />

      {/* Roles & permissions reference */}
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">Roles &amp; permissions</h2>
          <p className="text-sm text-muted-foreground">
            What each role can do in this workspace
          </p>
        </div>

        <div className="border rounded-lg p-4 grid gap-5 sm:grid-cols-3">
          {(Object.keys(ROLE_PERMISSION_SUMMARY) as MemberRole[]).map(
            (role) => (
              <div key={role}>
                <p className="text-sm font-medium capitalize">{role}</p>
                <ul className="mt-1.5 space-y-1">
                  {ROLE_PERMISSION_SUMMARY[role].map((item) => (
                    <li
                      key={item}
                      className="flex gap-1.5 text-xs text-muted-foreground"
                    >
                      <span className="text-primary" aria-hidden="true">
                        ·
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
