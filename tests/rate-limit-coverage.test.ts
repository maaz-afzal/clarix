import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { headers } from "next/headers";
import { addComment } from "@/actions/comment";
import { inviteMember } from "@/actions/members";
import { registerUser } from "@/actions/auth";
import { ERROR_MESSAGES } from "@/lib/errors";
import { POST as uploadPOST } from "@/app/api/upload/route";
import {
  actAs,
  addMember,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

vi.mock("next/headers", () => ({
  headers: vi.fn(),
}));

beforeEach(async () => {
  await resetDb();
});

function mockIpHeader(ip: string | null) {
  vi.mocked(headers).mockResolvedValue({
    get: (key: string) => (ip && key === "x-forwarded-for" ? ip : null),
  } as never);
}

describe("comment creation rate limit", () => {
  it("allows 20 comments then rate limits the 21st", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const project = await makeProject(workspace, alice, "Project A");
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);

    for (let i = 0; i < 20; i++) {
      const result = await addComment("ws-a", task._id.toString(), {
        content: `comment ${i}`,
      });
      expect(result.success).toBe(true);
    }

    const blocked = await addComment("ws-a", task._id.toString(), {
      content: "one too many",
    });

    expect(blocked.success).toBe(false);
    expect(blocked.error).toBe(ERROR_MESSAGES.RATE_LIMITED);
  });

  it("does not rate limit a different user", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const project = await makeProject(workspace, alice, "Project A");
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    for (let i = 0; i < 20; i++) {
      await addComment("ws-a", task._id.toString(), { content: `c${i}` });
    }
    const aliceBlocked = await addComment("ws-a", task._id.toString(), {
      content: "blocked",
    });
    expect(aliceBlocked.success).toBe(false);

    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");
    actAs(bob);
    const bobResult = await addComment("ws-a", task._id.toString(), {
      content: "bob comment",
    });
    expect(bobResult.success).toBe(true);
  });
});

describe("invitation rate limit", () => {
  it("allows 20 invitations per hour then rate limits the 21st", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);

    for (let i = 0; i < 20; i++) {
      const result = await inviteMember("ws-a", {
        email: `carol${i}@test.dev`,
        role: "member",
      });
      expect(result.success).toBe(true);
    }

    const blocked = await inviteMember("ws-a", {
      email: "carol20@test.dev",
      role: "member",
    });

    expect(blocked.success).toBe(false);
    expect(blocked.error).toBe(ERROR_MESSAGES.RATE_LIMITED);
  });
});

describe("registration rate limit", () => {
  it("allows 10 registrations per IP then rate limits the 11th", async () => {
    mockIpHeader("203.0.113.7");

    for (let i = 0; i < 10; i++) {
      const result = await registerUser({
        name: `User${i}`,
        email: `user${i}@test.dev`,
        password: "password123",
      });
      expect(result.success).toBe(true);
    }

    const blocked = await registerUser({
      name: "User10",
      email: "user10@test.dev",
      password: "password123",
    });

    expect(blocked.success).toBe(false);
    expect(blocked.error).toBe(ERROR_MESSAGES.RATE_LIMITED);
  });

  it("skips rate limiting when no IP header is present (local dev)", async () => {
    mockIpHeader(null);

    const first = await registerUser({
      name: "Local One",
      email: "local1@test.dev",
      password: "password123",
    });
    const second = await registerUser({
      name: "Local Two",
      email: "local2@test.dev",
      password: "password123",
    });

    expect(first.success).toBe(true);
    expect(second.success).toBe(true);
  });
});

describe("upload rate limit", () => {
  it("returns 429 with Retry-After after 20 uploads in 5 minutes", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    async function postUpload() {
      const formData = new FormData();
      return uploadPOST(
        new NextRequest("http://localhost/api/upload", {
          method: "POST",
          body: formData,
        }),
      );
    }

    for (let i = 0; i < 20; i++) {
      const response = await postUpload();
      expect(response.status).toBe(400);
    }

    const blocked = await postUpload();
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});
