"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lock, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { resetPassword } from "@/actions/auth";
import { AuthNotice, PasswordField, SubmitButton } from "./auth-ui";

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
      <AuthNotice
        icon={XCircle}
        title="Invalid reset link"
        href="/forgot-password"
        linkText="Request a new link"
      >
        This password reset link is invalid. Request a new one and make sure you
        open the full link from your email.
      </AuthNotice>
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
      <PasswordField
        id="password"
        label="New password"
        icon={Lock}
        autoComplete="new-password"
        placeholder="Min. 8 characters"
        disabled={isPending}
        error={errors.password?.message}
        {...register("password")}
      />
      <PasswordField
        id="confirmPassword"
        label="Confirm new password"
        icon={Lock}
        autoComplete="new-password"
        placeholder="Repeat your new password"
        disabled={isPending}
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <SubmitButton pending={isPending} pendingText="Updating password...">
        Set new password
      </SubmitButton>
    </form>
  );
}
