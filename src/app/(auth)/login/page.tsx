import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/auth/login-form";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to your Clarix account",
};

type Props = {
  searchParams: Promise<{ callbackUrl?: string; reset?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const { callbackUrl, reset } = await searchParams;
  const registerHref = callbackUrl
    ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/register";
  return (
    <div className="w-full max-w-md space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="text-muted-foreground text-sm">
          Sign in to your account to continue
        </p>
      </div>

      {reset === "1" && (
        <div
          className="rounded-lg bg-green-100 px-4 py-3 text-sm text-green-700"
          role="status"
        >
          Password updated. Please sign in with your new password.
        </div>
      )}

      <div className="bg-card border rounded-xl p-6 shadow-sm">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
        <div className="mt-3 text-right">
          <Link
            href="/forgot-password"
            className="text-xs text-muted-foreground hover:text-foreground hover:underline transition-colors"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link
            href={registerHref}
            className="text-primary font-medium hover:underline"
          >
            Sign up free
          </Link>
        </p>
        <Link
          href="/"
          className="text-xs text-muted-foreground hover:text-foreground transition-colors block"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
