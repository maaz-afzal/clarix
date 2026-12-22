"use client";

import { useTransition } from "react";
import { formatRelativeTime, formatTimeUntil } from "@/lib/utils";
import {
  removeMember,
  updateMemberRole,
  cancelInvitation,
  resendInvitation,
} from "@/actions/members";
import type { MemberWithUser, PendingInvitation } from "@/lib/dal/members";
import { notifyResult } from "@/lib/notify";
import UserAvatar from "@/components/shared/user-avatar";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";

interface MembersListProps {
  workspaceSlug: string;
  workspaceId: string;
  members: MemberWithUser[];
  pendingInvitations: PendingInvitation[];
  currentUserId: string;
  currentUserRole: string;
}

function MemberRow({
  member,
  workspaceSlug,
  currentUserId,
  currentUserRole,
}: {
  member: MemberWithUser;
  workspaceSlug: string;
  currentUserId: string;
  currentUserRole: string;
}) {
  const [isPending, startTransition] = useTransition();

  const canManage =
    ["owner", "admin"].includes(currentUserRole) &&
    member.userId !== currentUserId &&
    member.role !== "owner";

  const canChangeRole = currentUserRole === "owner" && canManage;

  function handleRemove() {
    if (!confirm(`Remove ${member.user.name}?`)) return;
    startTransition(async () => {
      const result = await removeMember(workspaceSlug, member.userId);
      notifyResult(result, "Member removed");
    });
  }

  function handleRoleChange(newRole: string) {
    startTransition(async () => {
      const result = await updateMemberRole(
        workspaceSlug,
        member.userId,
        newRole,
      );
      notifyResult(result, "Role updated");
    });
  }

  return (
    <div className="flex items-center gap-3 py-3 border-b last:border-0">
      {/* Avatar */}
      <UserAvatar
        name={member.user.name}
        image={member.user.image}
        size={32}
        decorative
      />

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{member.user.name}</p>
        <p className="text-xs text-muted-foreground truncate">
          {member.user.email}
        </p>
      </div>

      {/* Role */}
      <div className="flex items-center gap-2">
        {canChangeRole ? (
          <select
            value={member.role}
            onChange={(e) => handleRoleChange(e.target.value)}
            disabled={isPending}
            className="text-xs border rounded px-2 py-1 bg-background disabled:opacity-50"
          >
            <option value="admin">Admin</option>
            <option value="member">Member</option>
          </select>
        ) : (
          <span className="text-xs px-2 py-1 bg-muted rounded capitalize">
            {member.role}
          </span>
        )}

        {canManage && (
          <button
            onClick={handleRemove}
            disabled={isPending}
            className="text-xs text-destructive hover:underline disabled:opacity-50"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

export default function MembersList({
  workspaceSlug,
  workspaceId,
  members,
  pendingInvitations,
  currentUserId,
  currentUserRole,
}: MembersListProps) {
  const [isPending, startTransition] = useTransition();

  useWorkspaceRealtime(workspaceId);

  function handleCancelInvitation(invitationId: string) {
    startTransition(async () => {
      const result = await cancelInvitation(workspaceSlug, invitationId);
      notifyResult(result, "Invitation canceled");
    });
  }

  function handleResendInvitation(invitationId: string) {
    startTransition(async () => {
      const result = await resendInvitation(workspaceSlug, invitationId);
      notifyResult(result, "Invitation resent");
    });
  }

  return (
    <div className="space-y-6">
      {/* Active Members */}
      <div>
        <h3 className="text-sm font-medium mb-3">Members ({members.length})</h3>
        <div className="border rounded-lg px-4">
          {members.map((member) => (
            <MemberRow
              key={member.memberId}
              member={member}
              workspaceSlug={workspaceSlug}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
            />
          ))}
        </div>
      </div>

      {/* Pending Invitations */}
      {pendingInvitations.length > 0 && (
        <div>
          <h3 className="text-sm font-medium mb-3">
            Pending Invitations ({pendingInvitations.length})
          </h3>
          <div className="border rounded-lg px-4">
            {pendingInvitations.map((inv) => (
              <div
                key={inv._id}
                className="flex items-center gap-3 py-3 border-b last:border-0"
              >
                <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <span className="text-xs text-muted-foreground">?</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{inv.email}</p>
                  <p className="text-xs text-muted-foreground">
                    Invited by {inv.invitedBy} ·{" "}
                    {formatRelativeTime(inv.createdAt)} · Expires{" "}
                    {formatTimeUntil(inv.expiresAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2 py-1 bg-yellow-500/10 text-yellow-600 rounded capitalize">
                    {inv.role} · Pending
                  </span>
                  <button
                    onClick={() => handleResendInvitation(inv._id)}
                    disabled={isPending}
                    className="text-xs text-primary hover:underline disabled:opacity-50"
                  >
                    Resend
                  </button>
                  <button
                    onClick={() => handleCancelInvitation(inv._id)}
                    disabled={isPending}
                    className="text-xs text-destructive hover:underline disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
