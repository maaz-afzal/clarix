import { Fragment } from "react";
import { SectionHeading } from "./shared";

const STEPS = [
  {
    title: "Create a workspace",
    description:
      "Sign up with email or Google and name your workspace. A sample project helps you look around.",
  },
  {
    title: "Invite your team",
    description:
      "Send invitations and choose who joins as an admin and who joins as a member.",
  },
  {
    title: "Manage your work",
    description:
      "Create projects, assign tasks and follow progress on the board, list or calendar.",
  },
];

function Connector() {
  return (
    <li aria-hidden className="relative hidden lg:block">
      <svg
        viewBox="0 0 64 240"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-10 h-[calc(100%-5rem)] w-full text-lilac"
      >
        <path
          d="M0 232 H24 Q32 232 32 224 V16 Q32 8 40 8 H62"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="5 5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="absolute top-10 right-0 size-2 rotate-45 border-t-2 border-r-2 border-lilac" />
    </li>
  );
}

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-28 px-4 py-28 sm:px-6 sm:py-40"
    >
      <SectionHeading
        title="Up and running in three steps"
        description="There is nothing to install. Everything happens in your browser."
      />

      <ol className="mx-auto mt-14 grid max-w-6xl gap-6 sm:mt-20 lg:grid-cols-[1fr_4rem_1fr_4rem_1fr] lg:gap-0">
        {STEPS.map((step, index) => (
          <Fragment key={step.title}>
            {index > 0 && <Connector />}
            <li className="flex flex-col">
              <div className="flex">
                <div className="flex w-24 shrink-0 items-start">
                  <span className="flex size-20 items-center justify-center rounded-full bg-ink font-(family-name:--font-display) text-xl font-semibold text-lilac">
                    {index + 1}
                  </span>
                </div>
                <div className="h-24 flex-1 rounded-t-[2rem] bg-oat" />
              </div>
              <div className="flex-1 rounded-[2rem] rounded-tr-none bg-oat p-8">
                <h3 className="font-(family-name:--font-display) text-xl font-semibold">
                  {step.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
            </li>
          </Fragment>
        ))}
      </ol>
    </section>
  );
}
