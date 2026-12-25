import { beforeEach, describe, expect, it } from "vitest";
import { deleteWorkspace } from "@/actions/workspace";
import Label from "@/models/Label";
import SavedFilter from "@/models/SavedFilter";
import ProjectTemplate from "@/models/ProjectTemplate";
import Workspace from "@/models/Workspace";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

describe("deleteWorkspace", () => {
  it("deletes a workspace when called by its owner", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(true);

    const deletedWorkspace = await Workspace.findById(workspace._id).lean();
    expect(deletedWorkspace).toBeNull();
  });

  it("removes labels belonging to the deleted workspace", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    await Label.create([
      {
        workspaceId: workspace._id,
        name: "Bug",
        color: "#ff0000",
        createdBy: alice._id,
      },
      {
        workspaceId: workspace._id,
        name: "Feature",
        color: "#00ff00",
        createdBy: alice._id,
      },
    ]);

    actAs(alice);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(true);

    const labels = await Label.find({ workspaceId: workspace._id }).lean();
    expect(labels).toHaveLength(0);
  });

  it("removes saved filters belonging to the deleted workspace", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    await SavedFilter.create({
      workspaceId: workspace._id,
      userId: alice._id,
      name: "My view",
      status: "todo",
    });

    actAs(alice);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(true);

    const filters = await SavedFilter.find({ workspaceId: workspace._id }).lean();
    expect(filters).toHaveLength(0);
  });

  it("removes project templates belonging to the deleted workspace", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    await ProjectTemplate.create({
      workspaceId: workspace._id,
      name: "Sprint template",
      color: "#6366f1",
      createdBy: alice._id,
      tasks: [],
    });

    actAs(alice);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(true);

    const templates = await ProjectTemplate.find({
      workspaceId: workspace._id,
    }).lean();
    expect(templates).toHaveLength(0);
  });

  it("does not remove documents belonging to another workspace", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);
    const workspaceB = await makeWorkspace("ws-b", alice);

    await Label.create({
      workspaceId: workspaceB._id,
      name: "Label B",
      color: "#ff0000",
      createdBy: alice._id,
    });
    await SavedFilter.create({
      workspaceId: workspaceB._id,
      userId: alice._id,
      name: "View B",
      status: "todo",
    });
    await ProjectTemplate.create({
      workspaceId: workspaceB._id,
      name: "Template B",
      color: "#6366f1",
      createdBy: alice._id,
      tasks: [],
    });

    actAs(alice);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(true);

    const labelsB = await Label.find({ workspaceId: workspaceB._id }).lean();
    const filtersB = await SavedFilter.find({ workspaceId: workspaceB._id }).lean();
    const templatesB = await ProjectTemplate.find({
      workspaceId: workspaceB._id,
    }).lean();

    expect(labelsB).toHaveLength(1);
    expect(labelsB[0].name).toBe("Label B");
    expect(filtersB).toHaveLength(1);
    expect(filtersB[0].name).toBe("View B");
    expect(templatesB).toHaveLength(1);
    expect(templatesB[0].name).toBe("Template B");
  });

  it("prevents a non-owner from deleting a workspace", async () => {
    const owner = await makeUser("Owner");
    const member = await makeUser("Member");
    const workspace = await makeWorkspace("ws-a", owner);
    await addMember(workspace, member, "member");

    actAs(member);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/permission/i);

    const stillExists = await Workspace.findById(workspace._id).lean();
    expect(stillExists).not.toBeNull();
  });

  it("prevents an unauthorized user from deleting a workspace", async () => {
    const alice = await makeUser("Alice");
    const bob = await makeUser("Bob");
    const workspace = await makeWorkspace("ws-a", alice);

    actAs(bob);
    const result = await deleteWorkspace("ws-a");

    expect(result.success).toBe(false);

    const stillExists = await Workspace.findById(workspace._id).lean();
    expect(stillExists).not.toBeNull();
  });
});
