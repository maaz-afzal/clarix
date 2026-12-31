import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  deleteFile,
  uploadWorkspaceLogo,
  workspaceLogoPublicId,
} from "@/lib/cloudinary";
import { POST as uploadWorkspaceLogoPOST } from "@/app/api/upload/workspace-logo/route";
import {
  deleteWorkspace,
  removeWorkspaceLogo,
} from "@/actions/workspace";
import Workspace from "@/models/Workspace";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);

function pngFile(name = "logo.png"): File {
  return new File([PNG_BYTES], name, { type: "image/png" });
}

function logoRequest(
  file: File | null,
  workspaceSlug: string | null = "ws-a",
): NextRequest {
  const formData = new FormData();
  if (file) formData.append("file", file);
  if (workspaceSlug !== null) formData.append("workspaceSlug", workspaceSlug);
  return new NextRequest("http://localhost/api/upload/workspace-logo", {
    method: "POST",
    body: formData,
  });
}

const UPLOAD_RESULT = {
  url: "https://res.cloudinary.com/test/image/upload/clarix/workspace-logos/ws",
  publicId: "clarix/workspace-logos/ws",
  fileName: "workspace-logo",
  fileSize: 100,
  format: "png",
  resourceType: "image",
};

beforeEach(async () => {
  await resetDb();
  vi.mocked(uploadWorkspaceLogo).mockReset();
  vi.mocked(deleteFile).mockClear();
});

