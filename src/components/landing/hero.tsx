import Image from "next/image";
import { ArrowRight, Lock } from "lucide-react";
import { ButtonLink } from "./shared";

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden px-4 pt-32 pb-6 sm:px-6 sm:pt-44 sm:pb-10">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-linear-to-b from-indigo-100/80 via-violet-50/50 to-background dark:from-indigo-950/60 dark:via-violet-950/20"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(99_102_241/0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgb(99_102_241/0.16)_1px,transparent_1px)] mask-[radial-gradient(ellipse_80%_65%_at_50%_20%,black_30%,transparent_100%)] bg-size-[44px_44px]"
      />

      <div className="mx-auto max-w-4xl text-center">
        <h1 className="font-(family-name:--font-display) text-4xl leading-[1.1] font-bold tracking-tight text-balance sm:text-6xl lg:text-7xl">
          Plan, track and ship projects together
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
          Clarix gives your team one place for tasks, deadlines and discussion,
          with AI that helps you write, break down and summarise the work.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink href="/register" className="w-full pr-2 sm:w-auto">
            Start for free
            <span className="flex size-9 items-center justify-center rounded-full bg-white/20">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </ButtonLink>
          <ButtonLink
            href="#features"
            variant="secondary"
            className="w-full sm:w-auto"
          >
            Explore features
          </ButtonLink>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Free to use. No credit card required.
        </p>
      </div>

      <div className="mx-auto mt-14 max-w-6xl rounded-[1.75rem] border border-indigo-200/70 bg-white/50 p-2 shadow-[0_40px_100px_-40px_rgb(67_56_202/0.55)] backdrop-blur sm:mt-20 sm:rounded-[2.25rem] sm:p-3 dark:border-white/10 dark:bg-white/5">
        <div className="overflow-hidden rounded-[1.25rem] border bg-white sm:rounded-[1.6rem]">
          <div
            aria-hidden
            className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3"
          >
            <span className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-rose-400" />
              <span className="size-2.5 rounded-full bg-amber-400" />
              <span className="size-2.5 rounded-full bg-emerald-400" />
            </span>
            <span className="mx-auto flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-8 py-1 text-xs text-slate-500">
              <Lock className="size-3" />
              Clarix
            </span>
            <span className="w-10" />
          </div>
          <div className="relative aspect-4/3 sm:aspect-2080/917">
            <Image
              src="/screenshots/board.webp"
              alt="Clarix Kanban board for a website redesign, with tasks in To Do, In Progress, In Review and Done"
              fill
              preload
              sizes="(max-width: 640px) 170vw, (max-width: 1200px) 100vw, 1130px"
              className="object-cover object-[36%_top] sm:object-top"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
