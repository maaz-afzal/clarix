import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { uploadAvatar, deleteFile } from "@/lib/cloudinary";
import { POST as uploadAvatarPOST } from "@/app/api/upload/avatar/route";
import { removeAvatar } from "@/actions/user";
import User from "@/models/User";
import { actAs, makeUser, resetDb } from "./helpers";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);

function pngFile(name = "avatar.png"): File {
  return new File([PNG_BYTES], name, { type: "image/png" });
}

function avatarRequest(file: File | null): NextRequest {
  const formData = new FormData();
  if (file) formData.append("file", file);
  return new NextRequest("http://localhost/api/upload/avatar", {
    method: "POST",
    body: formData,
  });
}

const UPLOAD_RESULT = {
  url: "https://res.cloudinary.com/test/image/upload/clarix/avatars/avatar",
  publicId: "clarix/avatars/avatar",
  fileName: "avatar",
  fileSize: 100,
  format: "jpg",
  resourceType: "image",
};

beforeEach(async () => {
  await resetDb();
  vi.mocked(uploadAvatar).mockReset();
});

describe("POST /api/upload/avatar", () => {
  it("rejects unauthenticated requests", async () => {
    actAs(null);

    const response = await uploadAvatarPOST(avatarRequest(pngFile()));

    expect(response.status).toBe(401);
  });

  it("rejects requests without a file", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    const response = await uploadAvatarPOST(avatarRequest(null));

    expect(response.status).toBe(400);
  });

  it("rejects non-image files", async () => {
    const alice = await makeUser("Alice2");
    actAs(alice);

    const textFile = new File([new Uint8Array([0x48, 0x69])], "note.txt", {
      type: "text/plain",
    });
    const response = await uploadAvatarPOST(avatarRequest(textFile));

    expect(response.status).toBe(400);
  });

  it("rejects files over 2MB", async () => {
    const alice = await makeUser("Alice3");
    actAs(alice);

    const bigFile = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big.png", {
      type: "image/png",
    });
    const response = await uploadAvatarPOST(avatarRequest(bigFile));

    expect(response.status).toBe(400);
  });

  it("rejects image files with wrong magic bytes", async () => {
    const alice = await makeUser("Alice4");
    actAs(alice);

    const fakePng = new File([new Uint8Array([0x48, 0x69, 0x21])], "fake.png", {
      type: "image/png",
    });
    const response = await uploadAvatarPOST(avatarRequest(fakePng));

    expect(response.status).toBe(400);
  });

  it("uploads a valid image and updates User.image", async () => {
    const alice = await makeUser("Alice5");
    actAs(alice);

    vi.mocked(uploadAvatar).mockResolvedValue(UPLOAD_RESULT);

    const response = await uploadAvatarPOST(avatarRequest(pngFile()));

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.url).toBe(UPLOAD_RESULT.url);

    expect(uploadAvatar).toHaveBeenCalledTimes(1);

    const updated = await User.findById(alice._id).lean();
    expect(updated?.image).toBe(UPLOAD_RESULT.url);
  });

  it("rate limits after 10 uploads per hour", async () => {
    const alice = await makeUser("Ratey");
    actAs(alice);

    vi.mocked(uploadAvatar).mockResolvedValue(UPLOAD_RESULT);

    for (let i = 0; i < 10; i++) {
      const response = await uploadAvatarPOST(avatarRequest(pngFile()));
      expect(response.status).toBe(200);
    }

    const blocked = await uploadAvatarPOST(avatarRequest(pngFile()));

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("removeAvatar", () => {
  it("clears the image and destroys the Cloudinary asset", async () => {
    const alice = await makeUser("Alice6");
    await User.updateOne(
      { _id: alice._id },
      { $set: { image: "https://res.cloudinary.com/test/old.png" } },
    );

    actAs(alice);
    const result = await removeAvatar();

    expect(result.success).toBe(true);

    const updated = await User.findById(alice._id).lean();
    expect(updated?.image).toBeFalsy();

    expect(deleteFile).toHaveBeenCalledWith(
      `clarix/avatars/${alice._id.toString()}`,
      "image",
    );
  });

  it("succeeds for users without an image", async () => {
    const alice = await makeUser("Alice7");
    actAs(alice);

    const result = await removeAvatar();

    expect(result.success).toBe(true);
  });

  it("rejects unauthenticated callers", async () => {
    actAs(null);

    const result = await removeAvatar();

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/log in/i);
  });
});
