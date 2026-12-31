"use client";

import { useRef, useState } from "react";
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

import { updateWorkspace, removeWorkspaceLogo } from "@/actions/workspace";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import WorkspaceLogo from "@/components/shared/workspace-logo";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE,
} from "@/lib/image-validation";

type WorkspaceSettingsFormProps = {
  workspaceSlug: string;
  name: string;
  description: string;
  color: WorkspaceColor;
  logo?: string | null;
  slug: string;
  trashRetentionDays: TrashRetentionDays;
};

export default function WorkspaceSettingsForm({
  workspaceSlug,
  name,
  description,
  color,
  logo,
  slug,
  trashRetentionDays,
}: WorkspaceSettingsFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoOverride, setLogoOverride] = useState<string | null | undefined>(
    undefined,
  );
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isRemovingLogo, setIsRemovingLogo] = useState(false);

  const displayedLogo = logoOverride === undefined ? logo : logoOverride;
  const hasLogo = Boolean(displayedLogo);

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
  const previewName = watch("name") || name;

  async function handleLogoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, GIF, or WebP images are allowed");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      toast.error("Logo image cannot exceed 2MB");
      return;
    }

    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("workspaceSlug", workspaceSlug);

      const response = await fetch("/api/upload/workspace-logo", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        toast.error(data?.error ?? "Failed to upload workspace logo");
        return;
      }

      setLogoOverride(data.url);
      toast.success("Workspace logo updated");
      router.refresh();
    } catch {
      toast.error("Connection lost. Please try again.");
    } finally {
      setIsUploadingLogo(false);
    }
  }

  async function handleRemoveLogo() {
    setIsRemovingLogo(true);
    try {
      const result = await removeWorkspaceLogo(workspaceSlug);

      if (!result.success) {
        toast.error(result.error || "Failed to remove workspace logo");
        return;
      }

      setLogoOverride(null);
      toast.success("Workspace logo removed");
      router.refresh();
    } catch {
      toast.error("Could not remove workspace logo. Please try again.");
    } finally {
      setIsRemovingLogo(false);
    }
  }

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
        <span className="text-sm font-medium block">Workspace Logo</span>
        <div className="flex items-center gap-4">
          <WorkspaceLogo
            name={previewName}
            logo={displayedLogo}
            color={selectedColor ?? color}
            size={64}
            className="rounded-2xl"
          />
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_IMAGE_TYPES.join(",")}
              onChange={handleLogoSelect}
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={
                  isUploadingLogo || isRemovingLogo || isSubmitting
                }
                className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent disabled:opacity-50"
              >
                {isUploadingLogo ? (
                  <>
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Uploading...
                  </>
                ) : hasLogo ? (
                  "Change logo"
                ) : (
                  "Upload logo"
                )}
              </button>
              {hasLogo && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  disabled={
                    isUploadingLogo || isRemovingLogo || isSubmitting
                  }
                  className="rounded-md border px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-accent disabled:opacity-50"
                >
                  {isRemovingLogo ? "Removing..." : "Remove"}
                </button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              JPEG, PNG, GIF, or WebP up to 2MB. Shown in the workspace
              switcher and sidebar.
            </p>
          </div>
        </div>
      </div>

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
          Used as the fallback icon when no workspace logo is uploaded.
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
