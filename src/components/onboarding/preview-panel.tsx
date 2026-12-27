import { InteractiveGrid } from "@/components/auth/interactive-grid";

const CAPTIONS = [
  "Your sidebar, as your team will see it",
  "A first look at your board",
  "Everyone you invite joins this workspace",
  "Your workspace is waiting",
];

function Orbit({ size, duration }: { size: string; duration: number }) {
  return (
    <span
      className="absolute top-1/2 left-1/2 -z-10 -translate-1/2 rounded-full border border-lilac/15"
      style={{ width: size, height: size }}
    >
      <span
        className="absolute inset-0 motion-safe:animate-spin"
        style={{ animationDuration: `${duration}s` }}
      >
        <span className="absolute -top-1 left-1/2 size-2 rounded-full bg-lilac shadow-[0_0_14px_3px_rgb(203_184_232/0.6)]" />
      </span>
    </span>
  );
}

export function PreviewPanel({
  step,
  children,
}: {
  step: number;
  children: React.ReactNode;
}) {
  return (
    <div
      aria-hidden
      className="relative isolate hidden flex-col overflow-hidden rounded-[2rem] bg-ink bg-[radial-gradient(ellipse_90%_60%_at_50%_0%,rgb(94_63_143/0.65),transparent)] text-white lg:flex"
    >
      <InteractiveGrid className="text-lilac" />
      <div className="relative isolate flex flex-1 items-center justify-center px-10 py-14">
        <Orbit size="26rem" duration={28} />
        <Orbit size="36rem" duration={46} />
        <div
          key={step}
          className="flex w-full justify-center motion-safe:animate-[step-in_0.35s_ease-out]"
        >
          {children}
        </div>
      </div>
      <p className="pb-8 text-center text-sm text-white/65">{CAPTIONS[step]}</p>
    </div>
  );
}
