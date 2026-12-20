"use client";

import { useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { saveProjectTemplate } from "@/actions/project-template";
import { notifyResult } from "@/lib/notify";

interface SaveTemplateDialogProps {
  workspaceSlug: string;
  project: {
    _id: string;
    name: string;
  };
  isOpen: boolean;
  onClose: () => void;
}

export default function SaveTemplateDialog({
  workspaceSlug,
  project,
  isOpen,
  onClose,
}: SaveTemplateDialogProps) {
  const [name, setName] = useState(project.name);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      const result = await saveProjectTemplate(workspaceSlug, project._id, {
        name,
      });

      if (notifyResult(result, "Template saved")) {
        onClose();
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save as template</DialogTitle>
          <DialogDescription>
            Save &quot;{project.name}&quot; as a reusable template. New projects
            can be created from it with the same task structure.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="template-name" className="text-sm font-medium">
              Template name
            </label>
            <input
              id="template-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={150}
              disabled={isPending}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={isPending || !name.trim()}
            className="w-full py-2.5 px-4 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isPending ? (
              <>
                <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                Saving...
              </>
            ) : (
              "Save template"
            )}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}