"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_WORKSPACE_COLOR } from "@/lib/validations/workspace";
import WorkspaceLogo from "@/components/shared/workspace-logo";

interface Workspace {
  _id: string;
  name: string;
  slug: string;
  role: string;
  color?: string;
  logo?: string | null;
}

interface WorkspaceSwitcherProps {
  currentSlug: string;
  workspaceName: string;
  workspaces: Workspace[];
  isCollapsed: boolean;
  onExpand: () => void;
}

const ROW =
  "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring";

export default function WorkspaceSwitcher({
  currentSlug,
  workspaceName,
  workspaces,
  isCollapsed,
  onExpand,
}: WorkspaceSwitcherProps) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const current = workspaces.find((w) => w.slug === currentSlug);
  const color = current?.color ?? DEFAULT_WORKSPACE_COLOR;
  const expanded = isOpen && !isCollapsed;

  useEffect(() => {
    if (!isOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setIsOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  function go(href: string) {
    setIsOpen(false);
    router.push(href);
  }

  return (
    <div
      ref={ref}
      className={cn(
        "relative transition-colors",
        !isCollapsed &&
          "overflow-hidden rounded-2xl border border-sidebar-border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.06)]",
      )}
    >
      {!isCollapsed && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-15"
          style={{
            background: `radial-gradient(120% 100% at 0% 0%, ${color}, transparent 70%)`,
          }}
        />
      )}

      <button
        type="button"
        onClick={() => {
          if (isCollapsed) {
            onExpand();
            setIsOpen(true);
          } else {
            setIsOpen((open) => !open);
          }
        }}
        aria-expanded={expanded}
        aria-controls="workspace-list"
        aria-label={`Workspace menu, current workspace ${workspaceName}`}
        className={cn(
          "relative flex w-full items-center rounded-2xl text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          isCollapsed ? "justify-center p-1" : "gap-3 p-2.5 hover:bg-accent/40",
        )}
      >
        <WorkspaceLogo
          name={workspaceName}
          logo={current?.logo}
          color={color}
          size={40}
          className="rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_-8px_12px_rgb(0_0_0/0.15)]"
        />
        {!isCollapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {workspaceName}
              </span>
              <span className="block truncate text-xs text-muted-foreground capitalize">
                {current?.role ?? "Workspace"}
              </span>
            </span>
            <ChevronsUpDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </>
        )}
      </button>

      <div
        id="workspace-list"
        className={cn(
          "grid transition-[grid-template-rows,visibility] duration-300 ease-out",
          expanded ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-sidebar-border p-1.5">
            <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
              Workspaces
            </p>
            <ul className="max-h-56 space-y-0.5 overflow-y-auto">
              {workspaces.map((workspace) => {
                const isCurrent = workspace.slug === currentSlug;
                return (
                  <li key={workspace._id}>
                    <button
                      type="button"
                      aria-current={isCurrent ? "true" : undefined}
                      onClick={() =>
                        isCurrent
                          ? setIsOpen(false)
                          : go(`/${workspace.slug}/dashboard`)
                      }
                      className={cn(
                        ROW,
                        isCurrent ? "bg-accent" : "hover:bg-accent",
                      )}
                    >
                      <WorkspaceLogo
                        name={workspace.name}
                        logo={workspace.logo}
                        color={workspace.color}
                        size={28}
                        className="rounded-lg shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_-8px_12px_rgb(0_0_0/0.15)]"
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {workspace.name}
                      </span>
                      {isCurrent && (
                        <Check className="size-4 shrink-0" aria-hidden />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => go("/onboarding/new")}
              className={cn(ROW, "mt-1 text-muted-foreground hover:bg-accent")}
            >
              <span className="flex size-7 items-center justify-center rounded-lg border border-dashed">
                <Plus className="size-4" aria-hidden />
              </span>
              Create workspace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
