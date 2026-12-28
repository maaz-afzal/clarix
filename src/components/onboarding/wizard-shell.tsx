import { Logo } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { JourneyBackdrop } from "./journey-backdrop";
import { PreviewPanel } from "./preview-panel";

export const STEPS = ["Workspace", "Starter project", "Invite team", "Ready"];

export const HEADING_CLASS =
  "font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance outline-none sm:text-4xl";

export const LEAD_CLASS =
  "mt-3 mb-6 text-sm leading-relaxed text-muted-foreground";

interface WizardShellProps {
  step: number;
  action?: React.ReactNode;
  preview: React.ReactNode;
  children: React.ReactNode;
}

export function WizardShell({
  step,
  action,
  preview,
  children,
}: WizardShellProps) {
  return (
    <div
      className={`${displayFont.variable} theme-public relative isolate flex min-h-dvh items-center p-3 sm:p-6`}
    >
      <JourneyBackdrop step={step} />
      <div className="mx-auto grid w-full max-w-5xl gap-3 rounded-[2.5rem] border bg-card p-3 shadow-[0_50px_100px_-60px_rgb(35_26_49/0.45)] lg:min-h-176 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col px-2 py-3 sm:px-8 sm:py-5">
          <header className="flex min-h-10 items-center justify-between gap-4">
            <Logo />
            {action}
          </header>

          <ol className="mt-4 flex gap-2 sm:gap-3" aria-label="Progress">
            {STEPS.map((label, index) => (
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
                    "mt-2 block text-xs max-sm:sr-only",
                    index === step ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </li>
            ))}
          </ol>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-4">
            {children}
          </div>
        </div>

        <PreviewPanel step={step}>{preview}</PreviewPanel>
      </div>
    </div>
  );
}
