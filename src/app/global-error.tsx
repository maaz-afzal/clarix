"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import "./globals.css";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ error, reset }: Props) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="theme-public flex min-h-dvh items-center justify-center p-4 font-sans">
        <div
          role="alert"
          className="w-full max-w-md space-y-4 rounded-[2.5rem] border bg-card p-10 text-center shadow-xl"
        >
          <h2 className="text-2xl font-semibold">Something went wrong</h2>
          <p className="text-sm text-muted-foreground">
            The app failed to load. Please try the page again.
          </p>
          {error.digest && (
            <p className="text-xs text-muted-foreground">
              Error ID: <span className="font-mono">{error.digest}</span>
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-ink px-7 py-3 text-sm font-semibold text-white hover:bg-ink-soft"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