describe("POST /api/upload/workspace-logo", () => {
  it("rejects unauthenticated requests", async () => {
    actAs(null);

    const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));

    expect(response.status).toBe(401);
  });

  it("requires a workspace slug", async () => {
    const alice = await makeUser("LogoSlug");
    await makeWorkspace("ws-a", alice);
    actAs(alice);

    const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile(), null));

    expect(response.status).toBe(400);
  });

  it("rejects requests without a file", async () => {
    const alice = await makeUser("LogoNoFile");
    await makeWorkspace("ws-a", alice);
    actAs(alice);

    const response = await uploadWorkspaceLogoPOST(logoRequest(null));

    expect(response.status).toBe(400);
  });

  it("rejects non-image files", async () => {
    const alice = await makeUser("LogoText");
    await makeWorkspace("ws-a", alice);
    actAs(alice);

    const textFile = new File([new Uint8Array([0x48, 0x69])], "note.txt", {
      type: "text/plain",
    });
    const response = await uploadWorkspaceLogoPOST(logoRequest(textFile));

    expect(response.status).toBe(400);
  });

  it("rejects files over 2MB", async () => {
    const alice = await makeUser("LogoBig");
    await makeWorkspace("ws-a", alice);
    actAs(alice);

    const bigFile = new File(
      [new Uint8Array(2 * 1024 * 1024 + 1)],
      "big.png",
      { type: "image/png" },
    );
    const response = await uploadWorkspaceLogoPOST(logoRequest(bigFile));

    expect(response.status).toBe(400);
  });

  it("rejects image files with wrong magic bytes", async () => {
    const alice = await makeUser("LogoFake");
    await makeWorkspace("ws-a", alice);
    actAs(alice);

    const fakePng = new File([new Uint8Array([0x48, 0x69, 0x21])], "fake.png", {
      type: "image/png",
    });
    const response = await uploadWorkspaceLogoPOST(logoRequest(fakePng));

    expect(response.status).toBe(400);
  });

  it("returns 404 for an unknown workspace", async () => {
    const alice = await makeUser("LogoMissing");
    actAs(alice);

    const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));

    expect(response.status).toBe(404);
  });

  it("forbids users outside the workspace", async () => {
    const alice = await makeUser("LogoOwner");
    await makeWorkspace("ws-a", alice);
    const bob = await makeUser("LogoOutsider");
    actAs(bob);

    const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));

    expect(response.status).toBe(403);
  });

  it("forbids regular members from uploading a logo", async () => {
    const alice = await makeUser("LogoOwner2");
    const member = await makeUser("LogoMember");
    const workspace = await makeWorkspace("ws-a", alice);
    await addMember(workspace, member, "member");
    actAs(member);

    const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));

    expect(response.status).toBe(403);
    expect(uploadWorkspaceLogo).not.toHaveBeenCalled();
  });

  it("uploads a valid logo for an owner and saves it", async () => {
    const alice = await makeUser("LogoUploader");
    const workspace = await makeWorkspace("ws-a", alice);
    actAs(alice);

    vi.mocked(uploadWorkspaceLogo).mockResolvedValue(UPLOAD_RESULT);

    const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.url).toBe(UPLOAD_RESULT.url);

    expect(uploadWorkspaceLogo).toHaveBeenCalledWith(
      expect.any(Buffer),
      workspace._id.toString(),
    );

    const updated = await Workspace.findById(workspace._id).lean();
    expect(updated?.logo).toBe(UPLOAD_RESULT.url);
  });

  it("allows admins to upload a logo", async () => {
    const alice = await makeUser("LogoOwner3");
    const admin = await makeUser("LogoAdmin");
    const workspace = await makeWorkspace("ws-a", alice);
    await addMember(workspace, admin, "admin");
    actAs(admin);

    vi.mocked(uploadWorkspaceLogo).mockResolvedValue(UPLOAD_RESULT);

    const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));

    expect(response.status).toBe(200);
  });

  it("rate limits after 10 uploads per hour", async () => {
    const alice = await makeUser("LogoRatey");
    await makeWorkspace("ws-a", alice);
    actAs(alice);

    vi.mocked(uploadWorkspaceLogo).mockResolvedValue(UPLOAD_RESULT);

    for (let i = 0; i < 10; i++) {
      const response = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));
      expect(response.status).toBe(200);
    }

    const blocked = await uploadWorkspaceLogoPOST(logoRequest(pngFile()));

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("removeWorkspaceLogo", () => {
  it("removes the logo and destroys the Cloudinary asset", async () => {
    const alice = await makeUser("LogoRemover");
    const workspace = await makeWorkspace("ws-a", alice);
    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { logo: "https://res.cloudinary.com/test/old-logo.png" } },
    );

    actAs(alice);
    const result = await removeWorkspaceLogo("ws-a");

    expect(result.success).toBe(true);

    const updated = await Workspace.findById(workspace._id).lean();
    expect(updated?.logo).toBeFalsy();

    expect(deleteFile).toHaveBeenCalledWith(
      workspaceLogoPublicId(workspace._id.toString()),
      "image",
    );
  });

  it("succeeds without calling Cloudinary when no logo is set", async () => {
    const alice = await makeUser("LogoNoRemove");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await removeWorkspaceLogo("ws-a");

    expect(result.success).toBe(true);
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it("rejects regular members", async () => {
    const alice = await makeUser("LogoOwner4");
    const member = await makeUser("LogoMember2");
    const workspace = await makeWorkspace("ws-a", alice);
    await addMember(workspace, member, "member");
    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { logo: "https://res.cloudinary.com/test/keep.png" } },
    );

    actAs(member);
    const result = await removeWorkspaceLogo("ws-a");

    expect(result.success).toBe(false);
    expect(deleteFile).not.toHaveBeenCalled();

    const unchanged = await Workspace.findById(workspace._id).lean();
    expect(unchanged?.logo).toBe("https://res.cloudinary.com/test/keep.png");
  });

  it("rejects unauthenticated callers", async () => {
    actAs(null);

    const result = await removeWorkspaceLogo("ws-a");

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/log in/i);
  });
});

describe("deleteWorkspace logo cleanup", () => {
  it("destroys the workspace logo asset when deleting a workspace", async () => {
    const alice = await makeUser("LogoDelete");
    const workspace = await makeWorkspace("ws-a", alice);
    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { logo: "https://res.cloudinary.com/test/logo.png" } },
    );

    actAs(alice);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(true);
    expect(deleteFile).toHaveBeenCalledWith(
      workspaceLogoPublicId(workspace._id.toString()),
      "image",
    );
  });

  it("does not call Cloudinary for a workspace without a logo", async () => {
    const alice = await makeUser("LogoNoDelete");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(true);
    expect(deleteFile).not.toHaveBeenCalled();
  });
});
