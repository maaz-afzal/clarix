"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { ArrowLeft } from "lucide-react";
import { checkWorkspaceName, createWorkspace } from "@/actions/workspace";
import { SubmitButton } from "@/components/auth/auth-ui";
import { Logo, buttonStyles } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import {
  createWorkspaceSchema,
  type CreateWorkspaceInput,
} from "@/lib/validations/workspace";
import { TemplateStep } from "./template-step";
import { useWizardDraft, type WizardDraft } from "./use-wizard-draft";
import { useWorkspaceName } from "./use-workspace-name";
import { WizardPreview } from "./wizard-preview";
import { WorkspaceStep } from "./workspace-step";

const STEPS = [
  {
    label: "Workspace",
    description: "Give your team a home. You can change these later.",
  },
  {
    label: "Starter project",
    description: "What will you work on? Pick the closest match.",
  },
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
  const router = useRouter();
  const [step, setStep] = useState(0);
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

  function goTo(next: number) {
    setHasMoved(true);
    setStep(next);
  }

  function onSubmit(data: CreateWorkspaceInput) {
    startTransition(async () => {
      try {
        if (step === 0) {
          const check = await checkWorkspaceName(data.name);
          if (check.success && !check.available) {
            markTaken(data.name, check.suggestions ?? []);
          } else {
            goTo(1);
          }
          return;
        }

        const result = await createWorkspace(data);

        if (!result.success) {
          if (result.suggestions) {
            markTaken(data.name, result.suggestions);
            goTo(0);
            return;
          }
          toast.error(result.error || "Something went wrong!");
          return;
        }

        clearDraft();
        toast.success("Workspace successfully created");
        router.push(`/${result.slug}/dashboard`);
        router.refresh();
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div
      className={`${displayFont.variable} theme-public flex min-h-dvh items-stretch p-3 sm:p-6`}
    >
      <div className="mx-auto grid w-full max-w-6xl gap-3 rounded-[2.5rem] border bg-card p-3 shadow-[0_50px_100px_-60px_rgb(35_26_49/0.45)] lg:grid-cols-[1fr_1fr]">
        <div className="flex min-w-0 flex-col px-2 py-3 sm:px-8 sm:py-5">
          <header className="flex items-center justify-between gap-4">
            <Logo />
            {backHref && (
              <Link href={backHref} className={buttonStyles("secondary", "sm")}>
                Cancel
              </Link>
            )}
          </header>

          <ol className="mt-8 flex gap-3" aria-label="Progress">
            {STEPS.map(({ label }, index) => (
              <li
                key={label}
                className="flex-1"
                aria-current={index === step ? "step" : undefined}
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-colors duration-500",
                    index <= step ? "bg-ink" : "bg-oat",
                  )}
                />
                <span
                  className={cn(
                    "mt-2 block text-xs",
                    index === step ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </li>
            ))}
          </ol>

          <form
            noValidate
            onSubmit={handleSubmit(onSubmit)}
            className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-7"
          >
            <div
              key={step}
              className="motion-safe:animate-[step-in_0.3s_ease-out]"
            >
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance outline-none sm:text-4xl"
              >
                {step === 0 ? title : "Start with a project"}
              </h1>
              <p className="mt-3 mb-6 text-sm leading-relaxed text-muted-foreground">
                {STEPS[step].description}
              </p>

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
                  onClick={() => goTo(0)}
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
                  disabled={isPending || isTaken}
                >
                  {step === 0 ? "Continue" : "Create workspace"}
                </SubmitButton>
              </div>
            </div>
          </form>
        </div>

        <WizardPreview
          step={step}
          name={name}
          color={values.color ?? "#5e3f8f"}
          template={values.template ?? "sample"}
        />
      </div>
    </div>
  );
}
