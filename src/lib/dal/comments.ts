import connectDB from "@/lib/db";
import Comment from "@/models/Comment";
import Activity from "@/models/Activity";
import Attachment from "@/models/Attachment";
import mongoose from "mongoose";
import type { AttachmentItem } from "@/lib/dal/attachments";

export interface CommentItem {
  _id: string;
  taskId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: {
    _id: string;
    name: string;
    image?: string;
  };
  attachments: AttachmentItem[];
}

export interface ActivityItem {
  _id: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  user: {
    _id: string;
    name: string;
    image?: string;
  };
}

export async function getTaskComments(taskId: string): Promise<CommentItem[]> {
  try {
    await connectDB();

    const comments = await Comment.find({
      taskId: new mongoose.Types.ObjectId(taskId),
    })
      .populate<{
        userId: {
          _id: mongoose.Types.ObjectId;
          name: string;
          image?: string;
        };
      }>("userId", "name image")
      .sort({ createdAt: 1 })
      .lean();

    const commentIds = comments.map((c) => c._id);
    const attachments =
      commentIds.length > 0
        ? await Attachment.find({ commentId: { $in: commentIds } })
            .populate<{
              uploadedBy: { name: string; image?: string };
            }>("uploadedBy", "name image")
            .sort({ createdAt: 1 })
            .lean()
        : [];

    const attachmentsByComment = new Map<string, AttachmentItem[]>();
    for (const a of attachments) {
      if (!a.commentId) continue;
      const key = a.commentId.toString();
      const uploader = a.uploadedBy as { name: string; image?: string };
      const list = attachmentsByComment.get(key) ?? [];
      list.push({
        _id: a._id.toString(),
        url: a.url,
        fileName: a.fileName,
        fileSize: a.fileSize,
        format: a.format,
        createdAt: a.createdAt.toISOString(),
        uploadedBy: { name: uploader.name, image: uploader.image },
      });
      attachmentsByComment.set(key, list);
    }

    return comments.map((c) => {
      const author = c.userId as {
        _id: mongoose.Types.ObjectId;
        name: string;
        image?: string;
      };
      return {
        _id: c._id.toString(),
        taskId: c.taskId.toString(),
        content: c.content,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        author: {
          _id: author._id.toString(),
          name: author.name,
          image: author.image,
        },
        attachments: attachmentsByComment.get(c._id.toString()) ?? [],
      };
    });
  } catch (error) {
    console.error("Failed to fetch comments:", error);
    throw new Error("Failed to fetch comments");
  }
}

export async function getTaskActivity(taskId: string): Promise<ActivityItem[]> {
  try {
    await connectDB();

    const activities = await Activity.find({
      taskId: new mongoose.Types.ObjectId(taskId),
    })
      .populate<{
        userId: {
          _id: mongoose.Types.ObjectId;
          name: string;
          image?: string;
        };
      }>("userId", "name image")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return activities.map((a) => {
      const user = a.userId as {
        _id: mongoose.Types.ObjectId;
        name: string;
        image?: string;
      };
      return {
        _id: a._id.toString(),
        action: a.action,
        metadata: a.metadata as Record<string, unknown>,
        createdAt: a.createdAt.toISOString(),
        user: {
          _id: user._id.toString(),
          name: user.name,
          image: user.image,
        },
      };
    });
  } catch (error) {
    console.error("Failed to fetch activity:", error);
    return [];
  }
}
