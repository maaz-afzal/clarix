"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  updateWorkspaceSchema,
  WORKSPACE_COLORS,
  type UpdateWorkspaceInput,
  type WorkspaceColor,
} from "@/lib/validations/workspace";
import {
  TRASH_RETENTION_OPTIONS,
  type TrashRetentionDays,
} from "@/lib/trash-retention";

import { updateWorkspace } from "@/actions/workspace";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

type WorkspaceSettingsFormProps = {
  workspaceSlug: string;
  name: string;
  description: string;
  color: WorkspaceColor;
  slug: string;
  trashRetentionDays: TrashRetentionDays;
};

export default function WorkspaceSettingsForm({
  workspaceSlug,
  name,
  description,
  color,
  slug,
  trashRetentionDays,
}: WorkspaceSettingsFormProps) {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<UpdateWorkspaceInput>({
    resolver: zodResolver(updateWorkspaceSchema),
    defaultValues: {
      name,
      description,
      color,
      trashRetentionDays,
    },
  });

  const selectedColor = watch("color");

  const onSubmit = async (data: UpdateWorkspaceInput) => {
    try {
      const result = await updateWorkspace(workspaceSlug, data);

      if (!result.success) {
        toast.error(result.error || "Could not update workspace");
        return;
      }

      toast.success("Workspace updated successfully.");
      router.refresh();
    } catch (error) {
      console.error("Workspace update failed:", error);
      toast.error("Could not update workspace. Please try again.");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          Workspace Name
        </label>

        <input
          id="name"
          type="text"
          {...register("name")}
          className="w-full rounded-md border px-3 py-2"
        />

        {errors.name && (
          <p className="text-sm text-destructive">{errors.name.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="description" className="text-sm font-medium">
          Description
        </label>

        <textarea
          id="description"
          rows={4}
          {...register("description")}
          className="w-full rounded-md border px-3 py-2"
        />

        {errors.description && (
          <p className="text-sm text-destructive">
            {errors.description.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <span
          id="workspace-color-label"
          className="text-sm font-medium block"
        >
          Workspace Color
        </span>
        <div
          role="group"
          aria-labelledby="workspace-color-label"
          className="flex gap-2 flex-wrap"
        >
          {WORKSPACE_COLORS.map((workspaceColor) => (
            <button
              key={workspaceColor}
              type="button"
              onClick={() => setValue("color", workspaceColor)}
              disabled={isSubmitting}
              aria-label={`Color ${workspaceColor}`}
              aria-pressed={selectedColor === workspaceColor}
              className="w-7 h-7 rounded-full transition-transform hover:scale-110 disabled:opacity-50 flex items-center justify-center"
              style={{ backgroundColor: workspaceColor }}
            >
              {selectedColor === workspaceColor && (
                <span aria-hidden="true" className="text-white text-xs font-bold">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
        <input type="hidden" {...register("color")} />
        <p className="text-sm text-muted-foreground">
          Shown as the workspace icon in the sidebar.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="trashRetentionDays" className="text-sm font-medium">
          Trash Retention
        </label>
        <select
          id="trashRetentionDays"
          {...register("trashRetentionDays", { valueAsNumber: true })}
          disabled={isSubmitting}
          className="w-full rounded-md border px-3 py-2 bg-background disabled:opacity-50"
        >
          {TRASH_RETENTION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {errors.trashRetentionDays && (
          <p className="text-sm text-destructive">
            {errors.trashRetentionDays.message}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Deleted projects and tasks are permanently removed after this period.
          Choose Never to keep them until you empty Trash manually.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="slug" className="text-sm font-medium">
          Workspace Slug
        </label>

        <input
          id="slug"
          type="text"
          value={slug}
          disabled
          className="w-full rounded-md border px-3 py-2 bg-muted"
        />

        <p className="text-sm text-muted-foreground">
          Workspace slug cannot be changed.
        </p>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
