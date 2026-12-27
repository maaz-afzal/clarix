import { ChevronDown, ShieldCheck, User } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type Role = "member" | "admin";

const ROLES = [
  {
    value: "member",
    label: "Member",
    icon: User,
    text: "Creates tasks, comments and updates their own work",
  },
  {
    value: "admin",
    label: "Admin",
    icon: ShieldCheck,
    text: "Also manages members, projects and all tasks",
  },
] as const;

interface RoleSelectProps {
  value: Role;
  onChange: (role: Role) => void;
  disabled: boolean;
  label: string;
}

export function RoleSelect({
  value,
  onChange,
  disabled,
  label,
}: RoleSelectProps) {
  const current = ROLES.find((role) => role.value === value) ?? ROLES[0];
  const Icon = current.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={`${label}: ${current.label}`}
        className="group flex h-12 shrink-0 items-center gap-2 rounded-full border bg-white pr-3 pl-1.5 text-sm font-medium shadow-[0_1px_2px_rgb(35_26_49/0.06)] transition-[border-color,box-shadow] outline-none hover:border-ink/30 focus-visible:ring-4 focus-visible:ring-lilac/60 disabled:opacity-60 data-popup-open:border-plum data-popup-open:ring-4 data-popup-open:ring-lilac/45 sm:w-32"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-mist text-plum">
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="flex-1 text-left max-sm:sr-only">{current.label}</span>
        <ChevronDown
          className="size-4 text-muted-foreground transition-transform group-data-popup-open:rotate-180"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="theme-public w-72 p-2 shadow-[0_24px_50px_-20px_rgb(35_26_49/0.45)]"
      >
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(role) => onChange(role as Role)}
        >
          {ROLES.map(({ value: role, label, icon: RoleIcon, text }) => (
            <DropdownMenuRadioItem
              key={role}
              value={role}
              closeOnClick
              className="cursor-pointer items-start gap-3 py-3 data-checked:bg-mist"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-lilac">
                <RoleIcon aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed font-normal text-muted-foreground">
                  {text}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
