"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { buttonStyles } from "@/components/landing/shared";
import { cn } from "@/lib/utils";

interface SwitchAccountProps {
  token: string;
  label?: string;
  variant?: "primary" | "secondary";
  link?: boolean;
  className?: string;
}

export function SwitchAccount({
  token,
  label = "Use a different account",
  variant = "primary",
  link = false,
  className,
}: SwitchAccountProps) {
  const [isPending, setIsPending] = useState(false);
  const callbackUrl = `/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`;

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        setIsPending(true);
        signOut({ redirectTo: callbackUrl });
      }}
      className={cn(
        link
          ? "rounded-sm font-semibold text-plum underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum disabled:opacity-60"
          : cn(buttonStyles(variant), "disabled:opacity-60"),
        className,
      )}
    >
      {isPending ? "Signing out..." : label}
    </button>
  );
}
