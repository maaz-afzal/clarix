"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { ArrowLeft } from "lucide-react";
import { checkWorkspaceName, createWorkspace } from "@/actions/workspace";
import { SubmitButton } from "@/components/auth/auth-ui";
import { buttonStyles } from "@/components/landing/shared";
import { cn } from "@/lib/utils";
import {
  createWorkspaceSchema,
  type CreateWorkspaceInput,
} from "@/lib/validations/workspace";
import { TemplateStep } from "./template-step";
import { useWizardDraft, type WizardDraft } from "./use-wizard-draft";
import { useWizardHistory } from "./use-wizard-history";
import { useWorkspaceName } from "./use-workspace-name";
import { BoardPreview, SidebarPreview } from "./wizard-preview";
import { HEADING_CLASS, LEAD_CLASS, WizardShell } from "./wizard-shell";
import { WorkspaceStep } from "./workspace-step";

const DESCRIPTIONS = [
  "Give your team a home. You can change these later.",
  "What will you work on? Pick the closest match.",
];

const DEFAULTS: CreateWorkspaceInput = {
  name: "",
  color: "#5e3f8f",
  template: "sample",
};

interface OnboardingWizardProps {
  userId: string;
  title: string;
  backHref?: string;
}

export function OnboardingWizard({
  userId,
  title,
  backHref,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const history = useWizardHistory(setStep);
  const [isPending, startTransition] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [hasMoved, setHasMoved] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: DEFAULTS,
  });

  const values = useWatch({ control });
  const name = values.name ?? "";
  const { isTaken, suggestions, markTaken } = useWorkspaceName(name);

  const clearDraft = useWizardDraft(
    `clarix-onboarding:${userId}`,
    { step, values: { ...DEFAULTS, ...values } },
    (saved: WizardDraft) => {
      reset({ ...DEFAULTS, ...saved.values });
      const valid = createWorkspaceSchema.safeParse(saved.values).success;
      setStep(valid && saved.step === 1 ? 1 : 0);
    },
  );

  useEffect(() => {
    if (hasMoved) headingRef.current?.focus();
  }, [hasMoved, step]);

  function onSubmit(data: CreateWorkspaceInput) {
    startTransition(async () => {
      try {
        if (step === 0) {
          const check = await checkWorkspaceName(data.name);
          if (check.success && !check.available) {
            markTaken(data.name, check.suggestions ?? []);
          } else {
            setHasMoved(true);
            history.forward();
          }
          return;
        }

        const result = await createWorkspace(data);

        if (!result.success) {
          if (result.suggestions) {
            markTaken(data.name, result.suggestions);
            setHasMoved(true);
            history.back();
            return;
          }
          toast.error(result.error || "Something went wrong!");
          return;
        }

        clearDraft();
        toast.success("Workspace successfully created");
        history.finish(result.slug!);
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });
  }

  const color = values.color ?? DEFAULTS.color!;

  return (
    <WizardShell
      step={step}
      action={
        backHref && (
          <Link href={backHref} className={buttonStyles("secondary", "sm")}>
            Cancel
          </Link>
        )
      }
      preview={
        step === 0 ? (
          <SidebarPreview name={name} color={color} />
        ) : (
          <BoardPreview
            name={name}
            color={color}
            template={values.template ?? "sample"}
          />
        )
      }
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <div key={step} className="motion-safe:animate-[step-in_0.3s_ease-out]">
          <h1 ref={headingRef} tabIndex={-1} className={HEADING_CLASS}>
            {step === 0 ? title : "Start with a project"}
          </h1>
          <p className={LEAD_CLASS}>{DESCRIPTIONS[step]}</p>

          {step === 0 ? (
            <WorkspaceStep
              register={register}
              errors={errors}
              name={name}
              disabled={isPending}
              isTaken={isTaken}
              suggestions={suggestions}
              onSelectName={(value) =>
                setValue("name", value, { shouldValidate: true })
              }
            />
          ) : (
            <TemplateStep register={register} disabled={isPending} />
          )}
        </div>

        <div className="mt-7 flex gap-3">
          {step === 1 && (
            <button
              type="button"
              disabled={isPending}
              onClick={history.back}
              className={cn(
                buttonStyles("secondary"),
                "max-sm:px-4 disabled:opacity-60",
              )}
            >
              <ArrowLeft className="size-4" aria-hidden />
              <span className="max-sm:sr-only">Back</span>
            </button>
          )}
          <div className="flex-1">
            <SubmitButton
              pending={isPending}
              pendingText={step === 0 ? "Checking..." : "Creating..."}
              disabled={isPending || isTaken || history.leaving}
            >
              {step === 0 ? "Continue" : "Create workspace"}
            </SubmitButton>
          </div>
        </div>
      </form>
    </WizardShell>
  );
}
