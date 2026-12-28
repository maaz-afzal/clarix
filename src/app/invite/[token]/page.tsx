import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { acceptInvitation } from "@/actions/members";
import { ButtonLink } from "@/components/landing/shared";
import { MailX } from "lucide-react";
import { displayFont } from "@/lib/fonts";
import { Envelope } from "../envelope";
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
    <div
      className={`${displayFont.variable} theme-public flex min-h-dvh items-center justify-center bg-oat p-4`}
    >
      <main className="w-full max-w-md rounded-[2.5rem] border bg-card px-6 py-10 text-center shadow-[0_40px_80px_-50px_rgb(35_26_49/0.5)] sm:px-10">
        <Envelope>
          <MailX className="size-9 text-destructive" />
        </Envelope>
        <h1 className="mt-8 font-(family-name:--font-display) text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          This invite did not work
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {result.error || "Invitation is not valid"}.
        </p>
        <p className="mt-4 rounded-full bg-mist px-4 py-2 text-xs break-all">
          Signed in as {session.user.email}
        </p>
        <div className="mt-7 flex flex-col gap-3">
          <SwitchAccount token={token} />
          <ButtonLink href="/onboarding" variant="secondary">
            Go to my workspace
          </ButtonLink>
        </div>
      </main>
    </div>
  );
}
