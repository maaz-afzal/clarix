import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { uploadAvatar } from "@/lib/cloudinary";
import { checkRateLimit } from "@/lib/rate-limit";
import connectDB from "@/lib/db";
import User from "@/models/User";

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
];

const ALLOWED_IMAGE_EXTENSIONS: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

const MAGIC_BYTES: Record<string, number[][]> = {
  "image/jpeg": [[0xff, 0xd8, 0xff]],
  "image/png": [[0x89, 0x50, 0x4e, 0x47]],
  "image/gif": [[0x47, 0x49, 0x46, 0x38]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]],
};

function getExtension(fileName: string): string {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

function resolveImageMimeType(
  reportedType: string,
  fileName: string,
): string | null {
  if (reportedType && ALLOWED_IMAGE_TYPES.includes(reportedType)) {
    return reportedType;
  }

  const ext = getExtension(fileName);
  return ALLOWED_IMAGE_EXTENSIONS[ext] ?? null;
}

function verifyImageSignature(buffer: Buffer, mimeType: string): boolean {
  const signatures = MAGIC_BYTES[mimeType];
  if (!signatures) return true;

  return signatures.some((sig) =>
    sig.every((byte, index) => buffer[index] === byte),
  );
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(
      `avatar:${session.user.id}`,
      10,
      60 * 60 * 1000,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many avatar uploads. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.ceil((limit.resetAt - Date.now()) / 1000),
            ),
          },
        },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_AVATAR_SIZE) {
      return NextResponse.json(
        { error: "Avatar image cannot exceed 2MB" },
        { status: 400 },
      );
    }

    const mimeType = resolveImageMimeType(file.type, file.name);
    if (!mimeType) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, GIF, or WebP images are allowed" },
        { status: 400 },
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (!verifyImageSignature(buffer, mimeType)) {
      return NextResponse.json(
        { error: "File is corrupted or of the wrong type" },
        { status: 400 },
      );
    }

    const result = await uploadAvatar(buffer, session.user.id);

    await connectDB();
    await User.findByIdAndUpdate(session.user.id, { image: result.url });

    return NextResponse.json({ success: true, url: result.url });
  } catch (error) {
    console.error("Avatar upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload avatar" },
      { status: 500 },
    );
  }
}
