"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send, Trash2, MessageSquare, Paperclip, X, File } from "lucide-react";
import toast from "react-hot-toast";
import { formatRelativeTime } from "@/lib/utils";
import { addComment, deleteComment } from "@/actions/comment";
import {
  createCommentSchema,
  type CreateCommentInput,
} from "@/lib/validations/task";
import type { CommentItem } from "@/lib/dal/comments";
import EmptyState from "@/components/shared/empty-state";
import UserAvatar from "@/components/shared/user-avatar";
import CommentMarkdown from "@/components/tasks/comment-markdown";
import CommentAttachments from "@/components/tasks/comment-attachments";

interface CommentSectionProps {
  comments: CommentItem[];
  workspaceSlug: string;
  taskId: string;
  currentUserId: string;
  currentUserName: string;
  currentUserImage?: string;
  currentUserRole: string;
}

const MAX_STAGED_FILES = 5;

async function uploadCommentAttachment(
  file: File,
  workspaceSlug: string,
  taskId: string,
  commentId: string,
): Promise<{ success: boolean; error?: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("workspaceSlug", workspaceSlug);
  formData.append("taskId", taskId);
  formData.append("commentId", commentId);

  try {
    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const json = await response.json();
    if (!response.ok) {
      return { success: false, error: json.error ?? "Upload failed" };
    }
    return { success: true };
  } catch {
    return { success: false, error: "Upload failed" };
  }
}

export default function CommentSection({
  comments,
  workspaceSlug,
  taskId,
  currentUserId,
  currentUserName,
  currentUserImage,
  currentUserRole,
}: CommentSectionProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateCommentInput>({
    resolver: zodResolver(createCommentSchema),
  });

  function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    setStagedFiles((prev) => {
      const combined = [...prev, ...Array.from(fileList)];
      if (combined.length > MAX_STAGED_FILES) {
        toast.error(`You can attach up to ${MAX_STAGED_FILES} files`);
        return combined.slice(0, MAX_STAGED_FILES);
      }
      return combined;
    });

    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeStagedFile(index: number) {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function onSubmit(data: CreateCommentInput) {
    startTransition(async () => {
      const result = await addComment(workspaceSlug, taskId, data);
      if (!result.success || !result.commentId) {
        toast.error(result.error || "Could not add comment");
        return;
      }

      if (stagedFiles.length > 0) {
        const uploadResults = await Promise.all(
          stagedFiles.map((file) =>
            uploadCommentAttachment(
              file,
              workspaceSlug,
              taskId,
              result.commentId!,
            ),
          ),
        );
        const failedCount = uploadResults.filter((r) => !r.success).length;
        if (failedCount > 0) {
          toast.error(
            `Comment posted, but ${failedCount} attachment${failedCount === 1 ? "" : "s"} failed to upload`,
          );
        }
      }

      reset();
      setStagedFiles([]);
      router.refresh();
    });
  }

  function handleDelete(commentId: string) {
    if (!confirm("Are you sure you want to delete this comment?")) return;
    startTransition(async () => {
      const result = await deleteComment(workspaceSlug, commentId);
      if (!result.success)
        toast.error(result.error || "Could not delete comment");
      else toast.success("Comment deleted successfully");
    });
  }

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">
        Comments {comments.length > 0 && `(${comments.length})`}
      </h3>

      {/* Comments list */}
      <div className="space-y-4">
        {comments.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No comments yet"
            description="Be the first to add a comment."
          />
        ) : (
          comments.map((comment) => {
            const isAuthor = comment.author._id === currentUserId;
            const isAdmin = ["owner", "admin"].includes(currentUserRole);
            const canDelete = isAuthor || isAdmin;

            return (
              <div key={comment._id} className="flex gap-3">
                {/* Avatar */}
                <UserAvatar
                  name={comment.author.name}
                  image={comment.author.image}
                  size={28}
                  decorative
                />

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium">
                      {comment.author.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatRelativeTime(comment.createdAt)}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(comment._id)}
                        disabled={isPending}
                        aria-label="Delete comment"
                        className="ml-auto text-xs text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <CommentMarkdown content={comment.content} />
                  <CommentAttachments attachments={comment.attachments} />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add comment form */}
      <form onSubmit={handleSubmit(onSubmit)} className="flex gap-3">
        <UserAvatar name={currentUserName} image={currentUserImage} size={28} />

        <div className="flex-1 space-y-1.5">
          <textarea
            {...register("content")}
            placeholder="Write a comment... (markdown supported)"
            rows={2}
            disabled={isPending}
            className="w-full px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 resize-none"
          />
          {errors.content && (
            <p className="text-xs text-destructive">{errors.content.message}</p>
          )}

          {stagedFiles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {stagedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="flex items-center gap-1.5 rounded-md border bg-muted px-2 py-1 text-xs"
                >
                  <File
                    className="h-3 w-3 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="max-w-30 truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => removeStagedFile(index)}
                    aria-label={`Remove ${file.name}`}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isPending || stagedFiles.length >= MAX_STAGED_FILES}
              aria-label="Attach files"
              className="flex items-center justify-center p-1.5 rounded-md border text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-md text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {isPending ? (
                <span className="h-3 w-3 border border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                <Send className="w-3 h-3" />
              )}
              Comment
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
