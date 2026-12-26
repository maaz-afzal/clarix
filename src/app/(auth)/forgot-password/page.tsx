import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
import Link from "next/link";
import ForgotPasswordForm from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset your Clarix password",
};

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        title="Forgot password?"
        description="Enter your email and we will send you a link to reset it."
      />

      <ForgotPasswordForm />

      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link
          href="/login"
          className="font-semibold text-plum underline-offset-4 hover:underline"
        >
          Back to login
        </Link>
      </p>
    </>
  );
}
