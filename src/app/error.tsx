"use client";

import { useEffect } from "react";
import { ButtonLink, buttonStyles } from "@/components/landing/shared";
import { StatusScreen } from "@/components/shared/status-screen";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ error, reset }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      mascot="thinking"
      title="Something went wrong"
      description="An unexpected error occurred. Please try again."
      digest={error.digest}
    >
      <button type="button" onClick={reset} className={buttonStyles()}>
        Try again
      </button>
      <ButtonLink href="/" variant="secondary">
        Back to home
      </ButtonLink>
    </StatusScreen>
  );
}
