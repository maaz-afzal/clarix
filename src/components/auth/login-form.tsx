"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, Mail } from "lucide-react";
import toast from "react-hot-toast";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { getSafeCallbackUrl } from "@/lib/safe-redirect";
import {
  AuthField,
  GoogleSignIn,
  PasswordField,
  SubmitButton,
} from "./auth-ui";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));
  const [isPending, startTransition] = useTransition();
  const [isGooglePending, startGoogleTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  function onSubmit(data: LoginInput) {
    startTransition(async () => {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        toast.error("Email or password is incorrect");
        return;
      }

      toast.success("Logged in successfully!");
      router.push(callbackUrl);
      router.refresh();
    });
  }

  function handleGoogleLogin() {
    startGoogleTransition(async () => {
      await signIn("google", { redirectTo: callbackUrl });
    });
  }

  const isLoading = isPending || isGooglePending;

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <AuthField
          id="email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          disabled={isLoading}
          error={errors.email?.message}
          {...register("email")}
        />
        <div className="space-y-2">
          <PasswordField
            id="password"
            label="Password"
            icon={Lock}
            autoComplete="current-password"
            placeholder="Your password"
            disabled={isLoading}
            error={errors.password?.message}
            {...register("password")}
          />
          <p className="pr-4 text-right">
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          </p>
        </div>

        <SubmitButton
          pending={isPending}
          pendingText="Signing in..."
          disabled={isLoading}
        >
          Sign in
        </SubmitButton>
      </form>

      <GoogleSignIn
        pending={isGooglePending}
        disabled={isLoading}
        onClick={handleGoogleLogin}
      />
    </div>
  );
}
