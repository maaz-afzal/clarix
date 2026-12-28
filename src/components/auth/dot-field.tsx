"use client";

import { useEffect, useRef } from "react";

const dots = (radius: number, color: string) => ({
  backgroundImage: `radial-gradient(${color} ${radius}px, transparent ${radius}px)`,
  backgroundSize: "24px 24px",
});

export function DotField() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = ref.current;
    const area = field?.parentElement;
    if (!field || !area) return;

    function move(event: PointerEvent) {
      if (!field || event.pointerType !== "mouse") return;
      const box = field.getBoundingClientRect();
      field.style.setProperty("--x", `${event.clientX - box.left}px`);
      field.style.setProperty("--y", `${event.clientY - box.top}px`);
      field.dataset.active = "true";
    }

    function leave() {
      delete field?.dataset.active;
    }

    area.addEventListener("pointermove", move);
    area.addEventListener("pointerleave", leave);
    return () => {
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      className="group/dots pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,var(--color-mist),transparent_60%)]"
    >
      <div
        className="absolute inset-0"
        style={dots(1, "rgb(94 63 143 / 0.22)")}
      />
      <div
        className="absolute inset-0 opacity-0 transition-opacity duration-500 group-data-active/dots:opacity-100"
        style={{
          ...dots(2.5, "var(--color-plum)"),
          maskImage:
            "radial-gradient(150px circle at var(--x) var(--y), black, transparent)",
        }}
      />
    </div>
  );
}
