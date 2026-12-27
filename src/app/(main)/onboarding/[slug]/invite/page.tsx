import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InviteStep } from "@/components/onboarding/invite-step";
import { requireWorkspaceAdmin } from "@/lib/authorization";
import { getOnboardingSummary } from "@/lib/dal/onboarding";

export const metadata: Metadata = {
  title: "Invite your team",
};

export default async function OnboardingInvitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { membership } = await requireWorkspaceAdmin(slug);
  const summary = await getOnboardingSummary(membership.workspaceId);
  if (!summary) redirect("/onboarding");

  return (
    <InviteStep
      slug={slug}
      name={summary.name}
      color={summary.color}
      pending={summary.invites}
    />
  );
}
