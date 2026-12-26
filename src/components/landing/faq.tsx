import { Plus } from "lucide-react";
import { ButtonLink } from "./shared";

const FAQS = [
  {
    question: "Is Clarix free?",
    answer: "Yes. There are no paid plans and no credit card is required.",
  },
  {
    question: "Who can see my data?",
    answer:
      "Only members of your workspace. Access is checked on the server for every request.",
  },
  {
    question: "What happens to my data when I use AI?",
    answer:
      "The task, project and member details needed to answer are sent to Google Gemini. Avoid AI features for information you cannot share with a third party.",
  },
  {
    question: "What can each role do?",
    answer:
      "Owners have full control. Admins manage members, labels, projects and all tasks. Members create tasks, comment and edit tasks they created or are assigned to.",
  },
  {
    question: "Do I need to install anything?",
    answer: "No. Clarix runs in your web browser.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-28 px-4 pb-24 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <h2 className="font-(family-name:--font-display) text-3xl font-bold tracking-tight text-balance sm:text-4xl md:text-5xl">
            Questions, answered
          </h2>
          <p className="mt-4 max-w-sm text-muted-foreground">
            The quickest way to learn the rest is to try it with the sample
            project.
          </p>
          <ButtonLink href="/register" className="mt-7">
            Create free account
          </ButtonLink>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, index) => (
            <details
              key={faq.question}
              open={index === 0}
              className="group rounded-[1.75rem] border bg-card transition-colors open:border-indigo-200 open:bg-indigo-50/60 dark:open:border-indigo-500/40 dark:open:bg-indigo-950/30"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[1.75rem] py-4 pr-4 pl-6 font-semibold focus-visible:outline-2 focus-visible:outline-indigo-500 [&::-webkit-details-marker]:hidden">
                {faq.question}
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted transition group-open:rotate-45 group-open:bg-indigo-600 group-open:text-white">
                  <Plus className="size-4" aria-hidden />
                </span>
              </summary>
              <p className="px-6 pb-6 text-sm leading-relaxed text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
