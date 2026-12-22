"use server";

import crypto from "crypto";
import { after } from "next/server";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import connectDB from "@/lib/db";
import User from "@/models/User";
import PasswordResetToken from "@/models/PasswordResetToken";
import { auth } from "@/lib/auth";
import {
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  type RegisterInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type ChangePasswordInput,
} from "@/lib/validations/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { ERROR_MESSAGES } from "@/lib/errors";
import { sendNotificationEmail } from "@/lib/email";
import { siteConfig } from "@/lib/site";

interface RegisterResult {
  success: boolean;
  error?: string;
}

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const RESET_REQUEST_LIMIT = 3;
const RESET_REQUEST_WINDOW_MS = 15 * 60 * 1000;

function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function registerUser(
  input: RegisterInput,
): Promise<RegisterResult> {
  const result = registerSchema.safeParse(input);

  if (!result.success) {
    return {
      success: false,
      error: result.error.issues[0].message,
    };
  }

  const { name, email, password } = result.data;

  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0].trim() || headerList.get("x-real-ip");

  if (ip) {
    const limit = checkRateLimit(`register:${ip}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return { success: false, error: ERROR_MESSAGES.RATE_LIMITED };
    }
  }

  try {
    await connectDB();

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return { success: false, error: "This email is already registered" };
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await User.create({
      name: name.trim(),
      email,
      password: hashedPassword,
    });

    return { success: true };
  } catch (error) {
    console.error("Register error:", error);
    return {
      success: false,
      error: "Could not create account. Please try again.",
    };
  }
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
): Promise<RegisterResult> {
  const result = forgotPasswordSchema.safeParse(input);

  if (!result.success) {
    return { success: false, error: result.error.issues[0].message };
  }

  const email = result.data.email;

  const limit = checkRateLimit(
    `password-reset:${email}`,
    RESET_REQUEST_LIMIT,
    RESET_REQUEST_WINDOW_MS,
  );

  if (!limit.allowed) {
    return { success: false, error: ERROR_MESSAGES.RATE_LIMITED };
  }

  try {
    await connectDB();

    const user = await User.findOne({ email }).select("+password");

    if (!user || !user.password) {
      return { success: true };
    }

    await PasswordResetToken.deleteMany({ userId: user._id });

    const rawToken = crypto.randomBytes(32).toString("hex");

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash: hashResetToken(rawToken),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });

    const resetUrl = `${siteConfig.url}/reset-password?token=${rawToken}`;

    try {
      after(() =>
        sendNotificationEmail({
          to: email,
          heading: "Reset your password",
          message:
            "We received a request to reset your Clarix password. This link expires in 1 hour. If you didn't request this, you can safely ignore this email.",
          link: resetUrl,
          ctaLabel: "Reset password",
        }),
      );
    } catch (error) {
      console.error("Could not schedule password reset email:", error);
    }

    return { success: true };
  } catch (error) {
    console.error("Password reset request error:", error);
    return {
      success: false,
      error: "Could not process your request. Please try again.",
    };
  }
}

export async function resetPassword(
  input: ResetPasswordInput,
): Promise<RegisterResult> {
  const result = resetPasswordSchema.safeParse(input);

  if (!result.success) {
    return { success: false, error: result.error.issues[0].message };
  }

  const { token, password } = result.data;

  try {
    await connectDB();

    const resetToken = await PasswordResetToken.findOne({
      tokenHash: hashResetToken(token),
    });

    if (
      !resetToken ||
      resetToken.usedAt ||
      resetToken.expiresAt.getTime() < Date.now()
    ) {
      return {
        success: false,
        error: "This reset link is invalid or has expired",
      };
    }

    const user = await User.findById(resetToken.userId).select("+password");

    if (!user) {
      return {
        success: false,
        error: "This reset link is invalid or has expired",
      };
    }

    user.password = await bcrypt.hash(password, 12);
    await user.save();

    resetToken.usedAt = new Date();
    await resetToken.save();

    return { success: true };
  } catch (error) {
    console.error("Password reset error:", error);
    return {
      success: false,
      error: "Could not reset your password. Please try again.",
    };
  }
}

interface ChangePasswordResult {
  success: boolean;
  error?: string;
}

export async function changePassword(
  input: ChangePasswordInput,
): Promise<ChangePasswordResult> {
  const result = changePasswordSchema.safeParse(input);

  if (!result.success) {
    return { success: false, error: result.error.issues[0].message };
  }

  const { currentPassword, newPassword } = result.data;

  try {
    const session = await auth();

    if (!session?.user?.id) {
      return { success: false, error: "Please log in to continue" };
    }

    await connectDB();

    const user = await User.findById(session.user.id).select("+password");

    if (!user || !user.password) {
      return {
        success: false,
        error: "Password sign-in is not set up for this account",
      };
    }

    const currentIsValid = await bcrypt.compare(currentPassword, user.password);

    if (!currentIsValid) {
      return { success: false, error: "Current password is incorrect" };
    }

    if (currentPassword === newPassword) {
      return {
        success: false,
        error: "New password must be different from the current password",
      };
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return { success: true };
  } catch (error) {
    console.error("Password change error:", error);
    return {
      success: false,
      error: "Could not change password. Please try again.",
    };
  }
}
