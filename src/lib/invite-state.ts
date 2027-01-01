import type { InvitationPreview } from "@/lib/dal/invitations";

export type InviteOutcome =
  | "not_found"
  | "expired"
  | "used"
  | "already_member"
  | "sign_in"
  | "wrong_account"
  | "ready";

export function getInviteOutcome(
  invitation: InvitationPreview | null,
  session: { email?: string | null } | null,
  isMember: boolean,
  now: Date = new Date(),
): InviteOutcome {
  if (!invitation) return "not_found";

  if (session && isMember) return "already_member";

  if (invitation.status === "expired") return "expired";
  if (invitation.status !== "pending") return "used";
  if (new Date(invitation.expiresAt).getTime() <= now.getTime()) {
    return "expired";
  }
  if (!session) return "sign_in";

  const sessionEmail = session.email?.trim().toLowerCase();
  if (!sessionEmail || sessionEmail !== invitation.email.toLowerCase()) {
    return "wrong_account";
  }

  return "ready";
}
