import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
import RegisterForm from "@/components/auth/register-form";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create your free Clarix account",
};

type Props = {
  searchParams: Promise<{ callbackUrl?: string }>;
};

export default async function RegisterPage({ searchParams }: Props) {
  const { callbackUrl } = await searchParams;
  const loginHref = callbackUrl
    ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/login";

  return (
    <>
      <AuthHeading
        title="Create your account"
        description="Start managing your projects with AI assistance."
      />

      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={loginHref}
          className="font-semibold text-plum underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
