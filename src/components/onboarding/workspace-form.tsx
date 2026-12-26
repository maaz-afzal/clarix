"use client";

import { useForm } from "react-hook-form";
import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { generateSlug } from "@/lib/utils";
import { createWorkspace } from "@/actions/workspace";
import { NameStatus } from "./name-status";
import { useWorkspaceName } from "./use-workspace-name";
import { createWorkspaceSchema, type CreateWorkspaceInput } from "@/lib/validations/workspace";

export default function WorkspaceForm() {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { withSampleProject: true },
  });

  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const nameValue = watch("name") ?? "";
  const slug = generateSlug(nameValue);
  const { isTaken, suggestions, markTaken } = useWorkspaceName(nameValue);

  async function onSubmit(data: CreateWorkspaceInput) {
    startTransition(async () => {
      const result = await createWorkspace(data);

      if (!result.success) {
        if (result.suggestions) {
          markTaken(data.name, result.suggestions);
          return;
        }
        toast.error(result.error || "Something went wrong!");
        return;
      }

      toast.success("Workspace successfully created");
      reset();
      router.push(`/${result.slug}/dashboard`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="name" className="text-sm font-medium">
          Workspace Name
        </label>

        <input
          id="name"
          type="text"
          placeholder="My Company"
          disabled={isPending}
          aria-invalid={!!errors.name || isTaken}
          aria-describedby="name-status"
          {...register("name")}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors disabled:opacity-50"
        />

        {errors.name && (
          <p className="text-xs text-destructive">{errors.name.message}</p>
        )}

        <NameStatus
          isTaken={isTaken}
          suggestions={suggestions}
          disabled={isPending}
          onSelect={(name) =>
            setValue("name", name, { shouldValidate: true, shouldDirty: true })
          }
        />

        {slug && !isTaken && (
          <p className="text-xs text-muted-foreground">
            URL:{" "}
            <span className="font-mono text-foreground">clarix.com/{slug}</span>
          </p>
        )}
      </div>

      <div className="flex items-start gap-2.5">
        <input
          id="withSampleProject"
          type="checkbox"
          disabled={isPending}
          {...register("withSampleProject")}
          className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
        />
        <div className="space-y-0.5">
          <label
            htmlFor="withSampleProject"
            className="text-sm font-medium cursor-pointer"
          >
            Start with a sample project
          </label>
          <p className="text-xs text-muted-foreground">
            Adds a demo project with sample tasks so you can try the main
            features. You can delete it anytime.
          </p>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending || isTaken}
        className="w-full py-2.5 px-4 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {isPending ? (
          <>
            <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            Creating...
          </>
        ) : (
          "Create Workspace"
        )}
      </button>
    </form>
  );
}
