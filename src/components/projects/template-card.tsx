"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteProjectTemplate } from "@/actions/project-template";
import { notifyResult } from "@/lib/notify";

interface TemplateCardProps {
  workspaceSlug: string;
  template: {
    _id: string;
    name: string;
    description?: string;
    taskCount: number;
  };
  canManage: boolean;
}

export default function TemplateCard({
  workspaceSlug,
  template,
  canManage,
}: TemplateCardProps) {
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    if (
      !confirm(
        `Delete template "${template.name}"? Projects created from it are not affected.`,
      )
    )
      return;

    startTransition(async () => {
      notifyResult(
        await deleteProjectTemplate(workspaceSlug, template._id),
        "Template deleted",
      );
    });
  }

  return (
    <div className="bg-card border rounded-lg p-4 space-y-1.5 group">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium truncate">{template.name}</p>

        {canManage && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            aria-label={`Delete template: ${template.name}`}
            className="shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        {template.taskCount} task{template.taskCount !== 1 ? "s" : ""}
      </p>

      {template.description && (
        <p className="text-xs text-muted-foreground line-clamp-2">
          {template.description}
        </p>
      )}
    </div>
  );
}