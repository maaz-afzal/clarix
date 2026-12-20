"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { resetPassword } from "@/actions/auth";

const resetFormSchema = z
  .object({
    password: resetPasswordSchema.shape.password,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetFormInput = z.infer<typeof resetFormSchema>;

const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

export default function ResetPasswordForm({ token }: { token?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetFormInput>({
    resolver: zodResolver(resetFormSchema),
  });

  if (!token || !TOKEN_PATTERN.test(token)) {
    return (
      <div className="space-y-4 text-center" aria-live="polite">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <XCircle
            className="h-6 w-6 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">Invalid reset link</p>
          <p className="text-sm text-muted-foreground">
            This password reset link is invalid. Request a new one and make sure
            you open the full link from your email.
          </p>
        </div>
        <Link
          href="/forgot-password"
          className="inline-block text-sm text-primary font-medium hover:underline"
        >
          Request a new link
        </Link>
      </div>
    );
  }

  function onSubmit(data: ResetFormInput) {
    if (!token) return;

    startTransition(async () => {
      const result = await resetPassword({
        token,
        password: data.password,
      });

      if (!result.success) {
        toast.error(result.error || "Could not reset your password");
        return;
      }

      toast.success("Password updated successfully");
      router.push("/login?reset=1");
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium">
          New password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="Min. 8 characters"
          disabled={isPending}
          {...register("password")}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 transition-colors"
        />
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Confirm new password
        </label>
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat your new password"
          disabled={isPending}
          {...register("confirmPassword")}
          className="w-full px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 transition-colors"
        />
        {errors.confirmPassword && (
          <p className="text-xs text-destructive">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {isPending ? (
          <>
            <span className="h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            Updating password...
          </>
        ) : (
          "Set new password"
        )}
      </button>
    </form>
  );
}
