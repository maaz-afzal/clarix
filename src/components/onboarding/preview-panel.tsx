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

function Pattern({ step }: { step: number }) {
  if (step === 0) {
    return (
      <span className="absolute inset-0 -z-10 bg-[radial-gradient(rgb(203_184_232/0.3)_1.5px,transparent_1.5px)] mask-[radial-gradient(ellipse_at_center,black_10%,transparent_70%)] bg-size-[22px_22px]" />
    );
  }
  if (step === 1) {
    return (
      <span className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(203_184_232/0.09)_50%,transparent_50%)] mask-[linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)] bg-size-[128px_100%]" />
    );
  }
  if (step === 2) {
    return (
      <>
        <Orbit size="26rem" duration={28} />
        <Orbit size="36rem" duration={46} />
      </>
    );
  }
  return (
    <span className="absolute top-1/2 left-1/2 -z-10 size-[48rem] -translate-1/2 bg-[repeating-conic-gradient(rgb(203_184_232/0.1)_0_8deg,transparent_8deg_24deg)] mask-[radial-gradient(circle,black,transparent_65%)] motion-safe:animate-[spin_80s_linear_infinite]" />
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
      <div className="relative isolate flex flex-1 items-center justify-center px-10 py-14">
        <Pattern step={step} />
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
