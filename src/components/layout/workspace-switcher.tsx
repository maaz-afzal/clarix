"use client";

import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { DEFAULT_WORKSPACE_COLOR } from "@/lib/validations/workspace";

interface Workspace {
  _id: string;
  name: string;
  slug: string;
  role: string;
  color?: string;
}

interface WorkspaceSwitcherProps {
  currentSlug: string;
  workspaceName: string;
  workspaces: Workspace[];
  isCollapsed: boolean;
}

function Tile({ name, color }: { name: string; color?: string }) {
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]"
      style={{ backgroundColor: color ?? DEFAULT_WORKSPACE_COLOR }}
    >
      {name[0]?.toUpperCase()}
    </span>
  );
}

export default function WorkspaceSwitcher({
  currentSlug,
  workspaceName,
  workspaces,
  isCollapsed,
}: WorkspaceSwitcherProps) {
  const router = useRouter();
  const current = workspaces.find((w) => w.slug === currentSlug);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Workspace menu, current workspace ${workspaceName}`}
        className={cn(
          "flex w-full items-center rounded-xl text-left transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-sidebar-accent",
          isCollapsed ? "justify-center p-1.5" : "gap-2.5 p-2",
        )}
      >
        <Tile name={workspaceName} color={current?.color} />
        {!isCollapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {workspaceName}
              </span>
              <span className="block text-xs text-muted-foreground capitalize">
                {current?.role ?? "Workspace"}
              </span>
            </span>
            <ChevronsUpDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-60 p-1.5">
        {workspaces.map((workspace) => (
          <DropdownMenuItem
            key={workspace._id}
            onClick={() => {
              if (workspace.slug !== currentSlug) {
                router.push(`/${workspace.slug}/dashboard`);
              }
            }}
            className="cursor-pointer gap-2.5 py-1.5"
          >
            <Tile name={workspace.name} color={workspace.color} />
            <span className="min-w-0 flex-1 truncate font-medium">
              {workspace.name}
            </span>
            {workspace.slug === currentSlug && <Check aria-label="Current" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => router.push("/onboarding/new")}
          className="cursor-pointer gap-2.5 py-1.5"
        >
          <span className="flex size-8 items-center justify-center rounded-lg border border-dashed">
            <Plus aria-hidden />
          </span>
          Create workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
