import { Building2, Check } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { AuthField } from "@/components/auth/auth-ui";
import {
  WORKSPACE_COLORS,
  type CreateWorkspaceInput,
} from "@/lib/validations/workspace";
import { generateSlug } from "@/lib/utils";
import { NameStatus } from "./name-status";

const COLOR_NAMES: Record<string, string> = {
  "#5e3f8f": "Plum",
  "#6366f1": "Indigo",
  "#22c55e": "Green",
  "#f59e0b": "Amber",
  "#ef4444": "Red",
  "#3b82f6": "Blue",
  "#8b5cf6": "Violet",
  "#ec4899": "Pink",
  "#14b8a6": "Teal",
};

interface WorkspaceStepProps {
  register: UseFormRegister<CreateWorkspaceInput>;
  errors: FieldErrors<CreateWorkspaceInput>;
  name: string;
  disabled: boolean;
  isTaken: boolean;
  suggestions: string[];
  onSelectName: (name: string) => void;
}

export function WorkspaceStep({
  register,
  errors,
  name,
  disabled,
  isTaken,
  suggestions,
  onSelectName,
}: WorkspaceStepProps) {
  const slug = generateSlug(name);

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <AuthField
          id="workspace-name"
          label="Workspace name"
          icon={Building2}
          placeholder="Your team or company"
          autoComplete="organization"
          autoFocus
          disabled={disabled}
          error={errors.name?.message}
          aria-invalid={!!errors.name || isTaken}
          {...register("name")}
        />
        <div className="pl-4">
          <NameStatus
            isTaken={isTaken}
            suggestions={suggestions}
            disabled={disabled}
            onSelect={onSelectName}
          />
          {slug && !isTaken && (
            <p className="text-xs text-muted-foreground">
              Your address will end in{" "}
              <span className="font-mono text-foreground">/{slug}</span>
            </p>
          )}
        </div>
      </div>

      <fieldset>
        <legend className="pl-4 text-sm font-medium">Workspace color</legend>
        <div className="mt-3 flex flex-wrap gap-2.5 pl-4">
          {WORKSPACE_COLORS.map((color) => (
            <label key={color} className="cursor-pointer">
              <input
                type="radio"
                value={color}
                disabled={disabled}
                aria-label={COLOR_NAMES[color] ?? color}
                className="peer sr-only"
                {...register("color")}
              />
              <span
                style={{ backgroundColor: color }}
                className="flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-transform peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-plum hover:scale-110 peer-checked:[&>svg]:opacity-100"
              >
                <Check className="size-4 text-white opacity-0" aria-hidden />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
