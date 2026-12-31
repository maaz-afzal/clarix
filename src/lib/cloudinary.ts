import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});

export default cloudinary;

export interface UploadResult {
  url: string;
  publicId: string;
  fileName: string;
  fileSize: number;
  format: string;
  resourceType: string;
}

export async function uploadFile(
  buffer: Buffer,
  fileName: string,
  folder: string = "clarix",
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "auto",
        public_id: `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9.-]/g, "_")}`,
        use_filename: false,
      },
      (error, result) => {
        if (error) reject(error);
        else if (result) {
          let format = result.format;
          if (!format) {
            const ext = fileName.split(".").pop()?.toLowerCase();
            if (ext) format = ext;
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            fileName,
            fileSize: result.bytes,
            format: format || "unknown",
            resourceType: result.resource_type,
          });
        }
      },
    );

    uploadStream.end(buffer);
  });
}

export async function deleteFile(
  publicId: string,
  resourceType: string = "image",
): Promise<void> {
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

export const AVATAR_FOLDER = "clarix/avatars";
export const AVATAR_SIZE = 256;

export function avatarPublicId(userId: string): string {
  return `${AVATAR_FOLDER}/${userId}`;
}

export async function uploadAvatar(
  buffer: Buffer,
  userId: string,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: AVATAR_FOLDER,
        resource_type: "image",
        public_id: userId,
        overwrite: true,
        transformation: [
          {
            width: AVATAR_SIZE,
            height: AVATAR_SIZE,
            crop: "fill",
            gravity: "face",
          },
        ],
      },
      (error, result) => {
        if (error) reject(error);
        else if (result) {
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            fileName: "avatar",
            fileSize: result.bytes,
            format: result.format || "jpg",
            resourceType: result.resource_type,
          });
        }
      },
    );

    uploadStream.end(buffer);
  });
}

export const WORKSPACE_LOGO_FOLDER = "clarix/workspace-logos";
export const WORKSPACE_LOGO_SIZE = 256;

export function workspaceLogoPublicId(workspaceId: string): string {
  return `${WORKSPACE_LOGO_FOLDER}/${workspaceId}`;
}

export async function uploadWorkspaceLogo(
  buffer: Buffer,
  workspaceId: string,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: WORKSPACE_LOGO_FOLDER,
        resource_type: "image",
        public_id: workspaceId,
        overwrite: true,
        transformation: [
          {
            width: WORKSPACE_LOGO_SIZE,
            height: WORKSPACE_LOGO_SIZE,
            crop: "fill",
            gravity: "center",
          },
        ],
      },
      (error, result) => {
        if (error) reject(error);
        else if (result) {
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            fileName: "workspace-logo",
            fileSize: result.bytes,
            format: result.format || "jpg",
            resourceType: result.resource_type,
          });
        }
      },
    );

    uploadStream.end(buffer);
  });
}
