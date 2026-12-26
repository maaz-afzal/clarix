import Image from "next/image";
import { ArrowRight, Lock } from "lucide-react";
import { ButtonLink } from "./shared";

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden px-4 pt-32 pb-6 sm:px-6 sm:pt-48 sm:pb-24">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(94_63_143/0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgb(94_63_143/0.09)_1px,transparent_1px)] mask-[radial-gradient(ellipse_80%_65%_at_50%_20%,black_30%,transparent_100%)] bg-size-[44px_44px]"
      />

      <div className="mx-auto max-w-4xl text-center">
        <h1 className="font-(family-name:--font-display) text-4xl leading-[1.1] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-7xl">
          Plan, track and ship projects together
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
          Clarix gives your team one place for tasks, deadlines and discussion,
          with AI that helps you write, break down and summarise the work.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink href="/register" className="w-full sm:w-auto">
            Start for free
            <ArrowRight
              className="size-4 transition-transform group-hover/button:translate-x-1"
              aria-hidden
            />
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

      <div className="relative mx-auto mt-32 max-w-6xl sm:mt-48">
        <Image
          src="/mascots/hero.webp"
          alt=""
          width={800}
          height={352}
          preload
          sizes="(max-width: 640px) 176px, 300px"
          className="pointer-events-none absolute bottom-full left-1/2 z-10 h-auto w-44 -translate-x-1/2 translate-y-[16.8%] sm:w-75"
        />
        <div className="rounded-[1.75rem] border border-ink/10 bg-oat p-2 shadow-[0_50px_100px_-50px_rgb(35_26_49/0.45)] sm:rounded-[2.25rem] sm:p-3">
          <div className="overflow-hidden rounded-[1.25rem] border bg-white sm:rounded-[1.6rem]">
            <div
              aria-hidden
              className="flex items-center gap-3 border-b bg-paper px-4 py-3"
            >
              <span className="flex gap-1.5">
                <span className="size-2.5 rounded-full bg-ink/15" />
                <span className="size-2.5 rounded-full bg-ink/15" />
                <span className="size-2.5 rounded-full bg-ink/15" />
              </span>
              <span className="mx-auto flex items-center gap-1.5 rounded-full border bg-white px-8 py-1 text-xs text-muted-foreground">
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
      </div>
    </section>
  );
}
