import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { acceptInvitation } from "@/actions/members";
import { ButtonLink } from "@/components/landing/shared";
import { StatusScreen } from "@/components/shared/status-screen";
import { SwitchAccount } from "./switch-account";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ token: string }>;
};

export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  const session = await auth();

  if (!session?.user) {
    redirect(`/login?callbackUrl=/invite/${token}`);
  }

  const result = await acceptInvitation(token);

  if (result.success && result.workspaceSlug) {
    redirect(`/${result.workspaceSlug}/dashboard`);
  }

  return (
    <StatusScreen
      mascot="thinking"
      title="This invite did not work"
      description={`${result.error || "Invitation is not valid"}. You are signed in as ${session.user.email}.`}
    >
      <SwitchAccount token={token} />
      <ButtonLink href="/onboarding" variant="secondary">
        Go to my workspace
      </ButtonLink>
    </StatusScreen>
  );
}
