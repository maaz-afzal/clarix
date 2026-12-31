"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import Sidebar from "@/components/layout/Sidebar";
import CommandPalette from "@/components/search/command-palette";
import CopilotDrawer from "@/components/ai/copilot-drawer";
import TopBar from "@/components/layout/top-bar";
import { getPusherClient } from "@/lib/pusher-client";

type Workspace = {
  _id: string;
  name: string;
  slug: string;
  role: string;
  color?: string;
  logo?: string | null;
};

type Props = {
  children: React.ReactNode;
  workspaceSlug: string;
  workspaceName: string;
  userId: string;
  user: {
    name: string;
    email: string;
    image?: string;
  };
  workspaces: Workspace[];
  navProjects: {
    _id: string;
    name: string;
    color: string;
  }[];
  unreadCount: number;
};

export default function WorkspaceShell({
  children,
  workspaceSlug,
  workspaceName,
  userId,
  user,
  workspaces,
  navProjects,
  unreadCount: initialUnreadCount,
}: Props) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [prevInitialUnreadCount, setPrevInitialUnreadCount] =
    useState(initialUnreadCount);

  if (initialUnreadCount !== prevInitialUnreadCount) {
    setPrevInitialUnreadCount(initialUnreadCount);
    setUnreadCount(initialUnreadCount);
  }

  useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return;

    const channelName = `private-user-${userId}`;
    const channel = pusher.subscribe(channelName);

    channel.bind("notification-created", () => {
      setUnreadCount((count) => count + 1);
    });

    return () => {
      channel.unbind("notification-created");
      pusher.unsubscribe(channelName);
    };
  }, [userId]);

  const closeMobileMenu = () => setMobileOpen(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "k") return;
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;

      e.preventDefault();
      if (e.repeat) return;
      setPaletteOpen((prev) => !prev);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-sidebar">
      <CommandPalette
        workspaceSlug={workspaceSlug}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
      />

      {/* Skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-60 focus:rounded-md focus:border focus:bg-background focus:px-3 focus:py-2 focus:text-sm"
      >
        Skip to main content
      </a>

      <button
        type="button"
        onClick={() => setMobileOpen(false)}
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? 0 : -1}
        className={cn(
          "fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <Sidebar
        workspaceSlug={workspaceSlug}
        workspaceName={workspaceName}
        isCollapsed={isCollapsed}
        onNavigate={closeMobileMenu}
        onExpand={() => setIsCollapsed(false)}
        workspaces={workspaces}
        navProjects={navProjects}
        unreadCount={unreadCount}
        className={cn(
          mobileOpen
            ? "translate-x-0"
            : "max-md:invisible max-md:-translate-x-full",
        )}
      />

      <div
        className={cn(
          "min-w-0 transition-[margin] duration-300 ease-in-out md:py-2 md:pr-2",
          isCollapsed ? "md:ml-18" : "md:ml-68",
        )}
      >
        <div className="min-h-screen bg-background md:min-h-[calc(100vh-1rem)] md:rounded-2xl md:border md:shadow-[0_1px_3px_rgb(35_26_49/0.06)]">
          <TopBar
            workspaceSlug={workspaceSlug}
            workspaceName={workspaceName}
            user={user}
            navProjects={navProjects}
            unreadCount={unreadCount}
            mobileOpen={mobileOpen}
            onOpenMobile={() => setMobileOpen(true)}
            onToggleSidebar={() => setIsCollapsed((prev) => !prev)}
            onSearch={() => setPaletteOpen(true)}
          />
          <main
            id="main-content"
            tabIndex={-1}
            className="min-w-0 px-4 py-6 pb-24 sm:px-6 md:px-8"
          >
            <div className="mx-auto w-full max-w-screen-2xl">{children}</div>
          </main>
        </div>
      </div>

      <CopilotDrawer workspaceSlug={workspaceSlug} />
    </div>
  );
}
