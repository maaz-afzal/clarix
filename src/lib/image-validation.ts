export const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
];

export const ALLOWED_IMAGE_EXTENSIONS: Record<string, string> = {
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

export function resolveImageMimeType(
  reportedType: string,
  fileName: string,
): string | null {
  if (reportedType && ALLOWED_IMAGE_TYPES.includes(reportedType)) {
    return reportedType;
  }

  const ext = getExtension(fileName);
  return ALLOWED_IMAGE_EXTENSIONS[ext] ?? null;
}

export function verifyImageSignature(
  buffer: Buffer,
  mimeType: string,
): boolean {
  const signatures = MAGIC_BYTES[mimeType];
  if (!signatures) return true;

  return signatures.some((sig) =>
    sig.every((byte, index) => buffer[index] === byte),
  );
}
