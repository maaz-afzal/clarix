"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, Check, X } from "lucide-react";
import { callAction } from "@/lib/call-action";
import { notifyResult } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { createLabel, updateLabel, deleteLabel } from "@/actions/label";
import { LABEL_COLORS, type LabelColor } from "@/lib/validations/label";
import type { LabelItem } from "@/lib/dal/label";

interface LabelManagerProps {
  workspaceSlug: string;
  initialLabels: LabelItem[];
}

function ColorSwatches({
  selected,
  onSelect,
  disabled,
}: {
  selected: LabelColor;
  onSelect: (color: LabelColor) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Label color">
      {LABEL_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onSelect(color)}
          disabled={disabled}
          aria-label={`Color ${color}`}
          aria-pressed={selected === color}
          className={cn(
            "h-6 w-6 rounded-full transition-transform hover:scale-110 disabled:opacity-50",
            selected === color && "ring-2 ring-primary ring-offset-2",
          )}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}

export default function LabelManager({
  workspaceSlug,
  initialLabels,
}: LabelManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [color, setColor] = useState<LabelColor>(LABEL_COLORS[0]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<LabelColor>(LABEL_COLORS[0]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      const result = await callAction(() =>
        createLabel(workspaceSlug, { name, color }),
      );

      if (notifyResult(result, "Label created")) {
        setName("");
        router.refresh();
      }
    });
  }

  function startEdit(label: LabelItem) {
    setEditingId(label._id);
    setEditName(label.name);
    setEditColor(label.color as LabelColor);
  }

  function handleUpdate(labelId: string) {
    startTransition(async () => {
      const result = await callAction(() =>
        updateLabel(workspaceSlug, labelId, {
          name: editName,
          color: editColor,
        }),
      );

      if (notifyResult(result, "Label updated")) {
        setEditingId(null);
        router.refresh();
      }
    });
  }

  function handleDelete(label: LabelItem) {
    const message =
      label.taskCount > 0
        ? `Delete label "${label.name}"? It will be removed from ${label.taskCount} task${label.taskCount === 1 ? "" : "s"}.`
        : `Delete label "${label.name}"?`;

    if (!confirm(message)) return;

    startTransition(async () => {
      const result = await callAction(() =>
        deleteLabel(workspaceSlug, label._id),
      );

      if (result.success) {
        notifyResult(result, "Label deleted");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Create form */}
      <form
        onSubmit={handleCreate}
        className="border rounded-xl p-4 bg-card space-y-3"
      >
        <div className="space-y-1.5">
          <label htmlFor="new-label-name" className="text-sm font-medium">
            New label
          </label>
          <input
            id="new-label-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={30}
            placeholder="e.g. bug, design, client-x"
            disabled={isPending}
            className="w-full max-w-xs px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
          />
        </div>

        <ColorSwatches
          selected={color}
          onSelect={setColor}
          disabled={isPending}
        />

        <button
          type="submit"
          disabled={isPending || !name.trim()}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isPending ? "Adding..." : "Add label"}
        </button>
      </form>

      {/* Existing labels */}
      {initialLabels.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No labels yet. Create your first label above.
        </p>
      ) : (
        <ul className="divide-y border rounded-xl bg-card">
          {initialLabels.map((label) => (
            <li key={label._id} className="px-4 py-3">
              {editingId === label._id ? (
                <div className="space-y-3">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={30}
                    disabled={isPending}
                    aria-label={`Rename label ${label.name}`}
                    className="w-full max-w-xs px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
                  />

                  <ColorSwatches
                    selected={editColor}
                    onSelect={setEditColor}
                    disabled={isPending}
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleUpdate(label._id)}
                      disabled={isPending || !editName.trim()}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-md text-xs font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      disabled={isPending}
                      className="flex items-center gap-1.5 px-3 py-1.5 border rounded-md text-xs hover:bg-accent transition-colors disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: label.color }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium">{label.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {label.taskCount} task{label.taskCount === 1 ? "" : "s"}
                  </span>

                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(label)}
                      disabled={isPending}
                      aria-label={`Edit label: ${label.name}`}
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(label)}
                      disabled={isPending}
                      aria-label={`Delete label: ${label.name}`}
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}