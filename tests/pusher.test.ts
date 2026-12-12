import { beforeEach, describe, expect, it } from "vitest";
import {
  isAuthorizedForChannel,
  projectChannel,
  userChannel,
  workspaceChannel,
} from "@/lib/pusher";
import {
  addMember,
  makeProject,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

let s: Awaited<ReturnType<typeof seed>>;

async function seed() {
  const alice = await makeUser("Alice");
  const bob = await makeUser("Bob");
  const wsA = await makeWorkspace("ws-a", alice);
  const wsB = await makeWorkspace("ws-b", bob);
  const projectA = await makeProject(wsA, alice, "Project A");
  const projectB = await makeProject(wsB, bob, "Secret Project B");
  await addMember(wsB, alice, "member");
  return { alice, bob, wsA, wsB, projectA, projectB };
}

beforeEach(async () => {
  await resetDb();
  s = await seed();
});

describe("isAuthorizedForChannel - user channels", () => {
  it("authorizes a user for their own channel", async () => {
    const authorized = await isAuthorizedForChannel(
      userChannel(s.alice._id.toString()),
      s.alice._id.toString(),
    );
    expect(authorized).toBe(true);
  });

  it("rejects a user for someone else's channel", async () => {
    const authorized = await isAuthorizedForChannel(
      userChannel(s.bob._id.toString()),
      s.alice._id.toString(),
    );
    expect(authorized).toBe(false);
  });
});

describe("isAuthorizedForChannel - project channels", () => {
  it("authorizes a workspace member for their project's channel", async () => {
    const authorized = await isAuthorizedForChannel(
      projectChannel(s.projectA._id.toString()),
      s.alice._id.toString(),
    );
    expect(authorized).toBe(true);
  });

  it("rejects a user who is not a member of that project's workspace", async () => {
    const authorized = await isAuthorizedForChannel(
      projectChannel(s.projectA._id.toString()),
      s.bob._id.toString(),
    );
    expect(authorized).toBe(false);
  });

  it("authorizes across workspaces correctly when the user belongs to both", async () => {
    const authorized = await isAuthorizedForChannel(
      projectChannel(s.projectB._id.toString()),
      s.alice._id.toString(),
    );
    expect(authorized).toBe(true);
  });

  it("rejects an invalid or non-existent project id", async () => {
    const authorized = await isAuthorizedForChannel(
      projectChannel("not-a-real-id"),
      s.alice._id.toString(),
    );
    expect(authorized).toBe(false);
  });
});

describe("isAuthorizedForChannel - workspace channels", () => {
  it("authorizes a member of that workspace", async () => {
    const authorized = await isAuthorizedForChannel(
      workspaceChannel(s.wsA._id.toString()),
      s.alice._id.toString(),
    );
    expect(authorized).toBe(true);
  });

  it("rejects a user who is not a member of that workspace", async () => {
    const authorized = await isAuthorizedForChannel(
      workspaceChannel(s.wsA._id.toString()),
      s.bob._id.toString(),
    );
    expect(authorized).toBe(false);
  });

  it("rejects an invalid workspace id", async () => {
    const authorized = await isAuthorizedForChannel(
      workspaceChannel("not-a-real-id"),
      s.alice._id.toString(),
    );
    expect(authorized).toBe(false);
  });
});

describe("isAuthorizedForChannel - unknown channels", () => {
  it("rejects channels that match neither known prefix", async () => {
    const authorized = await isAuthorizedForChannel(
      "private-something-else-123",
      s.alice._id.toString(),
    );
    expect(authorized).toBe(false);
  });
});
