"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { Lock, Mail, User } from "lucide-react";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { registerUser } from "@/actions/auth";
import { getSafeCallbackUrl } from "@/lib/safe-redirect";
import {
  AuthField,
  GoogleSignIn,
  PasswordField,
  SubmitButton,
} from "./auth-ui";

export default function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));
  const [isPending, startTransition] = useTransition();
  const [isGooglePending, startGoogleTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

  function onSubmit(data: RegisterInput) {
    startTransition(async () => {
      const result = await registerUser(data);

      if (!result.success) {
        toast.error(result.error || "Registration failed");
        return;
      }

      const loginResult = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (loginResult?.error) {
        toast.success("Account created! Please log in.");
        router.push("/login");
        return;
      }

      toast.success("Welcome to Clarix!");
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
          id="name"
          label="Full name"
          icon={User}
          type="text"
          autoComplete="name"
          placeholder="Your name"
          disabled={isLoading}
          error={errors.name?.message}
          {...register("name")}
        />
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
        <PasswordField
          id="password"
          label="Password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Min. 8 characters"
          disabled={isLoading}
          error={errors.password?.message}
          {...register("password")}
        />

        <SubmitButton
          pending={isPending}
          pendingText="Creating account..."
          disabled={isLoading}
        >
          Create account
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
