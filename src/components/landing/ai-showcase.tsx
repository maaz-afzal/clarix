import {
  FileText,
  Flag,
  ListTree,
  MessageSquare,
  ScrollText,
} from "lucide-react";

const AI_FEATURES = [
  {
    icon: FileText,
    title: "Task descriptions",
    description: "Turn a short title into a clear description you can edit.",
  },
  {
    icon: ListTree,
    title: "Task breakdown",
    description: "Split a large piece of work into smaller tasks.",
  },
  {
    icon: Flag,
    title: "Priority suggestions",
    description: "Get a suggested priority before you set one.",
  },
  {
    icon: ScrollText,
    title: "Project summaries",
    description: "Read where a project stands in a few lines.",
  },
  {
    icon: MessageSquare,
    title: "Copilot chat",
    description: "Ask about your workspace and approve any change it proposes.",
  },
];

export function AiShowcase() {
  return (
    <section id="ai" className="scroll-mt-28 px-3 sm:px-6">
      <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-ink px-5 py-16 text-white sm:px-10 lg:p-20">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="font-(family-name:--font-display) text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              AI that does the busywork, while you stay in charge
            </h2>

            <ul className="mt-10 divide-y divide-white/10 border-y border-white/10">
              {AI_FEATURES.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex items-start gap-4 py-4">
                  <Icon
                    className="mt-0.5 size-5 shrink-0 text-lilac"
                    aria-hidden
                  />
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm text-white/65">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <figure className="rounded-[2rem] bg-ink-soft p-4 sm:p-7">
            <div aria-hidden className="space-y-4 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <span className="size-2 rounded-full bg-lilac" />
                Copilot
              </p>
              <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-plum px-4 py-3">
                Move the accessibility pass to Done.
              </p>
              <p className="w-fit max-w-[85%] rounded-3xl rounded-bl-md bg-white px-4 py-3 text-ink">
                Here is the change. Please confirm before I apply it.
              </p>
              <div className="rounded-3xl bg-white p-4 text-ink">
                <p className="font-semibold">Accessibility pass</p>
                <p className="mt-1 text-muted-foreground">Status: In Review to Done</p>
                <div className="mt-4 flex gap-2">
                  <span className="rounded-full bg-ink px-5 py-2 text-xs font-semibold text-white">
                    Confirm
                  </span>
                  <span className="rounded-full border border-ink/15 px-5 py-2 text-xs font-semibold">
                    Cancel
                  </span>
                </div>
              </div>
            </div>
            <figcaption className="mt-4 text-center text-xs text-white/60">
              Illustration of how Copilot asks before it changes anything.
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
