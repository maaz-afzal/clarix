"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { buttonStyles } from "@/components/landing/shared";
import { cn } from "@/lib/utils";

export function SwitchAccount({ token }: { token: string }) {
  const [isPending, setIsPending] = useState(false);

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        setIsPending(true);
        signOut({
          callbackUrl: `/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`,
        });
      }}
      className={cn(buttonStyles(), "disabled:opacity-60")}
    >
      {isPending ? "Signing out..." : "Use a different account"}
    </button>
  );
}
