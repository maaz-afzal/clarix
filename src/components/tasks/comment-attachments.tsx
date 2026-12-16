import { File } from "lucide-react";
import NextImage from "next/image";
import type { AttachmentItem } from "@/lib/dal/attachments";

interface CommentAttachmentsProps {
  attachments: AttachmentItem[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(format: string): boolean {
  return ["jpg", "jpeg", "png", "gif", "webp"].includes(format.toLowerCase());
}

export default function CommentAttachments({
  attachments,
}: CommentAttachmentsProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {attachments.map((attachment) => (
        <a
          key={attachment._id}
          href={attachment.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-lg border bg-card px-2 py-1.5 text-xs hover:bg-accent"
        >
          {isImage(attachment.format) ? (
            <div className="h-6 w-6 shrink-0 overflow-hidden rounded border">
              <NextImage
                src={attachment.url}
                alt={attachment.fileName}
                width={24}
                height={24}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-muted">
              <File
                className="h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          )}
          <span className="max-w-35 truncate font-medium">
            {attachment.fileName}
          </span>
          <span className="shrink-0 text-muted-foreground">
            {formatFileSize(attachment.fileSize)}
          </span>
        </a>
      ))}
    </div>
  );
}
