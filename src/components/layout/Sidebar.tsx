"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  History,
  Bell,
  Search,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import UserMenu from "@/components/layout/user-menu";
import WorkspaceSwitcher from "@/components/layout/workspace-switcher";

interface SidebarProps {
  workspaceSlug: string;
  workspaceName: string;
  isCollapsed: boolean;
  className?: string;
  onNavigate?: () => void;
  user: {
    name: string;
    email: string;
    image?: string;
  };
  workspaces: {
    _id: string;
    name: string;
    slug: string;
    role: string;
  }[];
  navProjects: {
    _id: string;
    name: string;
    color: string;
  }[];
  unreadCount: number;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  tourKey?: string;
}

function itemClass(isActive: boolean, isCollapsed: boolean) {
  return cn(
    "flex h-9 items-center rounded-lg text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
    isCollapsed ? "justify-center" : "gap-3 px-3",
    isActive
      ? "bg-background font-medium text-foreground shadow-[0_1px_2px_rgb(35_26_49/0.08),0_0_0_1px_var(--sidebar-border)]"
      : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  );
}

export default function Sidebar({
  workspaceSlug,
  workspaceName,
  isCollapsed,
  className,
  onNavigate,
  user,
  workspaces,
  navProjects,
  unreadCount,
}: SidebarProps) {
  const pathname = usePathname();

  const navItems: NavItem[] = [
    {
      label: "Dashboard",
      href: `/${workspaceSlug}/dashboard`,
      icon: LayoutDashboard,
    },
    {
      label: "Projects",
      href: `/${workspaceSlug}/projects`,
      icon: FolderKanban,
    },
    {
      label: "Activity",
      href: `/${workspaceSlug}/activity`,
      icon: History,
    },
    {
      label: "Search",
      href: `/${workspaceSlug}/search`,
      icon: Search,
      tourKey: "nav-search",
    },
    {
      label: "Notifications",
      href: `/${workspaceSlug}/notifications`,
      icon: Bell,
    },
    {
      label: "Settings",
      href: `/${workspaceSlug}/settings`,
      icon: Settings,
    },
  ];

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col bg-sidebar max-md:border-r max-md:border-sidebar-border",
        "transition-[width,translate,visibility] duration-300 ease-in-out",
        isCollapsed ? "w-60 md:w-16" : "w-60",
        className,
      )}
    >
      <div className={isCollapsed ? "p-2" : "p-3"}>
        <WorkspaceSwitcher
          currentSlug={workspaceSlug}
          workspaceName={workspaceName}
          workspaces={workspaces}
          isCollapsed={isCollapsed}
        />
      </div>

      <nav
        aria-label="Main"
        className={cn(
          "flex-1 space-y-0.5 overflow-y-auto py-1",
          isCollapsed ? "px-2" : "px-3",
        )}
      >
        {navItems.map((item) => {
          const Icon = item.icon;

          const isActive =
            pathname === item.href ||
            (item.href !== `/${workspaceSlug}/dashboard` &&
              pathname.startsWith(item.href));
          const showBadge = item.label === "Notifications" && unreadCount > 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={isCollapsed ? item.label : undefined}
              aria-label={isCollapsed ? item.label : undefined}
              aria-current={isActive ? "page" : undefined}
              data-tour={item.tourKey}
              className={itemClass(isActive, isCollapsed)}
            >
              <Icon
                className={cn("size-4 shrink-0", isActive && "text-primary")}
              />

              {!isCollapsed && <span>{item.label}</span>}
              {!isCollapsed && showBadge && (
                <span className="ml-auto min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-[11px] font-medium text-primary-foreground">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          );
        })}

        {navProjects.length > 0 && (
          <div className="pt-5">
            {isCollapsed ? (
              <div className="mx-2 mb-2 border-t border-sidebar-border" />
            ) : (
              <p className="mb-1.5 px-3 text-xs font-medium text-muted-foreground">
                Projects
              </p>
            )}

            <div className="space-y-0.5">
              {navProjects.map((project) => {
                const isActive = pathname.includes(project._id);

                return (
                  <Link
                    key={project._id}
                    href={`/${workspaceSlug}/projects/${project._id}`}
                    onClick={onNavigate}
                    title={isCollapsed ? project.name : undefined}
                    aria-label={isCollapsed ? project.name : undefined}
                    className={itemClass(isActive, isCollapsed)}
                  >
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      <span
                        className="size-2.5 rounded-[3px]"
                        style={{ backgroundColor: project.color }}
                      />
                    </span>

                    {!isCollapsed && (
                      <span className="truncate">{project.name}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div
        className={cn(
          "border-t border-sidebar-border",
          isCollapsed ? "p-2" : "p-3",
        )}
      >
        <UserMenu
          workspaceSlug={workspaceSlug}
          user={user}
          isCollapsed={isCollapsed}
          onNavigate={onNavigate}
        />
      </div>
    </aside>
  );
}
