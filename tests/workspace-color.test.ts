import { beforeEach, describe, expect, it } from "vitest";
import { createWorkspace, updateWorkspace } from "@/actions/workspace";
import Workspace from "@/models/Workspace";
import { DEFAULT_WORKSPACE_COLOR } from "@/lib/validations/workspace";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

describe("workspace color", () => {
  it("gives new workspaces the default color", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    const result = await createWorkspace({ name: "New Workspace" });

    expect(result.success).toBe(true);

    const workspace = await Workspace.findOne({ slug: result.slug }).lean();
    expect(workspace!.color).toBe(DEFAULT_WORKSPACE_COLOR);
  });

  it("saves a valid palette color", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await updateWorkspace("ws-a", { color: "#22c55e" });

    expect(result.success).toBe(true);

    const workspace = await Workspace.findOne({ slug: "ws-a" }).lean();
    expect(workspace!.color).toBe("#22c55e");
  });

  it("rejects colors outside the palette", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await updateWorkspace("ws-a", {
      color: "#123456" as never,
    });

    expect(result.success).toBe(false);
  });

  it("rejects members (requires workspace_update)", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(bob);
    const result = await updateWorkspace("ws-a", { color: "#ef4444" });

    expect(result.success).toBe(false);

    const unchanged = await Workspace.findOne({ slug: "ws-a" }).lean();
    expect(unchanged!.color).toBe(DEFAULT_WORKSPACE_COLOR);
  });

  it("updates color alongside name and description", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await updateWorkspace("ws-a", {
      name: "Renamed Workspace",
      description: "New description",
      color: "#8b5cf6",
    });

    expect(result.success).toBe(true);

    const workspace = await Workspace.findOne({ slug: "ws-a" }).lean();
    expect(workspace!.name).toBe("Renamed Workspace");
    expect(workspace!.description).toBe("New description");
    expect(workspace!.color).toBe("#8b5cf6");
  });
});
