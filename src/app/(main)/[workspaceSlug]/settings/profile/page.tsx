import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import connectDB from "@/lib/db";
import User from "@/models/User";
import ProfileForm from "@/components/settings/profile-form";
import ChangePasswordForm from "@/components/settings/change-password-form";
import EmailNotificationsToggle from "@/components/settings/email-notifications-toggle";
import TourRestartButton from "@/components/settings/tour-restart-button";
import { normalizeEmailPreferences } from "@/lib/email-preferences";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Profile Settings" };

type Props = {
  params: Promise<{ workspaceSlug: string }>;
};

export default async function ProfilePage({ params }: Props) {
  const { workspaceSlug } = await params;
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  await connectDB();
  const dbUser = await User.findById(session.user.id)
    .select("emailNotifications password image")
    .lean();

  const hasPassword = Boolean(dbUser?.password);

  const user = {
    name: session.user.name ?? "",
    email: session.user.email ?? "",
    image: dbUser?.image ?? undefined,
  };

  return (
    <div className="p-6 max-w-lg space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Profile Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your personal information
        </p>
      </div>

      <div className="border rounded-xl p-6 bg-card">
        <ProfileForm user={user} />
      </div>

      {hasPassword && (
        <div className="border rounded-xl p-6 bg-card space-y-4">
          <div>
            <h2 className="text-sm font-semibold">Password</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Change your password. You&apos;ll stay signed in on this device.
            </p>
          </div>
          <ChangePasswordForm />
        </div>
      )}

      <EmailNotificationsToggle
        initialPreferences={normalizeEmailPreferences(
          dbUser?.emailNotifications,
        )}
      />

      <div className="border rounded-xl p-6 bg-card space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Product tour</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Replay the guided tour of your dashboard.
          </p>
        </div>
        <TourRestartButton workspaceSlug={workspaceSlug} />
      </div>
    </div>
  );
}
