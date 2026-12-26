"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const CELL = 44;

const lines = (strength: number) => {
  const color = `color-mix(in srgb, currentColor ${strength}%, transparent)`;
  return {
    backgroundImage: `linear-gradient(to right, ${color} 1px, transparent 1px), linear-gradient(to bottom, ${color} 1px, transparent 1px)`,
    backgroundSize: `${CELL}px ${CELL}px`,
  };
};

export function InteractiveGrid({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = ref.current;
    const area = grid?.parentElement;
    if (!grid || !area) return;

    function move(event: PointerEvent) {
      if (!grid || event.pointerType !== "mouse") return;
      const box = grid.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      grid.style.setProperty("--x", `${x}px`);
      grid.style.setProperty("--y", `${y}px`);
      grid.style.setProperty("--cell-x", `${Math.floor(x / CELL) * CELL}px`);
      grid.style.setProperty("--cell-y", `${Math.floor(y / CELL) * CELL}px`);
      grid.dataset.active = "true";
    }

    function leave() {
      delete grid?.dataset.active;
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
      className={cn(
        "group/grid pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]",
        className,
      )}
    >
      <div className="absolute inset-0" style={lines(9)} />
      <div className="absolute inset-0 opacity-0 transition-opacity duration-500 group-data-active/grid:opacity-100">
        <div
          className="absolute inset-0"
          style={{
            ...lines(45),
            maskImage:
              "radial-gradient(180px circle at var(--x) var(--y), black, transparent)",
          }}
        />
        <span
          className="absolute top-0 left-0 translate-x-(--cell-x) translate-y-(--cell-y) bg-current opacity-10 transition-[translate] duration-200 ease-out"
          style={{ width: CELL, height: CELL }}
        />
      </div>
    </div>
  );
}
