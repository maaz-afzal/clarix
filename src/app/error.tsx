"use client";

import { useEffect } from "react";
import { ButtonLink, Logo, buttonStyles } from "@/components/landing/shared";
import { displayFont } from "@/lib/fonts";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ error, reset }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      className={`${displayFont.variable} theme-public flex min-h-dvh flex-col justify-between gap-10 p-6 sm:p-12`}
    >
      <Logo />
      <svg
        aria-hidden
        viewBox="0 0 800 120"
        preserveAspectRatio="none"
        className="-mx-6 h-28 w-[calc(100%+3rem)] sm:-mx-12 sm:w-[calc(100%+6rem)]"
        fill="none"
        stroke="var(--color-plum)"
        strokeWidth="2"
      >
        <path
          d="M0 60H260L285 25L320 100L345 60H370"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M440 60H800"
          strokeDasharray="4 8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <main className="max-w-xl">
        <h1 className="font-(family-name:--font-display) text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Something went wrong
        </h1>
        <p className="mt-5 text-muted-foreground">
          An unexpected error occurred. Please try again.
        </p>
        {error.digest && (
          <p className="mt-2 text-xs text-muted-foreground">
            Error ID: <span className="font-mono">{error.digest}</span>
          </p>
        )}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={reset} className={buttonStyles()}>
            Try again
          </button>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </div>
      </main>
    </div>
  );
}
