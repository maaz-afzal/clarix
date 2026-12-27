import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  FolderKanban,
  ListChecks,
  Mail,
  Users,
} from "lucide-react";
import { ButtonLink } from "@/components/landing/shared";
import { ReadyPreview } from "@/components/onboarding/wizard-preview";
import {
  HEADING_CLASS,
  LEAD_CLASS,
  WizardShell,
} from "@/components/onboarding/wizard-shell";
import { requireWorkspaceMember } from "@/lib/authorization";
import { getOnboardingSummary } from "@/lib/dal/onboarding";

export const metadata: Metadata = {
  title: "Your workspace is ready",
};

export default async function OnboardingReadyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { membership } = await requireWorkspaceMember(slug);
  const summary = await getOnboardingSummary(membership.workspaceId);
  if (!summary) redirect("/onboarding");

  const stats = [
    { icon: FolderKanban, label: "Projects", value: summary.projects },
    { icon: ListChecks, label: "Tasks", value: summary.tasks },
    { icon: Users, label: "Members", value: summary.members },
    { icon: Mail, label: "Pending invites", value: summary.invites },
  ];

  return (
    <WizardShell
      step={3}
      preview={<ReadyPreview name={summary.name} color={summary.color} />}
    >
      <div className="motion-safe:animate-[step-in_0.3s_ease-out]">
        <h1 className={HEADING_CLASS}>{summary.name} is ready</h1>
        <p className={LEAD_CLASS}>
          Everything is set up. Here is what is waiting for you.
        </p>

        <dl className="grid grid-cols-2 gap-3">
          {stats.map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-3xl bg-oat p-5">
              <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                <Icon className="size-4 text-plum" aria-hidden />
                {label}
              </dt>
              <dd className="mt-2 font-(family-name:--font-display) text-3xl font-semibold">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <ButtonLink href={`/${summary.slug}/dashboard`} className="mt-7 w-full">
          Open dashboard
          <ArrowRight
            className="size-4 transition-transform group-hover/button:translate-x-1"
            aria-hidden
          />
        </ButtonLink>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          You can invite people later from{" "}
          <Link
            href={`/${summary.slug}/settings/members`}
            className="font-medium text-plum underline-offset-4 hover:underline"
          >
            member settings
          </Link>
        </p>
      </div>
    </WizardShell>
  );
}
