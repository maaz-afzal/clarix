"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import connectDB from "@/lib/db";
import User from "@/models/User";
import {
  updateProfileSchema,
  type UpdateProfileInput,
  updateEmailNotificationsSchema,
  type UpdateEmailNotificationsInput,
} from "@/lib/validations/user";
import { safeAction } from "@/lib/errors";
import { avatarPublicId, deleteFile } from "@/lib/cloudinary";

interface UserActionResult {
  success: boolean;
  error?: string;
}

export async function updateProfile(
  input: UpdateProfileInput,
): Promise<UserActionResult> {
  return safeAction(async () => {
    const session = await auth();
    if (!session?.user?.id) throw new Error("UNAUTHENTICATED");

    const result = updateProfileSchema.safeParse(input);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    try {
      await connectDB();

      await User.findByIdAndUpdate(session.user.id, {
        name: result.data.name,
      });

      revalidatePath("/");

      return { success: true };
    } catch (error) {
      console.error("Profile update error:", error);
      return { success: false, error: "Failed to update profile" };
    }
  });
}

export async function removeAvatar(): Promise<UserActionResult> {
  return safeAction(async () => {
    const session = await auth();
    if (!session?.user?.id) throw new Error("UNAUTHENTICATED");

    try {
      await connectDB();

      await deleteFile(avatarPublicId(session.user.id), "image");

      await User.findByIdAndUpdate(session.user.id, { image: null });

      revalidatePath("/");

      return { success: true };
    } catch (error) {
      console.error("Avatar removal error:", error);
      return { success: false, error: "Failed to remove avatar" };
    }
  });
}

export async function updateEmailNotificationPreference(
  input: UpdateEmailNotificationsInput,
): Promise<UserActionResult> {
  return safeAction(async () => {
    const session = await auth();
    if (!session?.user?.id) throw new Error("UNAUTHENTICATED");

    const result = updateEmailNotificationsSchema.safeParse(input);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    try {
      await connectDB();
      await User.findByIdAndUpdate(session.user.id, {
        $set: {
          [`emailNotifications.${result.data.type}`]: result.data.enabled,
        },
      });

      revalidatePath("/");

      return { success: true };
    } catch (error) {
      console.error("Email notification preference update error:", error);
      return { success: false, error: "Failed to update preference" };
    }
  });
}
