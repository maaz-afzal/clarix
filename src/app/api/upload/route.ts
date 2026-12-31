import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { uploadFile } from "@/lib/cloudinary";
import { checkRateLimit } from "@/lib/rate-limit";
import connectDB from "@/lib/db";
import Attachment from "@/models/Attachment";
import Comment from "@/models/Comment";
import Task from "@/models/Task";
import WorkspaceMember from "@/models/WorkspaceMember";
import Workspace from "@/models/Workspace";
import mongoose from "mongoose";

const MAX_FILE_SIZE = 4 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const ALLOWED_EXTENSIONS: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
  txt: "text/plain",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const MAGIC_BYTES: Record<string, number[][]> = {
  "image/jpeg": [[0xff, 0xd8, 0xff]],
  "image/png": [[0x89, 0x50, 0x4e, 0x47]],
  "image/gif": [[0x47, 0x49, 0x46, 0x38]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]],
  "application/pdf": [[0x25, 0x50, 0x44, 0x46]],
};

function getExtension(fileName: string): string {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

function resolveMimeType(
  reportedType: string,
  fileName: string,
): string | null {
  if (reportedType && ALLOWED_TYPES.includes(reportedType)) return reportedType;

  const ext = getExtension(fileName);
  const extType = ALLOWED_EXTENSIONS[ext];
  if (extType) return extType;

  return null;
}

function verifyFileSignature(buffer: Buffer, mimeType: string): boolean {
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
      `upload:${session.user.id}`,
      20,
      5 * 60 * 1000,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please try again later." },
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
    const taskId = formData.get("taskId") as string | null;
    const workspaceSlug = formData.get("workspaceSlug") as string | null;
    const commentId = formData.get("commentId") as string | null;

    if (!file || !taskId || !workspaceSlug) {
      return NextResponse.json(
        { error: "File, taskId, and workspaceSlug are required" },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File size cannot exceed 4MB" },
        { status: 400 },
      );
    }

    const effectiveType = resolveMimeType(file.type, file.name);
    if (!effectiveType) {
      return NextResponse.json(
        { error: "This file type is not allowed" },
        { status: 400 },
      );
    }

    await connectDB();

    const workspace = await Workspace.findOne({ slug: workspaceSlug }).lean();
    if (!workspace) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 },
      );
    }

    if (!mongoose.Types.ObjectId.isValid(session.user.id)) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    }

    const member = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: new mongoose.Types.ObjectId(session.user.id),
    }).lean();

    if (!member) {
      return NextResponse.json({ error: "No access" }, { status: 403 });
    }

    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      return NextResponse.json({ error: "Invalid task" }, { status: 400 });
    }

    const task = await Task.findOne({
      _id: taskId,
      workspaceId: workspace._id,
      deletedAt: null,
    }).lean();
    if (!task || task.workspaceId.toString() !== workspace._id.toString()) {
      return NextResponse.json(
        { error: "Task not found or you don't have access" },
        { status: 404 },
      );
    }

    if (commentId) {
      if (!mongoose.Types.ObjectId.isValid(commentId)) {
        return NextResponse.json({ error: "Invalid comment" }, { status: 400 });
      }
      const comment = await Comment.findById(commentId).lean();
      if (!comment || comment.taskId.toString() !== task._id.toString()) {
        return NextResponse.json(
          { error: "Comment not found or you don't have access" },
          { status: 404 },
        );
      }
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (
      MAGIC_BYTES[effectiveType] &&
      !verifyFileSignature(buffer, effectiveType)
    ) {
      return NextResponse.json(
        { error: "File is corrupted or of the wrong type" },
        { status: 400 },
      );
    }

    const uploadResult = await uploadFile(
      buffer,
      file.name,
      `clarix/${workspace.slug}/tasks`,
    );

    const attachment = await Attachment.create({
      taskId: new mongoose.Types.ObjectId(taskId),
      commentId: commentId ? new mongoose.Types.ObjectId(commentId) : undefined,
      workspaceId: workspace._id,
      uploadedBy: new mongoose.Types.ObjectId(session.user.id),
      url: uploadResult.url,
      publicId: uploadResult.publicId,
      fileName: file.name,
      fileSize: file.size,
      format: uploadResult.format,
      resourceType: uploadResult.resourceType,
    });

    return NextResponse.json({
      success: true,
      attachment: {
        _id: attachment._id.toString(),
        url: attachment.url,
        fileName: attachment.fileName,
        fileSize: attachment.fileSize,
        format: attachment.format,
        createdAt: attachment.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Failed to upload" }, { status: 500 });
  }
}
