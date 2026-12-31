"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { Menu } from "@base-ui/react/menu";
import { LogOut, User } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import UserAvatar from "@/components/shared/user-avatar";

const LIGHT = { page: "#f4f4f5", bar: "#ffffff", line: "#d4d4d8" };
const DARK = { page: "#1c1c1c", bar: "#2a2a2a", line: "#474747" };

const THEMES = [
  { value: "light", label: "Light", left: LIGHT, right: LIGHT },
  { value: "dark", label: "Dark", left: DARK, right: DARK },
  { value: "system", label: "System", left: LIGHT, right: DARK },
];

function Half({ colors }: { colors: typeof LIGHT }) {
  return (
    <span
      className="flex flex-1 flex-col gap-1 p-1.5"
      style={{ backgroundColor: colors.page }}
    >
      <span
        className="h-2 rounded-sm"
        style={{ backgroundColor: colors.bar }}
      />
      <span
        className="h-1 w-3/4 rounded-full"
        style={{ backgroundColor: colors.line }}
      />
      <span
        className="h-1 w-1/2 rounded-full"
        style={{ backgroundColor: colors.line }}
      />
    </span>
  );
}

interface UserMenuProps {
  workspaceSlug: string;
  user: { name: string; email: string; image?: string };
}

export default function UserMenu({ workspaceSlug, user }: UserMenuProps) {
  const { theme, setTheme } = useTheme();
  const [isLeaving, setIsLeaving] = useState(false);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${user.name}`}
        className="shrink-0 rounded-full ring-2 ring-transparent transition-shadow outline-none hover:ring-border focus-visible:ring-ring data-popup-open:ring-ring"
      >
        <UserAvatar name={user.name} image={user.image} size={34} decorative />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={10} className="w-72 p-1.5">
        <div className="flex items-center gap-3 px-2 py-2.5">
          <UserAvatar
            name={user.name}
            image={user.image}
            size={40}
            decorative
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          render={<Link href={`/${workspaceSlug}/settings/profile`} />}
          className="cursor-pointer py-2"
        >
          <User aria-hidden />
          Profile settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />

        <p className="px-2 pt-1 pb-2 text-xs font-medium text-muted-foreground">
          Theme
        </p>
        <Menu.RadioGroup
          aria-label="Theme"
          value={theme ?? "system"}
          onValueChange={(value) => setTheme(value as string)}
          className="grid grid-cols-3 gap-2 px-1 pb-1"
        >
          {THEMES.map(({ value, label, left, right }) => (
            <Menu.RadioItem
              key={value}
              value={value}
              aria-label={`${label} theme`}
              className="group/theme cursor-pointer rounded-xl border p-1 text-center outline-none data-checked:border-foreground data-highlighted:bg-accent"
            >
              <span
                aria-hidden
                className="flex h-12 overflow-hidden rounded-lg"
              >
                <Half colors={left} />
                <Half colors={right} />
              </span>
              <span className="mt-1.5 block pb-0.5 text-xs text-muted-foreground group-data-checked/theme:font-medium group-data-checked/theme:text-foreground">
                {label}
              </span>
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>

        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={isLeaving}
          onClick={() => {
            setIsLeaving(true);
            signOut({ redirectTo: "/login" });
          }}
          className="cursor-pointer py-2"
        >
          <LogOut aria-hidden />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
