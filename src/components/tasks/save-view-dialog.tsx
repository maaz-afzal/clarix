"use client";

import { useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { saveTaskFilter } from "@/actions/saved-filter";
import type { SaveTaskFilterInput } from "@/lib/validations/task";
import { notifyResult } from "@/lib/notify";

interface SaveViewDialogProps {
  workspaceSlug: string;

  filters: {
    status?: string;
    priority?: string;
    assigneeId?: string;
    labelId?: string;
    dueDate?: string;
    sortBy?: string;
    sortOrder?: string;
  };
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export default function SaveViewDialog({
  workspaceSlug,
  filters,
  isOpen,
  onClose,
  onSaved,
}: SaveViewDialogProps) {
  const [name, setName] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      const payload: SaveTaskFilterInput = { name };
      if (filters.status) {
        payload.status = filters.status as SaveTaskFilterInput["status"];
      }
      if (filters.priority) {
        payload.priority = filters.priority as SaveTaskFilterInput["priority"];
      }
      if (filters.assigneeId) {
        payload.assigneeId = filters.assigneeId;
      }
      if (filters.labelId) {
        payload.labelId = filters.labelId;
      }
      if (filters.dueDate) {
        payload.dueDate = filters.dueDate as SaveTaskFilterInput["dueDate"];
      }
      if (filters.sortBy) {
        payload.sortBy = filters.sortBy as SaveTaskFilterInput["sortBy"];
      }
      if (filters.sortOrder === "desc") {
        payload.sortOrder = "desc";
      }

      const result = await saveTaskFilter(workspaceSlug, payload);

      if (notifyResult(result, "View saved")) {
        setName("");
        onSaved?.();
        onClose();
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save current view</DialogTitle>
          <DialogDescription>
            Save the active filters and sorting preferences as a named view.
            You can apply it anytime from this project&apos;s task list.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="view-name" className="text-sm font-medium">
              View name
            </label>
            <input
              id="view-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              placeholder="e.g. My urgent tasks"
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
              "Save view"
            )}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}