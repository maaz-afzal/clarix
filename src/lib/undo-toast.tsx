"use client";

import toast from "react-hot-toast";

export function showUndoToast(
  message: string,
  onUndo: () => void | Promise<void>,
) {
  toast.success(
    (t) => (
      <span className="flex items-center gap-3">
        <span>{message}</span>
        <button
          type="button"
          onClick={() => {
            toast.dismiss(t.id);
            void onUndo();
          }}
          className="shrink-0 text-xs font-semibold underline underline-offset-2"
        >
          Undo
        </button>
      </span>
    ),
    { duration: 6000 },
  );
}
