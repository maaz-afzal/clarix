"use client";

import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { updateProfile, removeAvatar } from "@/actions/user";
import {
  updateProfileSchema,
  type UpdateProfileInput,
} from "@/lib/validations/user";
import UserAvatar from "@/components/shared/user-avatar";

const ALLOWED_AVATAR_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
];
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

interface ProfileFormProps {
  user: {
    name: string;
    email: string;
    image?: string;
  };
}

export default function ProfileForm({ user }: ProfileFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isRemoving, startRemove] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageOverride, setImageOverride] = useState<string | null | undefined>(
    undefined,
  );

  const displayedImage =
    imageOverride === undefined ? user.image : imageOverride;
  const hasImage = Boolean(displayedImage);

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: user.name },
  });

  function onSubmit(data: UpdateProfileInput) {
    startTransition(async () => {
      const result = await updateProfile(data);

      if (!result.success) {
        toast.error(result.error || "Failed to update profile");
        return;
      }

      toast.success("Profile updated successfully!");
      router.refresh();
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, GIF, or WebP images are allowed");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      toast.error("Avatar image cannot exceed 2MB");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        toast.error(data?.error ?? "Failed to upload avatar");
        return;
      }

      setImageOverride(data.url);
      toast.success("Avatar updated");
      router.refresh();
    } catch {
      toast.error("Connection lost. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  function handleRemoveAvatar() {
    startRemove(async () => {
      const result = await removeAvatar();

      if (!result.success) {
        toast.error(result.error || "Failed to remove avatar");
        return;
      }

      setImageOverride(null);
      toast.success("Avatar removed");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Avatar */}
      <div className="flex items-center gap-4">
        <UserAvatar
          name={user.name}
          image={displayedImage}
          size={64}
          decorative
        />
        <div className="space-y-2">
          <div>
            <p className="font-medium">{user.name}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={handleFileSelect}
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || isRemoving}
              className="px-3 py-1.5 border rounded-md text-xs font-medium hover:bg-accent transition-colors disabled:opacity-50 flex items-center gap-1.5"
            >
              {isUploading ? (
                <>
                  <span className="h-3 w-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Uploading...
                </>
              ) : hasImage ? (
                "Change photo"
              ) : (
                "Upload photo"
              )}
            </button>

            {hasImage && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                disabled={isUploading || isRemoving}
                className="px-3 py-1.5 border rounded-md text-xs font-medium text-destructive hover:bg-accent transition-colors disabled:opacity-50"
              >
                {isRemoving ? "Removing..." : "Remove"}
              </button>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Name */}
        <div className="space-y-1.5">
          <label htmlFor="name" className="text-sm font-medium">
            Display Name
          </label>
          <input
            id="name"
            {...register("name")}
            disabled={isPending}
            className="w-full px-3 py-2 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={user.email}
            disabled
            className="w-full px-3 py-2 border rounded-lg text-sm bg-muted text-muted-foreground cursor-not-allowed"
          />
          <p className="text-xs text-muted-foreground">
            Changing email is not supported yet
          </p>
        </div>

        <button
          type="submit"
          disabled={isPending || !isDirty}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isPending ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}
