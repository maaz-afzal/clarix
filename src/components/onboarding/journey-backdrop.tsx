import { cn } from "@/lib/utils";

const LEGS = [
  "M 5 90 C 14 74, 1 56, 8 42",
  "M 8 42 C 15 14, 22 6, 40 7 C 62 8, 76 2, 90 12",
  "M 90 12 C 99 24, 99 42, 94 56 C 88 72, 90 84, 96 92",
];

const STOPS = [
  { left: "5%", top: "90%" },
  { left: "8%", top: "42%" },
  { left: "90%", top: "12%" },
  { left: "96%", top: "92%" },
];

export function JourneyBackdrop({ step }: { step: number }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[radial-gradient(ellipse_70%_60%_at_10%_100%,var(--color-oat),transparent),radial-gradient(ellipse_60%_55%_at_95%_0%,var(--color-mist),transparent)]"
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="size-full"
        fill="none"
        strokeLinecap="round"
      >
        {LEGS.map((leg, index) => (
          <g key={leg}>
            <path
              d={leg}
              stroke="var(--color-lilac)"
              strokeWidth="2"
              strokeDasharray="2 10"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={leg}
              stroke="var(--color-plum)"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
              className={cn(
                "transition-opacity duration-1000",
                index < step ? "opacity-70" : "opacity-0",
              )}
            />
          </g>
        ))}
      </svg>
      {STOPS.map((stop, index) => (
        <span
          key={stop.left}
          style={{ left: stop.left, top: stop.top }}
          className={cn(
            "absolute size-4 -translate-1/2 rounded-full border-2 transition-colors duration-700",
            index <= step
              ? "border-plum bg-plum shadow-[0_0_0_6px_rgb(94_63_143/0.15)]"
              : "border-lilac bg-paper",
          )}
        />
      ))}
    </div>
  );
}
