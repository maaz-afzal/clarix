"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { Check, Copy, Plus, X } from "lucide-react";
import { inviteMember } from "@/actions/members";
import { SubmitButton } from "@/components/auth/auth-ui";
import { buttonStyles } from "@/components/landing/shared";
import { cn } from "@/lib/utils";
import { inviteMemberSchema } from "@/lib/validations/members";
import { RoleSelect, type Role } from "./role-select";
import { TeamPreview } from "./wizard-preview";
import { HEADING_CLASS, LEAD_CLASS, WizardShell } from "./wizard-shell";

const START_ROWS = 3;
const MAX_ROWS = 10;

interface Invite {
  email: string;
  role: Role;
}

type Outcome = { url: string } | { error: string };

const EMPTY: Invite = { email: "", role: "member" };

const FIELD =
  "h-12 rounded-full border bg-paper text-base outline-none transition focus:border-plum focus:bg-white focus:ring-4 focus:ring-lilac/45 read-only:text-muted-foreground disabled:opacity-60 aria-invalid:border-destructive sm:text-sm";

const normalize = (email: string) => email.trim().toLowerCase();

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const [blocked, setBlocked] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setBlocked(true);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pl-4 text-xs">
      <span className="font-medium text-[#3d6354]">Invite created</span>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium hover:border-ink/30 focus-visible:outline-2 focus-visible:outline-plum"
      >
        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
        {copied ? "Copied" : "Copy invite link"}
      </button>
      {blocked && <span className="w-full break-all select-all">{url}</span>}
    </div>
  );
}

export function InviteStep({
  slug,
  name,
  color,
  pending,
}: {
  slug: string;
  name: string;
  color: string;
  pending: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const { register, control, handleSubmit, setFocus } = useForm<{
    invites: Invite[];
  }>({
    defaultValues: {
      invites: Array.from({ length: START_ROWS }, () => ({ ...EMPTY })),
    },
  });
  const { fields, append, remove, update } = useFieldArray({
    control,
    name: "invites",
  });
  const rows = useWatch({ control, name: "invites" });

  const isSent = (email: string) => {
    const outcome = outcomes[normalize(email)];
    return !!outcome && "url" in outcome;
  };
  const typed = rows.map((row) => normalize(row.email)).filter(Boolean);
  const unsent = typed.filter((email) => !isSent(email));
  const readyUrl = `/onboarding/${slug}/ready`;

  function removeRow(index: number) {
    if (fields.length === 1) {
      update(0, { ...EMPTY });
    } else {
      remove(index);
    }
    const next = Math.max(0, Math.min(index, fields.length - 2));
    setTimeout(() => setFocus(`invites.${next}.email`));
  }

  function onSubmit({ invites }: { invites: Invite[] }) {
    if (unsent.length === 0) {
      router.push(readyUrl);
      return;
    }

    startTransition(async () => {
      const next: Record<string, Outcome> = { ...outcomes };
      const seen = new Set<string>();
      let failed = 0;

      for (const invite of invites) {
        const email = normalize(invite.email);
        if (!email || seen.has(email) || isSent(email)) continue;
        seen.add(email);

        const parsed = inviteMemberSchema.safeParse({ ...invite, email });
        try {
          const result = parsed.success
            ? await inviteMember(slug, parsed.data)
            : { success: false, error: parsed.error.issues[0].message };

          if (result.success && "inviteUrl" in result && result.inviteUrl) {
            next[email] = { url: result.inviteUrl };
          } else {
            failed++;
            next[email] = {
              error: result.error || "Could not send invitation",
            };
          }
        } catch {
          failed++;
          next[email] = { error: "Could not send invitation" };
        }
        setOutcomes({ ...next });
      }

      if (failed === 0) {
        toast.success("Invitations created");
      }
    });
  }

  return (
    <WizardShell
      step={2}
      action={
        <Link href={readyUrl} className={buttonStyles("secondary", "sm")}>
          Skip for now
        </Link>
      }
      preview={
        <TeamPreview name={name} color={color} emails={[...new Set(typed)]} />
      }
    >
      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="motion-safe:animate-[step-in_0.3s_ease-out]"
      >
        <h1 className={HEADING_CLASS}>Invite your team</h1>
        <p className={LEAD_CLASS}>
          Work is easier together. Copy a link if the email does not arrive.
        </p>

        {pending > 0 && Object.keys(outcomes).length === 0 && (
          <p className="mb-4 rounded-full bg-mist px-4 py-2.5 text-xs">
            {pending} {pending === 1 ? "invitation is" : "invitations are"}{" "}
            already waiting to be accepted.
          </p>
        )}

        <div className="space-y-3">
          {fields.map((field, index) => {
            const email = normalize(rows[index]?.email ?? "");
            const duplicate =
              !!email &&
              typed.indexOf(email) < typed.lastIndexOf(email) &&
              rows.findIndex((row) => normalize(row.email) === email) !== index;
            const outcome = email && !duplicate ? outcomes[email] : undefined;
            const sent = !!outcome && "url" in outcome;
            const error = duplicate
              ? "Already listed above"
              : outcome && "error" in outcome
                ? outcome.error
                : null;

            return (
              <div key={field.id} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    placeholder="Email address"
                    aria-label={`Email of teammate ${index + 1}`}
                    aria-invalid={!!error}
                    readOnly={sent}
                    disabled={isPending}
                    className={cn(FIELD, "min-w-0 flex-1 px-4 sm:px-5")}
                    {...register(`invites.${index}.email`)}
                  />
                  <Controller
                    control={control}
                    name={`invites.${index}.role`}
                    render={({ field: role }) => (
                      <RoleSelect
                        value={role.value}
                        onChange={role.onChange}
                        disabled={isPending || sent}
                        label={`Role of teammate ${index + 1}`}
                      />
                    )}
                  />
                  {sent ? (
                    <span
                      className="flex size-9 shrink-0 items-center justify-center self-center text-[#3d6354]"
                      aria-hidden
                    >
                      <Check className="size-4" />
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => removeRow(index)}
                      aria-label={`Remove teammate ${index + 1}`}
                      className="flex size-9 shrink-0 items-center justify-center self-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-plum disabled:opacity-50"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  )}
                </div>
                <div aria-live="polite">
                  {error && (
                    <p className="pl-4 text-xs text-destructive">{error}</p>
                  )}
                  {outcome && "url" in outcome && (
                    <CopyLink url={outcome.url} />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {fields.length < MAX_ROWS && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => append({ ...EMPTY }, { shouldFocus: true })}
            className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-plum hover:bg-mist focus-visible:outline-2 focus-visible:outline-plum"
          >
            <Plus className="size-4" aria-hidden />
            Add another
          </button>
        )}

        <div className="mt-6">
          <SubmitButton pending={isPending} pendingText="Inviting...">
            {unsent.length > 0 ? "Send invites" : "Continue"}
          </SubmitButton>
        </div>
      </form>
    </WizardShell>
  );
}
