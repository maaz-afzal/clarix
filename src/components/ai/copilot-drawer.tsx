"use client";

import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import CopilotChat from "./copilot-chat";

export default function CopilotDrawer({
  workspaceSlug,
}: {
  workspaceSlug: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      {/* Floating action button */}
      <button
        type="button"
        onClick={() => {
          setMounted(true);
          setOpen((prev) => !prev);
        }}
        aria-label={open ? "Close AI copilot" : "Open AI copilot"}
        aria-expanded={open}
        data-tour="copilot"
        className={cn(
          "fixed bottom-4 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all hover:bg-primary/90",
          open && "pointer-events-none opacity-0",
        )}
      >
        <Sparkles className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Drawer panel */}
      {mounted && (
        <aside
          aria-label="AI copilot"
          aria-hidden={!open}
          {...(!open ? { inert: true } : {})}
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l bg-background shadow-2xl transition-transform duration-300 ease-in-out sm:max-w-sm",
            open ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-semibold">AI Copilot</h2>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI copilot"
              className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="min-h-0 flex-1">
            <CopilotChat workspaceSlug={workspaceSlug} />
          </div>
        </aside>
      )}
    </>
  );
}
