"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { LogIn } from "lucide-react";
import { acceptInvitation } from "@/actions/members";
import { buttonStyles } from "@/components/landing/shared";
import { cn } from "@/lib/utils";

export function JoinWorkspaceButton({
  token,
  workspaceName,
}: {
  token: string;
  workspaceName: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleJoin() {
    setError(null);
    startTransition(async () => {
      const result = await acceptInvitation(token);

      if (!result.success || !result.workspaceSlug) {
        const message = result.error || "Could not accept invitation";
        setError(message);
        toast.error(message);
        router.refresh();
        return;
      }

      toast.success(`Welcome to ${workspaceName}`);
      router.push(`/${result.workspaceSlug}/dashboard`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleJoin}
        disabled={isPending}
        aria-busy={isPending}
        className={cn(
          buttonStyles(),
          "w-full disabled:pointer-events-none disabled:opacity-60",
        )}
      >
        {isPending ? (
          <>
            <span
              aria-hidden
              className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
            Joining workspace...
          </>
        ) : (
          <>
            <LogIn className="size-4" aria-hidden />
            Join workspace
          </>
        )}
      </button>
      {error && (
        <p role="alert" className="text-center text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
