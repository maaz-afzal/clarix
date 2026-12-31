import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { uploadWorkspaceLogo } from "@/lib/cloudinary";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MAX_IMAGE_SIZE,
  resolveImageMimeType,
  verifyImageSignature,
} from "@/lib/image-validation";
import { hasPermission, type MemberRole } from "@/lib/permissions";
import connectDB from "@/lib/db";
import Workspace from "@/models/Workspace";
import WorkspaceMember from "@/models/WorkspaceMember";
import mongoose from "mongoose";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(
      `workspace-logo:${session.user.id}`,
      10,
      60 * 60 * 1000,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many logo uploads. Please try again later." },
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
    const workspaceSlug = formData.get("workspaceSlug");

    if (typeof workspaceSlug !== "string" || !workspaceSlug.trim()) {
      return NextResponse.json(
        { error: "Workspace slug is required" },
        { status: 400 },
      );
    }

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!mongoose.Types.ObjectId.isValid(session.user.id)) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    }

    await connectDB();

    const workspace = await Workspace.findOne({ slug: workspaceSlug })
      .select("_id")
      .lean();
    if (!workspace) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 },
      );
    }

    const member = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: new mongoose.Types.ObjectId(session.user.id),
    }).lean();

    if (!member) {
      return NextResponse.json({ error: "No access" }, { status: 403 });
    }

    if (
      !hasPermission(member.role as MemberRole, "workspace_update")
    ) {
      return NextResponse.json(
        { error: "Only workspace owners and admins can update the logo" },
        { status: 403 },
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "Logo image cannot exceed 2MB" },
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

    const result = await uploadWorkspaceLogo(
      buffer,
      workspace._id.toString(),
    );

    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { logo: result.url } },
    );

    revalidatePath(`/${workspaceSlug}`, "layout");
    revalidatePath(`/${workspaceSlug}/settings`);

    return NextResponse.json({ success: true, url: result.url });
  } catch (error) {
    console.error("Workspace logo upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload workspace logo" },
      { status: 500 },
    );
  }
}
