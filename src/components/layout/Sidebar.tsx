"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ListTodo,
  FolderKanban,
  History,
  Trash2,
  Bell,
  Search,
  Settings,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import WorkspaceSwitcher from "@/components/layout/workspace-switcher";

interface SidebarProps {
  workspaceSlug: string;
  workspaceName: string;
  isCollapsed: boolean;
  onExpand: () => void;
  className?: string;
  onNavigate?: () => void;
  workspaces: {
    _id: string;
    name: string;
    slug: string;
    role: string;
    color?: string;
    logo?: string | null;
  }[];
  navProjects: {
    _id: string;
    name: string;
    color: string;
  }[];
  unreadCount: number;
}

interface NavLinkProps {
  href: string;
  label: string;
  icon: React.ElementType;
  isActive: boolean;
  isCollapsed: boolean;
  onNavigate?: () => void;
  tourKey?: string;
  badge?: number;
}

function NavLink({
  href,
  label,
  icon: Icon,
  isActive,
  isCollapsed,
  onNavigate,
  tourKey,
  badge = 0,
}: NavLinkProps) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      title={isCollapsed ? label : undefined}
      aria-label={isCollapsed ? label : undefined}
      aria-current={isActive ? "page" : undefined}
      data-tour={tourKey}
      className={itemClass(isActive, isCollapsed)}
    >
      <Icon
        className={cn(
          "size-4.5 shrink-0 transition-colors",
          isActive ? "text-foreground" : "text-muted-foreground",
        )}
        strokeWidth={1.75}
      />
      {!isCollapsed && <span className="flex-1 truncate">{label}</span>}
      {!isCollapsed && badge > 0 && (
        <span className="min-w-6 rounded-full bg-muted px-1.5 py-0.5 text-center text-[11px] font-semibold text-foreground">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}

function itemClass(isActive: boolean, isCollapsed: boolean) {
  return cn(
    "flex h-10 items-center rounded-xl text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
    isCollapsed ? "justify-center" : "gap-3 px-3",
    isActive
      ? "bg-background font-medium text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08),0_0_0_1px_var(--sidebar-border)] dark:bg-sidebar-accent dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
      : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
  );
}

function SectionLabel({
  children,
  isCollapsed,
}: {
  children: string;
  isCollapsed: boolean;
}) {
  if (isCollapsed) {
    return <div className="mx-2 my-3 border-t border-sidebar-border" />;
  }
  return (
    <p className="px-3 pt-6 pb-2 text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
      {children}
    </p>
  );
}

export default function Sidebar({
  workspaceSlug,
  workspaceName,
  isCollapsed,
  onExpand,
  className,
  onNavigate,
  workspaces,
  navProjects,
  unreadCount,
}: SidebarProps) {
  const pathname = usePathname();
  const [showProjects, setShowProjects] = useState(true);
  const base = `/${workspaceSlug}`;
  const shared = { isCollapsed, onNavigate };

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col bg-sidebar max-md:border-r max-md:border-sidebar-border",
        "transition-[width,translate,visibility] duration-300 ease-in-out",
        isCollapsed ? "w-68 md:w-18" : "w-68",
        className,
      )}
    >
      <div className="p-3">
        <WorkspaceSwitcher
          currentSlug={workspaceSlug}
          workspaceName={workspaceName}
          workspaces={workspaces}
          isCollapsed={isCollapsed}
          onExpand={onExpand}
        />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-3">
        <div className="space-y-1">
          <NavLink
            {...shared}
            href={`${base}/search`}
            label="Search"
            icon={Search}
            isActive={pathname.startsWith(`${base}/search`)}
            tourKey="nav-search"
          />
          <NavLink
            {...shared}
            href={`${base}/dashboard`}
            label="Dashboard"
            icon={LayoutDashboard}
            isActive={pathname === `${base}/dashboard`}
          />
          <NavLink
            {...shared}
            href={`${base}/my-tasks`}
            label="My Tasks"
            icon={ListTodo}
            isActive={pathname.startsWith(`${base}/my-tasks`)}
          />
          <NavLink
            {...shared}
            href={`${base}/notifications`}
            label="Notifications"
            icon={Bell}
            isActive={pathname.startsWith(`${base}/notifications`)}
            badge={unreadCount}
          />
          <NavLink
            {...shared}
            href={`${base}/activity`}
            label="Activity"
            icon={History}
            isActive={pathname.startsWith(`${base}/activity`)}
          />
          <NavLink
            {...shared}
            href={`${base}/trash`}
            label="Trash"
            icon={Trash2}
            isActive={pathname.startsWith(`${base}/trash`)}
          />
        </div>

        <SectionLabel isCollapsed={isCollapsed}>Workspace</SectionLabel>

        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <NavLink
              {...shared}
              href={`${base}/projects`}
              label="Projects"
              icon={FolderKanban}
              isActive={pathname === `${base}/projects`}
            />
          </div>
          {!isCollapsed && navProjects.length > 0 && (
            <button
              type="button"
              onClick={() => setShowProjects((value) => !value)}
              aria-expanded={showProjects}
              aria-label="Show project list"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ChevronRight
                className={cn(
                  "size-4 transition-transform duration-200",
                  showProjects && "rotate-90",
                )}
                aria-hidden
              />
            </button>
          )}
        </div>

        {navProjects.length > 0 && (showProjects || isCollapsed) && (
          <div
            className={cn(
              "mt-1 space-y-0.5",
              !isCollapsed && "ml-5 border-l border-sidebar-border pl-2",
            )}
          >
            {navProjects.map((project) => {
              const isActive = pathname.includes(project._id);

              return (
                <Link
                  key={project._id}
                  href={`${base}/projects/${project._id}`}
                  onClick={onNavigate}
                  title={isCollapsed ? project.name : undefined}
                  aria-label={isCollapsed ? project.name : undefined}
                  aria-current={isActive ? "page" : undefined}
                  className={itemClass(isActive, isCollapsed)}
                >
                  <span
                    className="size-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: project.color }}
                  />
                  {!isCollapsed && (
                    <span className="truncate">{project.name}</span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      <div className="mx-3 border-t border-sidebar-border py-3">
        <NavLink
          {...shared}
          href={`${base}/settings`}
          label="Settings"
          icon={Settings}
          isActive={pathname.startsWith(`${base}/settings`)}
        />
      </div>
    </aside>
  );
}
