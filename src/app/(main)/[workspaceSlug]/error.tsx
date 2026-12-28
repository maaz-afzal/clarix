"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import ErrorState, {
  PRIMARY_ACTION,
  SECONDARY_ACTION,
} from "@/components/shared/error-state";
import { useRetry } from "@/hooks/use-retry";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function WorkspaceError({ error, reset }: Props) {
  const { retry, isPending } = useRetry(reset);
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      title="Could not load workspace"
      description="There was a problem loading this workspace's data. Please try again."
      digest={error.digest}
    >
      <button
        type="button"
        onClick={retry}
        disabled={isPending}
        className={PRIMARY_ACTION}
      >
        {isPending ? "Retrying..." : "Try again"}
      </button>
      <Link
        href={`/${workspaceSlug}`}
        className={SECONDARY_ACTION}
      >
        Go to Workspace
      </Link>
    </ErrorState>
  );
}
