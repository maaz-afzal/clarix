import {
  FileText,
  Flag,
  ListTree,
  MessageSquare,
  ScrollText,
  Sparkles,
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
      <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-indigo-950 px-5 py-14 text-white sm:px-10 lg:p-16">
        <div
          aria-hidden
          className="absolute -top-40 -right-32 -z-10 size-112 rounded-full bg-violet-600/40 blur-3xl"
        />

        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <h2 className="font-(family-name:--font-display) text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              AI that does the busywork, while you stay in charge
            </h2>

            <ul className="mt-8 space-y-2">
              {AI_FEATURES.map(({ icon: Icon, title, description }) => (
                <li
                  key={title}
                  className="flex items-start gap-4 rounded-3xl p-3 transition-colors hover:bg-white/10"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                    <Icon className="size-4 text-indigo-200" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="text-sm text-indigo-200">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <figure className="rounded-[2rem] border border-white/15 bg-white/10 p-4 backdrop-blur sm:p-6">
            <div aria-hidden className="space-y-4 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <Sparkles className="size-4 text-amber-300" />
                Copilot
              </p>
              <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-indigo-500 px-4 py-3">
                Move the accessibility pass to Done.
              </p>
              <p className="w-fit max-w-[85%] rounded-3xl rounded-bl-md bg-white px-4 py-3 text-slate-800">
                Here is the change. Please confirm before I apply it.
              </p>
              <div className="rounded-3xl bg-white p-4 text-slate-900">
                <p className="font-semibold">Accessibility pass</p>
                <p className="mt-1 text-slate-500">Status: In Review to Done</p>
                <div className="mt-4 flex gap-2">
                  <span className="rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white">
                    Confirm
                  </span>
                  <span className="rounded-full border border-slate-300 px-5 py-2 text-xs font-semibold">
                    Cancel
                  </span>
                </div>
              </div>
            </div>
            <figcaption className="mt-4 text-center text-xs text-indigo-200">
              Illustration of how Copilot asks before it changes anything.
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
