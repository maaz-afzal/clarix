import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { getWorkspacesByUser } from "@/lib/dal/workspace";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "New Workspace",
};

export default async function NewWorkspacePage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const workspaces = await getWorkspacesByUser(session.user.id);
  const backHref = workspaces[0]
    ? `/${workspaces[0].slug}/dashboard`
    : "/onboarding";

  return (
    <OnboardingWizard
      userId={session.user.id}
      title="Create a new workspace"
      backHref={backHref}
    />
  );
}
