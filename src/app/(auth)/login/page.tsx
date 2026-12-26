import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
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
    <>
      <AuthHeading
        title="Welcome back"
        description="Sign in to pick up where you left off."
      />

      {reset === "1" && (
        <div
          className="rounded-full bg-emerald-50 px-5 py-3 text-center text-sm text-emerald-800"
          role="status"
        >
          Password updated. Please sign in with your new password.
        </div>
      )}

      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          href={registerHref}
          className="font-semibold text-plum underline-offset-4 hover:underline"
        >
          Sign up free
        </Link>
      </p>
    </>
  );
}
