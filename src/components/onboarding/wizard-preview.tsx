import Image from "next/image";
import {
  Folder,
  LayoutDashboard,
  ListChecks,
  Mail,
  Search,
  Settings,
} from "lucide-react";
import { STARTER_TEMPLATES, type TemplateId } from "@/lib/starter-templates";
import { getInitials, cn, generateSlug } from "@/lib/utils";

const FLOAT = "motion-safe:animate-[auth-float_6s_ease-in-out_infinite]";

const CONFETTI = [
  { left: "6%", color: "#cbb8e8", delay: 0 },
  { left: "17%", color: "#f2ece3", delay: 0.5 },
  { left: "29%", color: "#d98b8b", delay: 0.2 },
  { left: "42%", color: "#c99a4e", delay: 0.8 },
  { left: "57%", color: "#cbb8e8", delay: 0.35 },
  { left: "69%", color: "#7fa894", delay: 0.1 },
  { left: "81%", color: "#d98b8b", delay: 0.65 },
  { left: "92%", color: "#f2ece3", delay: 0.25 },
];

function Chip({
  className,
  delay = 0,
  children,
}: {
  className: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "absolute z-10 flex max-w-full items-center gap-2 truncate rounded-full border border-white/20 bg-ink-soft px-4 py-2 text-xs font-medium text-white shadow-xl",
        FLOAT,
        className,
      )}
      style={{ animationDelay: `${delay}s` }}
    >
      {children}
    </span>
  );
}

interface PreviewChoices {
  name: string;
  color: string;
  template: TemplateId;
}

const MENU = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: Folder, label: "Projects" },
  { icon: Search, label: "Search" },
  { icon: Settings, label: "Settings" },
];

const COLUMNS = [
  { status: "todo", label: "To Do" },
  { status: "in-progress", label: "In Progress" },
  { status: "done", label: "Done" },
];

export function WorkspaceBadge({
  name,
  color,
}: {
  name: string;
  color: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        style={{ backgroundColor: color }}
        className="flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white transition-colors"
      >
        {getInitials(name.trim() || "Workspace").slice(0, 2)}
      </span>
      <span className="truncate font-semibold">
        {name.trim() || "Your workspace"}
      </span>
    </div>
  );
}

export function SidebarPreview({
  name,
  color,
}: {
  name: string;
  color: string;
}) {
  return (
    <div className="relative w-full max-w-72">
      {generateSlug(name) && (
        <Chip className="-top-5 -right-6" delay={-2}>
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          <span className="truncate font-mono">/{generateSlug(name)}</span>
        </Chip>
      )}
      <div className="-rotate-2 rounded-3xl bg-white p-5 text-ink shadow-2xl">
        <WorkspaceBadge name={name} color={color} />
        <ul className="mt-6 space-y-1 text-sm">
          {MENU.map(({ icon: Icon, label }, index) => (
            <li
              key={label}
              className={cn(
                "flex items-center gap-3 rounded-full px-4 py-2.5",
                index === 0 ? "bg-mist font-medium" : "text-muted-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </li>
          ))}
        </ul>
      </div>
      <Image
        src="/mascots/login.webp"
        alt=""
        width={760}
        height={900}
        sizes="120px"
        className="absolute -right-16 -bottom-14 h-36 w-auto drop-shadow-[0_16px_20px_rgb(0_0_0/0.35)]"
      />
    </div>
  );
}

export function BoardPreview({ name, color, template }: PreviewChoices) {
  const starter = STARTER_TEMPLATES[template];

  return (
    <div className="relative w-full">
      {starter.tasks.length > 0 && (
        <Chip className="-right-4 -bottom-4" delay={-3}>
          <ListChecks className="size-3.5 text-lilac" />
          {starter.tasks.length} tasks ready
        </Chip>
      )}
      <div className="rounded-3xl bg-white p-5 text-ink shadow-2xl">
        <WorkspaceBadge name={name} color={color} />

        {starter.tasks.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed px-4 py-16 text-center text-sm text-muted-foreground">
            No projects yet. Create your first one from the dashboard.
          </p>
        ) : (
          <div
            key={template}
            className="motion-safe:animate-[step-in_0.3s_ease-out]"
          >
            <p className="mt-5 text-sm font-semibold">{starter.projectName}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {COLUMNS.map((column) => (
                <div key={column.status} className="rounded-2xl bg-oat/70 p-2">
                  <p className="px-1 text-[11px] font-semibold">
                    {column.label}
                  </p>
                  <div className="mt-2 space-y-2">
                    {starter.tasks
                      .filter((task) => task.status === column.status)
                      .slice(0, 3)
                      .map((task) => (
                        <div
                          key={task.title}
                          className="rounded-xl border bg-white p-2.5 text-[11px] leading-snug font-medium shadow-sm"
                        >
                          <span
                            style={{ backgroundColor: color }}
                            className="mb-2 block h-1 w-6 rounded-full"
                          />
                          {task.title}
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function TeamPreview({
  name,
  color,
  emails,
}: {
  name: string;
  color: string;
  emails: string[];
}) {
  return (
    <div className="relative w-full max-w-80">
      {emails.length > 0 && (
        <Chip className="-top-5 -right-4" delay={-1}>
          <Mail className="size-3.5 text-lilac" />
          {emails.length} {emails.length === 1 ? "invite" : "invites"}
        </Chip>
      )}
      <div className="rounded-3xl bg-white p-5 text-ink shadow-2xl">
        <WorkspaceBadge name={name} color={color} />
        <ul className="mt-6 space-y-3 text-sm">
          <li className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-lilac">
              You
            </span>
            <span className="flex-1">You</span>
            <span className="text-xs text-muted-foreground">Owner</span>
          </li>
          {emails.length === 0 && (
            <li className="rounded-2xl border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
              Teammates appear here as you type
            </li>
          )}
          {emails.slice(0, 5).map((email, index) => (
            <li
              key={index}
              className="flex items-center gap-3 motion-safe:animate-[step-in_0.3s_ease-out]"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist text-xs font-bold text-plum uppercase">
                {email.slice(0, 2)}
              </span>
              <span className="min-w-0 flex-1 truncate">{email}</span>
            </li>
          ))}
        </ul>
        {emails.length > 5 && (
          <p className="mt-3 text-xs text-muted-foreground">
            and {emails.length - 5} more
          </p>
        )}
      </div>
    </div>
  );
}

export function ReadyPreview({ name, color }: { name: string; color: string }) {
  return (
    <div className="relative flex w-full flex-col items-center">
      {CONFETTI.map(({ left, color: fill, delay }) => (
        <span
          key={left}
          className="absolute top-0 h-3 w-1.5 rounded-full opacity-0 motion-safe:animate-[confetti-fall_2.4s_ease-in_2_both]"
          style={{ left, backgroundColor: fill, animationDelay: `${delay}s` }}
        />
      ))}
      <Image
        src="/mascots/signup.webp"
        alt=""
        width={832}
        height={900}
        sizes="300px"
        className="h-80 w-auto drop-shadow-[0_24px_30px_rgb(0_0_0/0.35)] motion-safe:animate-[auth-float_6s_ease-in-out_infinite]"
      />
      <div className="mt-6 max-w-full rounded-full bg-white py-3 pr-6 pl-3 text-ink shadow-2xl">
        <WorkspaceBadge name={name} color={color} />
      </div>
    </div>
  );
}
