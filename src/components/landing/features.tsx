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

function BentoCard({
  icon: Icon,
  title,
  description,
  className,
  previewClassName = "bg-oat",
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  className?: string;
  previewClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-[2rem] border bg-card transition-[border-color,box-shadow] duration-300 hover:border-ink/25 hover:shadow-[0_30px_60px_-40px_rgb(35_26_49/0.45)]",
        className,
      )}
    >
      <div
        aria-hidden
        className={cn(
          "m-2 flex min-h-52 flex-1 items-center justify-center rounded-[1.6rem] p-5",
          previewClassName,
        )}
      >
        {children}
      </div>
      <div className="px-7 pt-5 pb-7">
        <h3 className="flex items-center gap-2.5 text-lg font-semibold">
          <Icon className="size-5 shrink-0 text-plum" aria-hidden />
          {title}
        </h3>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </article>
  );
}

const CHIP =
  "rounded-2xl border bg-white px-3 py-2.5 text-xs font-medium shadow-sm";

const COLUMNS = [
  { name: "To Do", dot: "bg-ink/30", tasks: ["Audit pages", "Write copy"] },
  { name: "In Progress", dot: "bg-plum", tasks: ["Pricing layout"] },
  { name: "Done", dot: "bg-[#4f7564]", tasks: ["Sitemap", "Interviews"] },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-28 px-4 py-28 sm:px-6 sm:py-40">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-2 lg:items-end">
        <h2 className="max-w-lg font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance sm:text-4xl md:text-5xl">
          Everything your team works with
        </h2>
        <p className="max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg lg:justify-self-end">
          Boards, people, progress and AI share the same data, so nothing has to
          be copied between tools.
        </p>
      </div>

      <div className="mx-auto mt-14 grid max-w-6xl gap-5 sm:mt-20 md:grid-cols-2 lg:grid-cols-6">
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

          previewClassName="bg-mist">
          <div className="w-full max-w-60 space-y-2">
            <p className={cn(CHIP, "ml-auto w-fit bg-ink text-white")}>
              Break down the launch
            </p>
            {["Prepare landing page", "Write announcement", "Test sign up"].map(
              (task) => (
                <p key={task} className={cn(CHIP, "flex items-center gap-2")}>
                  <Sparkles className="size-3 text-plum" />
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
                ["AK", "bg-ink"],
                ["SM", "bg-plum"],
                ["HR", "bg-[#8d7a66]"],
                ["NZ", "bg-[#4f7564]"],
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

          previewClassName="bg-ink">
          <div className="flex h-32 w-full max-w-60 items-end gap-2">
            {["h-1/3", "h-1/2", "h-2/5", "h-2/3", "h-3/5", "h-5/6", "h-full"].map(
              (height, index) => (
                <span
                  key={index}
                  className={cn(
                    "flex-1 rounded-t-lg bg-lilac last:bg-paper",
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
              ["You were assigned a task", "bg-plum"],
              ["Sara mentioned you", "bg-[#d98b8b]"],
              ["A task is due tomorrow", "bg-[#c99a4e]"],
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

          previewClassName="bg-mist">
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
