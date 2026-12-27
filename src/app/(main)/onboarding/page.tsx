import type { Metadata } from "next";

import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getWorkspacesByUser } from "@/lib/dal/workspace";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata: Metadata = {
  title: "Create Workspace",
};

export default async function OnboardingPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const workspaces = await getWorkspacesByUser(session.user.id);

  if (workspaces.length > 0) {
    redirect(`/${workspaces[0].slug}/dashboard`);
  }

  const firstName = session.user.name?.split(" ")[0];

  return (
    <OnboardingWizard
      userId={session.user.id}
      title={firstName ? `Welcome, ${firstName}` : "Welcome to Clarix"}
    />
  );
}
