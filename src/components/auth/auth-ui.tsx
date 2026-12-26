"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { buttonStyles } from "@/components/landing/shared";
import { cn } from "@/lib/utils";

type FieldProps = React.ComponentProps<"input"> & {
  id: string;
  label: string;
  icon: LucideIcon;
  error?: string;
  trailing?: React.ReactNode;
};

export function AuthField({
  id,
  label,
  icon: Icon,
  error,
  trailing,
  className,
  ...props
}: FieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="pl-4 text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Icon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "h-12 w-full rounded-full border bg-paper pr-4 pl-11 text-base transition outline-none placeholder:text-muted-foreground/70 hover:border-ink/25 focus:border-plum focus:bg-white focus:ring-4 focus:ring-lilac/45 disabled:opacity-50 aria-invalid:border-destructive sm:text-sm",
            trailing && "pr-14",
            className,
          )}
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <p id={`${id}-error`} className="pl-4 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function PasswordField(props: Omit<FieldProps, "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <AuthField
      {...props}
      type={visible ? "text" : "password"}
      data-password
      trailing={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          disabled={props.disabled}
          aria-label={`Show ${props.label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-plum"
        >
          <Icon className="size-4" aria-hidden />
        </button>
      }
    />
  );
}

function Spinner() {
  return (
    <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
  );
}

export function SubmitButton({
  pending,
  pendingText,
  disabled,
  children,
}: {
  pending: boolean;
  pendingText: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={disabled ?? pending}
      className={cn(
        buttonStyles("primary"),
        "w-full disabled:pointer-events-none disabled:opacity-60",
      )}
    >
      {pending ? (
        <>
          <Spinner />
          {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** Divider plus "Continue with Google", shared by login and register */
export function GoogleSignIn({
  pending,
  disabled,
  onClick,
}: {
  pending: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or continue with
        <span className="h-px flex-1 bg-border" />
      </div>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cn(
          buttonStyles("secondary"),
          "w-full disabled:pointer-events-none disabled:opacity-60",
        )}
      >
        {pending ? (
          <Spinner />
        ) : (
          <svg className="size-5" viewBox="0 0 24 24" aria-hidden>
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
        )}
        Continue with Google
      </button>
    </>
  );
}

/** Icon, title and message for "check your email" and "invalid link" states */
export function AuthNotice({
  icon: Icon,
  title,
  href,
  linkText,
  children,
}: {
  icon: LucideIcon;
  title: string;
  href: string;
  linkText: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-[2rem] border bg-mist p-7 text-center"
      aria-live="polite"
    >
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-ink text-lilac">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground">{children}</p>
      <Link href={href} className={cn(buttonStyles("secondary", "sm"), "mt-5")}>
        {linkText}
      </Link>
    </div>
  );
}
