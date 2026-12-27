import {
  Briefcase,
  Code2,
  Compass,
  GraduationCap,
  Megaphone,
  SquareDashed,
  type LucideIcon,
} from "lucide-react";
import type { UseFormRegister } from "react-hook-form";
import {
  STARTER_TEMPLATES,
  TEMPLATE_IDS,
  type TemplateId,
} from "@/lib/starter-templates";
import type { CreateWorkspaceInput } from "@/lib/validations/workspace";

const ICONS: Record<TemplateId, LucideIcon> = {
  sample: Compass,
  software: Code2,
  marketing: Megaphone,
  student: GraduationCap,
  client: Briefcase,
  blank: SquareDashed,
};

export function TemplateStep({
  register,
  disabled,
}: {
  register: UseFormRegister<CreateWorkspaceInput>;
  disabled: boolean;
}) {
  return (
    <fieldset>
      <legend className="sr-only">Starter project</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {TEMPLATE_IDS.map((id) => {
          const Icon = ICONS[id];
          return (
            <label key={id} className="cursor-pointer">
              <input
                type="radio"
                value={id}
                disabled={disabled}
                className="peer sr-only"
                {...register("template")}
              />
              <span className="flex h-full flex-col rounded-3xl border bg-card p-4 transition-[border-color,background-color,box-shadow] peer-checked:border-plum peer-checked:bg-mist peer-checked:shadow-[inset_0_0_0_1px_var(--color-plum)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-plum hover:border-ink/30">
                <Icon className="size-5 text-plum" aria-hidden />
                <span className="mt-2 text-sm font-semibold">
                  {STARTER_TEMPLATES[id].label}
                </span>
                <span className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {STARTER_TEMPLATES[id].summary}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
