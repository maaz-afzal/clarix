import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Clock, Mail, MailX, ShieldCheck } from "lucide-react";
import { auth } from "@/lib/auth";
import {
  getInvitationPreview,
  isWorkspaceMember,
  type InvitationPreview,
} from "@/lib/dal/invitations";
import { getInviteOutcome } from "@/lib/invite-state";
import {
  ROLE_LABELS,
  ROLE_SHORT_DESCRIPTION,
  roleWithArticle,
} from "@/lib/permissions";
import { displayFont } from "@/lib/fonts";
import { formatTimeUntil } from "@/lib/utils";
import { ButtonLink, Logo } from "@/components/landing/shared";
import { DotField } from "@/components/auth/dot-field";
import WorkspaceLogo from "@/components/shared/workspace-logo";
import { Envelope } from "../envelope";
import { SwitchAccount } from "./switch-account";
import { JoinWorkspaceButton } from "./join-workspace-button";

type Props = {
  params: Promise<{ token: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const invitation = await getInvitationPreview(token);

  return {
    title: invitation ? `Join ${invitation.workspace.name}` : "Invitation",
    description: invitation
      ? `You've been invited to join ${invitation.workspace.name} on Clarix.`
      : undefined,
    robots: { index: false, follow: false },
  };
}

function InviteShell({
  accent,
  children,
}: {
  accent?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${displayFont.variable} theme-public relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-oat p-4 sm:p-6`}
    >
      <DotField />
      <header className="mb-6">
        <Link href="/" aria-label="Clarix home" className="rounded-full">
          <Logo />
        </Link>
      </header>
      <main className="w-full max-w-md overflow-hidden rounded-[2.5rem] border bg-card shadow-[0_40px_80px_-50px_rgb(35_26_49/0.5)]">
        {accent && (
          <div
            aria-hidden
            className="h-1.5 w-full"
            style={{ backgroundColor: accent }}
          />
        )}
        <div className="px-6 py-8 sm:px-10 sm:py-10">{children}</div>
      </main>
    </div>
  );
}

function InvitationHeader({
  invitation,
  description,
}: {
  invitation: InvitationPreview;
  description: string;
}) {
  return (
    <div className="text-center">
      <Envelope>
        <WorkspaceLogo
          name={invitation.workspace.name}
          logo={invitation.workspace.logo}
          color={invitation.workspace.color}
          size={56}
          className="rounded-2xl shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_-8px_12px_rgb(0_0_0/0.15)]"
        />
      </Envelope>
      <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-plum uppercase">
        Workspace invitation
      </p>
      <h1 className="mt-2 font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance">
        {invitation.workspace.name}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function InvitationDetails({
  invitation,
}: {
  invitation: InvitationPreview;
}) {
  return (
    <ul className="mt-6 space-y-3 rounded-2xl bg-mist/60 p-4 text-left">
      <li className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-plum">
          <Mail className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Invitation for</p>
          <p className="text-sm font-medium break-all">{invitation.email}</p>
        </div>
      </li>
      <li className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-plum">
          <ShieldCheck className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Your role</p>
          <p className="text-sm font-medium">
            {ROLE_LABELS[invitation.role]}{" "}
            <span className="font-normal text-muted-foreground">
              · {ROLE_SHORT_DESCRIPTION[invitation.role]}
            </span>
          </p>
        </div>
      </li>
      {invitation.status === "pending" && (
        <li className="flex items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-plum">
            <Clock className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Expires</p>
            <p className="text-sm font-medium">
              {formatTimeUntil(invitation.expiresAt)}
            </p>
          </div>
        </li>
      )}
    </ul>
  );
}

function FallbackActions({
  token,
  signedIn,
}: {
  token: string;
  signedIn: boolean;
}) {
  if (signedIn) {
    return (
      <div className="mt-6 flex flex-col gap-3">
        <ButtonLink href="/onboarding" className="w-full">
          Go to my workspace
        </ButtonLink>
        <SwitchAccount
          token={token}
          variant="secondary"
          className="w-full"
        />
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-3">
      <ButtonLink href="/" className="w-full">
        Back to Clarix
      </ButtonLink>
      <ButtonLink href="/login" variant="secondary" className="w-full">
        Sign in
      </ButtonLink>
    </div>
  );
}

function InvalidInvite({ signedIn }: { signedIn: boolean }) {
  return (
    <InviteShell>
      <div className="text-center">
        <Envelope>
          <MailX className="size-9 text-destructive" />
        </Envelope>
        <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-plum uppercase">
          Invitation unavailable
        </p>
        <h1 className="mt-2 font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance">
          This invite link isn&apos;t valid
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          It may have been canceled or the link is incomplete. Ask a workspace
          admin to send you a new invitation.
        </p>
      </div>
      <div className="mt-7 flex flex-col gap-3">
        <ButtonLink href={signedIn ? "/onboarding" : "/"} className="w-full">
          {signedIn ? "Go to my workspace" : "Back to Clarix"}
        </ButtonLink>
        <ButtonLink
          href={signedIn ? "/" : "/login"}
          variant="secondary"
          className="w-full"
        >
          {signedIn ? "Back to home" : "Sign in"}
        </ButtonLink>
      </div>
    </InviteShell>
  );
}

export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  const [invitation, session] = await Promise.all([
    getInvitationPreview(token),
    auth(),
  ]);

  if (!invitation) {
    return <InvalidInvite signedIn={Boolean(session?.user)} />;
  }

  const sessionUser = session?.user ?? null;
  const isMember =
    sessionUser?.id
      ? await isWorkspaceMember(invitation.workspace._id, sessionUser.id)
      : false;
  const outcome = getInviteOutcome(invitation, sessionUser, isMember);

  if (outcome === "already_member") {
    redirect(`/${invitation.workspace.slug}/dashboard`);
  }

  const tokenPath = `/invite/${token}`;
  const loginHref = `/login?callbackUrl=${encodeURIComponent(tokenPath)}`;
  const registerHref = `/register?callbackUrl=${encodeURIComponent(tokenPath)}`;
  const inviter = invitation.invitedByName;
  const roleLabel = roleWithArticle(invitation.role);
  const signedIn = Boolean(sessionUser);

  if (outcome === "ready") {
    return (
      <InviteShell accent={invitation.workspace.color}>
        <InvitationHeader
          invitation={invitation}
          description={`${inviter} invited you to join as ${roleLabel}.`}
        />
        <InvitationDetails invitation={invitation} />
        <div className="mt-6 space-y-4">
          <JoinWorkspaceButton
            token={token}
            workspaceName={invitation.workspace.name}
          />
          <div className="space-y-1 text-center text-xs text-muted-foreground">
            <p>
              Signed in as{" "}
              <span className="font-medium break-all text-foreground">
                {sessionUser?.email ?? "your account"}
              </span>
            </p>
            <p>
              Not you?{" "}
              <SwitchAccount
                token={token}
                label="Use a different account"
                link
                className="text-xs"
              />
            </p>
          </div>
        </div>
      </InviteShell>
    );
  }

  if (outcome === "sign_in") {
    return (
      <InviteShell accent={invitation.workspace.color}>
        <InvitationHeader
          invitation={invitation}
          description={`${inviter} invited you to join as ${roleLabel}.`}
        />
        <InvitationDetails invitation={invitation} />
        <div className="mt-6 flex flex-col gap-3">
          <ButtonLink href={loginHref} className="w-full">
            Sign in to join
          </ButtonLink>
          <ButtonLink
            href={registerHref}
            variant="secondary"
            className="w-full"
          >
            Create an account
          </ButtonLink>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Use the email this invitation was sent to.
        </p>
      </InviteShell>
    );
  }

  if (outcome === "wrong_account") {
    return (
      <InviteShell accent={invitation.workspace.color}>
        <InvitationHeader
          invitation={invitation}
          description={`${inviter} invited you to join as ${roleLabel}.`}
        />
        <InvitationDetails invitation={invitation} />
        <div
          role="status"
          className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left text-amber-950"
        >
          <p className="text-sm font-semibold">
            This invite is for a different email
          </p>
          <p className="mt-1 text-xs leading-relaxed text-amber-900">
            You&apos;re signed in as{" "}
            <span className="font-medium break-all">
              {sessionUser?.email ?? "your account"}
            </span>
            . Sign in as{" "}
            <span className="font-medium break-all">{invitation.email}</span> to
            accept.
          </p>
        </div>
        <div className="mt-5 flex flex-col gap-3">
          <SwitchAccount token={token} className="w-full" />
          <ButtonLink
            href="/onboarding"
            variant="secondary"
            className="w-full"
          >
            Go to my workspace
          </ButtonLink>
        </div>
      </InviteShell>
    );
  }

  if (outcome === "expired") {
    return (
      <InviteShell accent={invitation.workspace.color}>
        <InvitationHeader
          invitation={invitation}
          description={`${inviter} invited you to join as ${roleLabel}, but this invitation has expired.`}
        />
        <InvitationDetails invitation={invitation} />
        <div
          role="status"
          className="mt-5 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-left"
        >
          <p className="text-sm font-semibold">Invitation expired</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {inviter} can send you a new invitation.
          </p>
        </div>
        <FallbackActions token={token} signedIn={signedIn} />
      </InviteShell>
    );
  }

  return (
    <InviteShell accent={invitation.workspace.color}>
      <InvitationHeader
        invitation={invitation}
        description={`${inviter} invited you to join as ${roleLabel}.`}
      />
      <InvitationDetails invitation={invitation} />
      <div
        role="status"
        className="mt-5 rounded-2xl border border-border bg-mist/60 p-4 text-left"
      >
        <p className="text-sm font-semibold">Invitation already accepted</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          If you still need access, ask {inviter} to send you a new invitation.
        </p>
      </div>
      <FallbackActions token={token} signedIn={signedIn} />
    </InviteShell>
  );
}
