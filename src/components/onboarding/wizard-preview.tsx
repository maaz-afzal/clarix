import Image from "next/image";
import { Folder, LayoutDashboard, Search, Settings } from "lucide-react";
import { STARTER_TEMPLATES, type TemplateId } from "@/lib/starter-templates";
import { getInitials, cn } from "@/lib/utils";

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
      <div className="rounded-3xl bg-white p-5 text-ink shadow-2xl">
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
    <div className="w-full rounded-3xl bg-white p-5 text-ink shadow-2xl">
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
                <p className="px-1 text-[11px] font-semibold">{column.label}</p>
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
    <div className="w-full max-w-80 rounded-3xl bg-white p-5 text-ink shadow-2xl">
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
  );
}

export function ReadyPreview({ name, color }: { name: string; color: string }) {
  return (
    <div className="flex w-full flex-col items-center">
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
