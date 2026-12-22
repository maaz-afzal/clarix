"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const TOUR_STORAGE_KEY = "clarix-tour-completed";
const TOOLTIP_WIDTH = 320;
const TOOLTIP_ESTIMATED_HEIGHT = 200;
const AUTO_START_DELAY_MS = 800;
const FORCE_START_DELAY_MS = 100;

interface TourStep {
  target?: string | string[];
  title: string;
  content: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to Clarix",
    content: "Let me show you around your dashboard — it only takes a minute.",
  },
  {
    target: "[data-tour='stats']",
    title: "Your workspace at a glance",
    content:
      "Stats cards show projects, tasks, completion, and overdue work across the workspace.",
  },
  {
    target: "[data-tour='my-tasks']",
    title: "My Tasks",
    content:
      "Everything assigned to you lives here. Overdue items are flagged so nothing slips through.",
  },
  {
    target: "[data-tour='activity']",
    title: "Recent Activity",
    content:
      "See what your team is doing — task changes, comments, and assignments, as they happen.",
  },
  {
    target: ["[data-tour='nav-search']", "[data-tour='mobile-search']"],
    title: "Search anywhere",
    content:
      "Press Cmd+K (Ctrl+K on Windows) anywhere in the app to jump to projects, tasks, or search.",
  },
  {
    target: "[data-tour='copilot']",
    title: "AI Copilot",
    content:
      'The copilot answers questions about your workspace — try asking "Which tasks are overdue?"',
  },
  {
    title: "You're all set!",
    content: "Restart this tour anytime from Settings → Profile.",
  },
];

function findVisibleTarget(step: TourStep | undefined): Element | null {
  if (!step?.target) return null;

  const selectors = Array.isArray(step.target) ? step.target : [step.target];

  for (const selector of selectors) {
    const el = document.querySelector(selector);
    if (!el) continue;

    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.top >= 0) {
      return el;
    }
  }

  return null;
}

interface ProductTourProps {
  forceStart?: boolean;
}

export default function ProductTour({ forceStart = false }: ProductTourProps) {
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  const step = TOUR_STEPS[stepIndex];

  const finishTour = useCallback(() => {
    setActive(false);
    setRect(null);

    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {}

    if (window.location.search.includes("tour=1")) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    previouslyFocused.current?.focus?.();
  }, []);

  const startTour = useCallback(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    setStepIndex(0);
    setRect(null);
    setActive(true);
  }, []);

  const handleNext = useCallback(() => {
    if (stepIndex >= TOUR_STEPS.length - 1) {
      finishTour();
    } else {
      setStepIndex(stepIndex + 1);
    }
  }, [stepIndex, finishTour]);

  const handleBack = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(
      () => {
        if (cancelled) return;

        if (forceStart) {
          startTour();
          return;
        }

        try {
          if (!window.localStorage.getItem(TOUR_STORAGE_KEY)) {
            startTour();
          }
        } catch {}
      },
      forceStart ? FORCE_START_DELAY_MS : AUTO_START_DELAY_MS,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [forceStart, startTour]);

  useEffect(() => {
    if (!active || !step?.target) return;

    const selectors = Array.isArray(step.target) ? step.target : [step.target];

    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) {
        el.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
          block: "center",
        });
        break;
      }
    }
  }, [active, step]);

  useEffect(() => {
    if (!active) return;

    let raf = 0;
    const tick = () => {
      const el = findVisibleTarget(step);
      const next = el ? el.getBoundingClientRect() : null;

      setRect((prev) => {
        if (!prev && !next) return prev;
        if (
          prev &&
          next &&
          prev.top === next.top &&
          prev.left === next.left &&
          prev.width === next.width &&
          prev.height === next.height
        ) {
          return prev;
        }
        return next;
      });

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, step]);

  useEffect(() => {
    if (!active) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        finishTour();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleBack();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, finishTour, handleNext, handleBack]);

  useEffect(() => {
    if (active) nextButtonRef.current?.focus();
  }, [active, stepIndex]);

  if (!active) return null;

  const tooltipStyle: React.CSSProperties = !rect
    ? { left: "50%", top: "50%", transform: "translate(-50%, -50%)" }
    : (() => {
        const gap = 12;
        const center = rect.left + rect.width / 2;
        const left = Math.max(
          16,
          Math.min(
            center - TOOLTIP_WIDTH / 2,
            window.innerWidth - TOOLTIP_WIDTH - 16,
          ),
        );
        const spaceBelow = window.innerHeight - rect.bottom;
        const top =
          spaceBelow >= TOOLTIP_ESTIMATED_HEIGHT + gap
            ? rect.bottom + gap
            : Math.max(16, rect.top - TOOLTIP_ESTIMATED_HEIGHT - gap);
        return { left, top, width: TOOLTIP_WIDTH };
      })();

  const isLastStep = stepIndex === TOUR_STEPS.length - 1;

  return (
    <>
      {/* Click blocker — tour ke dauran page interaction band. */}
      <div className="fixed inset-0 z-[60]" aria-hidden="true" />

      {/* Dim + spotlight cutout (ya centered steps ke liye full dim) */}
      {rect ? (
        <div
          className="fixed z-[60] rounded-lg border-2 border-primary/70 pointer-events-none motion-safe:transition-all motion-safe:duration-200"
          style={{
            left: rect.left - 6,
            top: rect.top - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55)",
          }}
          aria-hidden="true"
        />
      ) : (
        <div
          className="fixed inset-0 z-[60] bg-black/55 pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Tooltip */}
      <div
        className="fixed z-[61] rounded-xl border bg-card p-4 shadow-xl"
        style={tooltipStyle}
        role="dialog"
        aria-modal="true"
        aria-label={`Product tour, step ${stepIndex + 1} of ${TOUR_STEPS.length}`}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold">{step.title}</h3>
          <button
            type="button"
            onClick={finishTour}
            aria-label="Skip tour"
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-muted-foreground">{step.content}</p>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {stepIndex + 1} of {TOUR_STEPS.length}
          </span>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={handleBack}
                className="flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Back
              </button>
            )}

            <button
              ref={nextButtonRef}
              type="button"
              onClick={handleNext}
              className={cn(
                "flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                "bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              {isLastStep ? "Finish" : "Next"}
              {!isLastStep && (
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
