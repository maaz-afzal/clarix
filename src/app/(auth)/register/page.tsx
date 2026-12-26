import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
import RegisterForm from "@/components/auth/register-form";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create your free Clarix account",
};

export default function RegisterPage() {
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
          href="/login"
          className="font-semibold text-plum underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
