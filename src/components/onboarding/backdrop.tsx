import { InteractiveGrid } from "@/components/auth/interactive-grid";

const ACROSS = [
  { top: 88, duration: 11, delay: 0 },
  { top: 396, duration: 14, delay: -6 },
  { top: 660, duration: 12, delay: -3 },
];

const DOWN = [
  { left: 44, duration: 10, delay: -2 },
  { left: 264, duration: 15, delay: -9 },
  { left: "calc(100% - 66px)", duration: 12, delay: -5 },
];

export function OnboardingBackdrop() {
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_70%_60%_at_15%_10%,var(--color-mist),transparent),radial-gradient(ellipse_60%_55%_at_90%_95%,var(--color-oat),transparent)]"
      />
      <InteractiveGrid className="text-plum" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden motion-reduce:hidden"
      >
        {ACROSS.map(({ top, duration, delay }) => (
          <span
            key={top}
            className="absolute left-0 h-px w-40 animate-[beam-across_linear_infinite] bg-linear-to-r from-transparent to-plum"
            style={{
              top,
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
        {DOWN.map(({ left, duration, delay }) => (
          <span
            key={left}
            className="absolute top-0 h-40 w-px animate-[beam-down_linear_infinite] bg-linear-to-b from-transparent to-plum"
            style={{
              left,
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
      </div>
    </>
  );
}
