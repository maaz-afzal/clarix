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
import CommentEditor, {
  type CommentEditorHandle,
} from "@/components/tasks/comment-editor";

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
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const ACCEPTED_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "pdf",
  "txt",
  "doc",
  "docx",
];

function getExtension(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function isAcceptedFile(file: File): boolean {
  if (file.type && ACCEPTED_FILE_TYPES.includes(file.type)) return true;
  return ACCEPTED_EXTENSIONS.includes(getExtension(file.name));
}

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
  const editorRef = useRef<CommentEditorHandle>(null);

  const {
    handleSubmit,
    formState: { errors },
    setValue,
    reset,
  } = useForm<CreateCommentInput>({
    resolver: zodResolver(createCommentSchema),
    defaultValues: { content: "" },
  });

  function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const accepted: File[] = [];
    const rejected: string[] = [];

    for (const file of incoming) {
      if (!isAcceptedFile(file)) {
        rejected.push(`${file.name} (unsupported type)`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        rejected.push(`${file.name} (over 5MB)`);
        continue;
      }
      accepted.push(file);
    }

    if (rejected.length > 0) {
      toast.error(
        rejected.length === 1
          ? `Can't attach ${rejected[0]}`
          : `${rejected.length} files can't be attached: ${rejected.join(", ")}`,
      );
    }

    if (accepted.length > 0) {
      setStagedFiles((prev) => {
        const combined = [...prev, ...accepted];
        if (combined.length > MAX_STAGED_FILES) {
          toast.error(`You can attach up to ${MAX_STAGED_FILES} files`);
          return combined.slice(0, MAX_STAGED_FILES);
        }
        return combined;
      });
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeStagedFile(index: number) {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmitClick() {
    const markdown = editorRef.current?.getMarkdown() ?? "";
    setValue("content", markdown, { shouldValidate: true });
  }

  function onSubmit(data: CreateCommentInput) {
    startTransition(async () => {
      const result = await addComment(workspaceSlug, taskId, data);
      if (!result.success || !result.commentId) {
        toast.error(result.error || "Could not add comment");
        return;
      }

      let attachmentsFailed = 0;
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
        attachmentsFailed = uploadResults.filter((r) => !r.success).length;
      }

      if (attachmentsFailed > 0) {
        toast.error(
          `Comment posted, but ${attachmentsFailed} attachment${
            attachmentsFailed === 1 ? "" : "s"
          } failed to upload`,
        );
      } else {
        toast.success("Comment added");
      }

      reset();
      editorRef.current?.clear();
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
      else toast.success("Comment deleted");
    });
  }

  return (
    <div className="space-y-5">
      <h3 className="text-sm font-semibold">
        Comments {comments.length > 0 && `(${comments.length})`}
      </h3>

      {/* Comments list */}
      <div className="space-y-5">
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
                <div className="min-w-0 flex-1 rounded-lg border bg-card/50 px-3 py-2.5">
                  <div className="mb-1 flex items-center gap-2">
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
                        className="ml-auto rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
      <form
        onSubmit={(e) => {
          handleSubmitClick();
          handleSubmit(onSubmit)(e);
        }}
        className="flex gap-3"
      >
        <UserAvatar name={currentUserName} image={currentUserImage} size={28} />

        <div className="min-w-0 flex-1 space-y-2">
          <CommentEditor
            ref={editorRef}
            disabled={isPending}
            placeholder="Write a comment… select text to format"
          />

          {errors.content && (
            <p className="text-xs text-destructive">{errors.content.message}</p>
          )}

          {stagedFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {stagedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="flex items-center gap-1.5 rounded-md border bg-muted px-2 py-1 text-xs"
                >
                  <File
                    className="h-3 w-3 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="max-w-36 truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => removeStagedFile(index)}
                    aria-label={`Remove ${file.name}`}
                    className="shrink-0 rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isPending || stagedFiles.length >= MAX_STAGED_FILES}
              aria-label="Attach files"
              title="Attach files (max 5MB each)"
              className="flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isPending ? (
                <span className="h-3 w-3 animate-spin rounded-full border border-primary-foreground border-t-transparent" />
              ) : (
                <Send className="h-3 w-3" aria-hidden="true" />
              )}
              Comment
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
