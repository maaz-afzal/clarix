"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { Check, Link2, Plus, X } from "lucide-react";
import { inviteMember } from "@/actions/members";
import { SubmitButton } from "@/components/auth/auth-ui";
import { buttonStyles } from "@/components/landing/shared";
import { cn } from "@/lib/utils";
import { inviteMemberSchema } from "@/lib/validations/members";
import { RoleSelect, type Role } from "./role-select";
import { TeamPreview } from "./wizard-preview";
import { HEADING_CLASS, LEAD_CLASS, WizardShell } from "./wizard-shell";

const MAX_ROWS = 10;

interface Invite {
  email: string;
  role: Role;
}

type Sent = Invite & { url: string };

const EMPTY: Invite = { email: "", role: "member" };

const FIELD =
  "h-12 rounded-full border bg-paper text-base outline-none transition focus:border-plum focus:bg-white focus:ring-4 focus:ring-lilac/45 read-only:text-muted-foreground disabled:opacity-60 aria-invalid:border-destructive sm:text-sm";

const normalize = (email: string) => email.trim().toLowerCase();

function SentInvite({ invite }: { invite: Sent }) {
  const [copied, setCopied] = useState(false);
  const [blocked, setBlocked] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setBlocked(true);
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-2.5 pr-2.5 pl-3 motion-safe:animate-[step-in_0.3s_ease-out]">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist text-xs font-bold text-plum uppercase">
        {invite.email.slice(0, 2)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {invite.email}
        </span>
        <span className="block text-xs text-muted-foreground capitalize">
          {invite.role}
        </span>
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy invite link for ${invite.email}`}
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-plum",
          copied ? "bg-[#e3efe9] text-[#2f5546]" : "bg-oat hover:bg-mist",
        )}
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden />
        ) : (
          <Link2 className="size-3.5" aria-hidden />
        )}
        <span className="max-sm:sr-only">
          {copied ? "Copied" : "Copy link"}
        </span>
      </button>
      {blocked && (
        <span className="w-full text-xs break-all select-all">
          {invite.url}
        </span>
      )}
    </li>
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
  const [sent, setSent] = useState<Sent[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { register, control, handleSubmit, setFocus, reset } = useForm<{
    invites: Invite[];
  }>({
    defaultValues: { invites: [{ ...EMPTY }] },
  });
  const { fields, append, remove, update } = useFieldArray({
    control,
    name: "invites",
  });
  const rows = useWatch({ control, name: "invites" });

  const invited = new Set(sent.map((invite) => invite.email));
  const typed = rows.map((row) => normalize(row.email)).filter(Boolean);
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
    if (typed.length === 0) {
      router.push(readyUrl);
      return;
    }

    startTransition(async () => {
      const failed: Invite[] = [];
      const problems: Record<string, string> = {};
      const seen = new Set(invited);
      let created = 0;

      for (const invite of invites) {
        const email = normalize(invite.email);
        if (!email || seen.has(email)) continue;
        seen.add(email);

        const parsed = inviteMemberSchema.safeParse({ ...invite, email });
        let error = "Could not send invitation";
        try {
          const result = parsed.success
            ? await inviteMember(slug, parsed.data)
            : { success: false, error: parsed.error.issues[0].message };

          if (result.success && "inviteUrl" in result && result.inviteUrl) {
            const url = result.inviteUrl;
            setSent((list) => [...list, { email, role: invite.role, url }]);
            created++;
            continue;
          }
          error = result.error || error;
        } catch {}
        problems[email] = error;
        failed.push(invite);
      }

      setErrors(problems);
      reset({ invites: failed.length > 0 ? failed : [{ ...EMPTY }] });
      if (created > 0 && failed.length === 0) {
        toast.success(created === 1 ? "Invite created" : "Invites created");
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
        <TeamPreview
          name={name}
          color={color}
          emails={[...new Set([...invited, ...typed])]}
        />
      }
    >
      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="motion-safe:animate-[step-in_0.3s_ease-out]"
      >
        <h1 className={HEADING_CLASS}>Invite your team</h1>
        <p className={LEAD_CLASS}>
          Work is easier together. You can also share each invite as a link.
        </p>

        {pending > 0 && sent.length === 0 && (
          <p className="mb-4 rounded-full bg-mist px-4 py-2.5 text-xs">
            {pending} {pending === 1 ? "invitation is" : "invitations are"}{" "}
            already waiting to be accepted.
          </p>
        )}

        <div className="space-y-3">
          {fields.map((field, index) => {
            const email = normalize(rows[index]?.email ?? "");
            const repeated =
              !!email &&
              rows.findIndex((row) => normalize(row.email) === email) !== index;
            const error = !email
              ? null
              : invited.has(email)
                ? "Already invited"
                : repeated
                  ? "Already listed above"
                  : errors[email];
            const removable = fields.length > 1 || !!email;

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
                        disabled={isPending}
                        label={`Role of teammate ${index + 1}`}
                      />
                    )}
                  />
                  {removable && (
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

        <div aria-live="polite">
          {sent.length > 0 && (
            <section className="mt-5">
              <h2 className="pl-1 text-xs font-semibold text-muted-foreground">
                Invited ({sent.length})
              </h2>
              <ul className="mt-2 max-h-52 divide-y overflow-y-auto rounded-3xl border">
                {sent.map((invite) => (
                  <SentInvite key={invite.email} invite={invite} />
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="mt-6">
          <SubmitButton pending={isPending} pendingText="Inviting...">
            {typed.length === 0
              ? "Continue"
              : typed.length === 1
                ? "Send invite"
                : "Send invites"}
          </SubmitButton>
        </div>
      </form>
    </WizardShell>
  );
}
