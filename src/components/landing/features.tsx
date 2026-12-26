import {
  BarChart3,
  Bell,
  KanbanSquare,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./shared";

function BentoCard({
  icon: Icon,
  title,
  description,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-[2rem] border bg-card shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition duration-300 hover:border-indigo-300 hover:shadow-[0_24px_50px_-28px_rgb(79_70_229/0.55)] dark:hover:border-indigo-500/50",
        className,
      )}
    >
      <div
        aria-hidden
        className="flex min-h-48 flex-1 items-center justify-center bg-linear-to-br from-indigo-50 to-violet-100/60 p-5 dark:from-indigo-950/40 dark:to-violet-950/20"
      >
        {children}
      </div>
      <div className="p-6">
        <h3 className="flex items-center gap-3 text-lg font-semibold">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
            <Icon className="size-4" />
          </span>
          {title}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </article>
  );
}

const CHIP =
  "rounded-2xl border bg-background px-3 py-2.5 text-xs font-medium shadow-sm";

const COLUMNS = [
  { name: "To Do", dot: "bg-slate-400", tasks: ["Audit pages", "Write copy"] },
  { name: "In Progress", dot: "bg-blue-500", tasks: ["Pricing layout"] },
  { name: "Done", dot: "bg-emerald-500", tasks: ["Sitemap", "Interviews"] },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-28 px-4 py-24 sm:px-6">
      <SectionHeading
        title="Everything your team works with"
        description="Boards, people, progress and AI share the same data, so nothing has to be copied between tools."
      />

      <div className="mx-auto mt-14 grid max-w-6xl gap-5 md:grid-cols-2 lg:grid-cols-6">
        <BentoCard
          icon={KanbanSquare}
          title="Boards, lists and calendar"
          description="Drag tasks between stages, or switch to a list or calendar when you need a different view."
          className="md:col-span-2 lg:col-span-4"
        >
          <div className="grid w-full max-w-lg grid-cols-3 gap-2 sm:gap-3">
            {COLUMNS.map((column) => (
              <div key={column.name} className="space-y-2 self-start">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <span className={cn("size-2 rounded-full", column.dot)} />
                  {column.name}
                </p>
                {column.tasks.map((task) => (
                  <p
                    key={task}
                    className={cn(
                      CHIP,
                      "transition-transform duration-300 motion-safe:group-hover:-translate-y-1",
                    )}
                  >
                    {task}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </BentoCard>

        <BentoCard
          icon={Sparkles}
          title="AI assistant"
          description="Draft descriptions, split big work into tasks and get a summary of any project."
          className="lg:col-span-2"
        >
          <div className="w-full max-w-60 space-y-2">
            <p className={cn(CHIP, "ml-auto w-fit bg-indigo-600 text-white")}>
              Break down the launch
            </p>
            {["Prepare landing page", "Write announcement", "Test sign up"].map(
              (task) => (
                <p key={task} className={cn(CHIP, "flex items-center gap-2")}>
                  <Sparkles className="size-3 text-indigo-500" />
                  {task}
                </p>
              ),
            )}
          </div>
        </BentoCard>

        <BentoCard
          icon={Users}
          title="Team collaboration"
          description="Invite people, assign tasks and discuss them in comments that update live."
          className="lg:col-span-2"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="flex -space-x-3">
              {[
                ["AK", "bg-indigo-500"],
                ["SM", "bg-rose-500"],
                ["HR", "bg-amber-500"],
                ["NZ", "bg-emerald-500"],
              ].map(([initials, color]) => (
                <span
                  key={initials}
                  className={cn(
                    "flex size-12 items-center justify-center rounded-full border-4 border-background text-xs font-bold text-white",
                    color,
                  )}
                >
                  {initials}
                </span>
              ))}
            </div>
            <p className={CHIP}>@Sara can you review this today?</p>
          </div>
        </BentoCard>

        <BentoCard
          icon={BarChart3}
          title="Analytics"
          description="See completion trends and overdue work, then export reports as CSV or PDF."
          className="lg:col-span-2"
        >
          <div className="flex h-32 w-full max-w-60 items-end gap-2">
            {["h-1/3", "h-1/2", "h-2/5", "h-2/3", "h-3/5", "h-5/6", "h-full"].map(
              (height, index) => (
                <span
                  key={index}
                  className={cn(
                    "flex-1 rounded-full bg-linear-to-t from-indigo-600 to-violet-400",
                    height,
                  )}
                />
              ),
            )}
          </div>
        </BentoCard>

        <BentoCard
          icon={Bell}
          title="Notifications"
          description="Hear about assignments, mentions and due dates inside the app or by email."
          className="lg:col-span-2"
        >
          <div className="w-full max-w-60 space-y-2">
            {[
              ["You were assigned a task", "bg-indigo-500"],
              ["Sara mentioned you", "bg-rose-500"],
              ["A task is due tomorrow", "bg-amber-500"],
            ].map(([text, color]) => (
              <p key={text} className={cn(CHIP, "flex items-center gap-2")}>
                <span className={cn("size-2 shrink-0 rounded-full", color)} />
                {text}
              </p>
            ))}
          </div>
        </BentoCard>

        <BentoCard
          icon={ShieldCheck}
          title="Roles and permissions"
          description="Owners, admins and members each get the right level of access. Every workspace stays separate."
          className="md:col-span-2 lg:col-span-6"
        >
          <div className="grid w-full max-w-3xl gap-3 sm:grid-cols-3">
            {[
              ["Owner", "Full control of the workspace"],
              ["Admin", "Manages members and projects"],
              ["Member", "Creates and updates their work"],
            ].map(([role, text]) => (
              <div key={role} className={cn(CHIP, "p-4")}>
                <p className="text-sm font-semibold">{role}</p>
                <p className="mt-1 font-normal text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </BentoCard>
      </div>
    </section>
  );
}
