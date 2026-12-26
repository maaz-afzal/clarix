import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
import ResetPasswordForm from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Set a new password for your Clarix account",
};

type Props = {
  searchParams: Promise<{ token?: string }>;
};

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token } = await searchParams;

  return (
    <>
      <AuthHeading
        title="Reset your password"
        description="Choose a new password for your account."
      />

      <ResetPasswordForm token={token} />
    </>
  );
}
