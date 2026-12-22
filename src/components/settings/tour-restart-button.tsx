"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";

export default function TourRestartButton({
  workspaceSlug,
}: {
  workspaceSlug: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleRestart() {
    startTransition(() => {
      router.push(`/${workspaceSlug}/dashboard?tour=1`);
    });
  }

  return (
    <button
      type="button"
      onClick={handleRestart}
      disabled={isPending}
      className="flex items-center gap-2 px-4 py-2 border rounded-lg text-sm font-medium hover:bg-accent transition-colors disabled:opacity-50"
    >
      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
      {isPending ? "Starting..." : "Restart tour"}
    </button>
  );
}
