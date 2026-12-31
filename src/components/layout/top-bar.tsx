"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu, PanelLeft, Search } from "lucide-react";
import UserMenu from "@/components/layout/user-menu";

const TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  "my-tasks": "My Tasks",
  projects: "Projects",
  activity: "Activity",
  trash: "Trash",
  search: "Search",
  notifications: "Notifications",
  settings: "Settings",
  members: "Members",
  labels: "Labels",
  profile: "Profile",
};

const ICON_BUTTON =
  "relative flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring";

interface TopBarProps {
  workspaceSlug: string;
  workspaceName: string;
  user: { name: string; email: string; image?: string };
  navProjects: { _id: string; name: string }[];
  unreadCount: number;
  mobileOpen: boolean;
  onOpenMobile: () => void;
  onToggleSidebar: () => void;
  onSearch: () => void;
}

function useCrumbs(
  workspaceSlug: string,
  navProjects: TopBarProps["navProjects"],
) {
  const [, , section = "dashboard", detail] = usePathname().split("/");
  const crumbs = [
    {
      label: TITLES[section] ?? section,
      href: `/${workspaceSlug}/${section}`,
    },
  ];

  if (detail) {
    const project = navProjects.find((p) => p._id === detail);
    const label = section === "projects" ? project?.name : TITLES[detail];
    if (label) {
      crumbs.push({ label, href: `/${workspaceSlug}/${section}/${detail}` });
    }
  }

  return crumbs;
}

export default function TopBar({
  workspaceSlug,
  workspaceName,
  user,
  navProjects,
  unreadCount,
  mobileOpen,
  onOpenMobile,
  onToggleSidebar,
  onSearch,
}: TopBarProps) {
  const crumbs = useCrumbs(workspaceSlug, navProjects);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-xl md:rounded-t-2xl md:px-4">
      <button
        type="button"
        onClick={onOpenMobile}
        aria-label="Open navigation menu"
        aria-expanded={mobileOpen}
        className={`${ICON_BUTTON} md:hidden`}
      >
        <Menu className="size-4.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label="Toggle sidebar"
        className={`${ICON_BUTTON} max-md:hidden`}
      >
        <PanelLeft className="size-4.5" aria-hidden />
      </button>

      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex items-center gap-2 px-1 text-sm">
          <li className="truncate text-muted-foreground max-lg:hidden">
            <Link
              href={`/${workspaceSlug}/dashboard`}
              className="hover:text-foreground"
            >
              {workspaceName}
            </Link>
          </li>
          {crumbs.map((crumb, index) => (
            <li key={crumb.href} className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden
                className={`text-muted-foreground/50 ${index === 0 ? "max-lg:hidden" : ""}`}
              >
                /
              </span>
              <Link
                href={crumb.href}
                aria-current={index === crumbs.length - 1 ? "page" : undefined}
                className="truncate text-muted-foreground hover:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
              >
                {crumb.label}
              </Link>
            </li>
          ))}
        </ol>
      </nav>

      <button
        type="button"
        onClick={onSearch}
        className="flex h-10 w-56 items-center gap-2.5 rounded-xl border bg-muted/60 px-3.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:hidden lg:w-80"
      >
        <Search className="size-4" aria-hidden />
        <span className="flex-1 truncate text-left">
          Search tasks and projects
        </span>
        <kbd className="rounded-md border bg-background px-1.5 py-0.5 font-sans text-[11px] max-lg:hidden">
          Ctrl K
        </kbd>
      </button>
      <button
        type="button"
        onClick={onSearch}
        aria-label="Open search"
        data-tour="mobile-search"
        className={`${ICON_BUTTON} md:hidden`}
      >
        <Search className="size-4.5" aria-hidden />
      </button>
      <Link
        href={`/${workspaceSlug}/notifications`}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        className={`${ICON_BUTTON} md:size-10 md:rounded-xl md:border`}
      >
        <Bell className="size-4.5" aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute top-2 right-2.5 size-2 rounded-full bg-red-500 ring-2 ring-background" />
        )}
      </Link>
      <span aria-hidden className="mx-1 h-6 w-px bg-border" />
      <UserMenu workspaceSlug={workspaceSlug} user={user} />
    </header>
  );
}
