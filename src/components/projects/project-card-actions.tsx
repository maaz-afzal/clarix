"use client";

import { useState, useTransition } from "react";
import { MoreHorizontal, Pencil, Archive, Trash2, RotateCcw, Copy } from "lucide-react";
import { archiveProject, deleteProject, restoreProject } from "@/actions/project";
import { notify, notifyResult } from "@/lib/notify";
import { showUndoToast } from "@/lib/undo-toast";
import EditProjectDialog from "./edit-project-dialog";
import SaveTemplateDialog from "./save-template-dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

interface ProjectCardActionsProps {
  workspaceSlug: string;
  project: {
    _id: string;
    name: string;
    description?: string;
    color: string;
    status: string;
  };
}

export default function ProjectCardActions({
  workspaceSlug,
  project,
}: ProjectCardActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isArchived = project.status === "archived";

  function handleArchive() {
    startTransition(async () => {
      notifyResult(await archiveProject(workspaceSlug, project._id), "Project archived");
    });
  }

  function handleRestore() {
    startTransition(async () => {
      notifyResult(await restoreProject(workspaceSlug, project._id), "Project restored");
    });
  }

  function handleDelete() {
    if (
      !confirm(
        `Move "${project.name}" and its tasks to Trash? You can restore them from Trash later.`,
      )
    )
      return;
    startTransition(async () => {
      const result = await deleteProject(workspaceSlug, project._id);
      if (!result.success) {
        notify.error(result.error ?? "Failed to delete project");
        return;
      }
      showUndoToast(`Moved "${project.name}" to Trash`, async () => {
        const undo = await restoreProject(workspaceSlug, project._id);
        notifyResult(undo, "Project restored");
      });
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger>
          <button
            type="button"
            disabled={isPending}
            aria-label={`Actions for ${project.name}`}
            className="rounded p-1 opacity-0 transition-opacity hover:bg-accent focus-visible:opacity-100 group-hover:opacity-100 disabled:opacity-50"
          >
            <MoreHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" side="bottom" sideOffset={4}>
          <DropdownMenuItem
            onClick={() => setEditOpen(true)}
            className="flex items-center gap-2"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => setTemplateOpen(true)}
            className="flex items-center gap-2"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Save as template
          </DropdownMenuItem>

          {isArchived ? (
            <DropdownMenuItem onClick={handleRestore} className="flex items-center gap-2">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={handleArchive} className="flex items-center gap-2">
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Archive
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onClick={handleDelete}
            className="flex items-center gap-2 text-destructive focus:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditProjectDialog
        workspaceSlug={workspaceSlug}
        project={project}
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
      />

      <SaveTemplateDialog
        workspaceSlug={workspaceSlug}
        project={project}
        isOpen={templateOpen}
        onClose={() => setTemplateOpen(false)}
      />
    </>
  );
}