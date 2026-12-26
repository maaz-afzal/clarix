"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, MailCheck } from "lucide-react";
import toast from "react-hot-toast";
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "@/lib/validations/auth";
import { requestPasswordReset } from "@/actions/auth";
import { AuthField, AuthNotice, SubmitButton } from "./auth-ui";

export default function ForgotPasswordForm() {
  const [isPending, startTransition] = useTransition();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  function onSubmit(data: ForgotPasswordInput) {
    startTransition(async () => {
      const result = await requestPasswordReset(data);

      if (!result.success) {
        toast.error(result.error || "Could not send reset link");
        return;
      }

      setSubmittedEmail(data.email);
    });
  }

  if (submittedEmail) {
    return (
      <AuthNotice
        icon={MailCheck}
        title="Check your email"
        href="/login"
        linkText="Back to login"
      >
        If an account exists for{" "}
        <span className="font-medium break-all text-foreground">
          {submittedEmail}
        </span>
        , we&apos;ve sent a password reset link. The link expires in 1 hour.
      </AuthNotice>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <AuthField
        id="email"
        label="Email"
        icon={Mail}
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        disabled={isPending}
        error={errors.email?.message}
        {...register("email")}
      />
      <SubmitButton pending={isPending} pendingText="Sending link...">
        Send reset link
      </SubmitButton>
    </form>
  );
}
