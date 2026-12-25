import { beforeEach, describe, expect, it } from "vitest";
import { saveTaskFilter, deleteTaskFilter } from "@/actions/saved-filter";
import { getTaskFilters } from "@/lib/dal/task";
import SavedFilter from "@/models/SavedFilter";
import Label from "@/models/Label";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

describe("saveTaskFilter", () => {
  it("saves a named view with filters and returns it from the DAL", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "My urgent tasks",
      status: "todo",
      priority: "high",
      assigneeId: bob._id.toString(),
    });

    expect(result.success).toBe(true);

    const views = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(views).toHaveLength(1);
    expect(views[0]).toMatchObject({
      name: "My urgent tasks",
      status: "todo",
      priority: "high",
      assigneeId: bob._id.toString(),
    });
  });

  it("saves a label filter and returns it from the DAL", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const label = await Label.create({
      workspaceId: workspace._id,
      name: "Bug",
      color: "#ff0000",
      createdBy: alice._id,
    });

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "Bug tasks",
      labelId: label._id.toString(),
    });

    expect(result.success).toBe(true);

    const views = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(views[0].labelId).toBe(label._id.toString());
  });

  it("rejects a label from another workspace", async () => {
    const alice = await makeUser("Alice");
    const workspaceA = await makeWorkspace("ws-a", alice);
    const workspaceB = await makeWorkspace("ws-b", alice);
    const foreignLabel = await Label.create({
      workspaceId: workspaceB._id,
      name: "Private",
      color: "#00ff00",
      createdBy: alice._id,
    });

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "Invalid label view",
      labelId: foreignLabel._id.toString(),
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/label must belong to this workspace/i);
    expect(await SavedFilter.countDocuments({ workspaceId: workspaceA._id })).toBe(0);
  });

  it("saves a view without any filters", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await saveTaskFilter("ws-a", { name: "Show everything" });

    expect(result.success).toBe(true);
    expect(await SavedFilter.countDocuments()).toBe(1);
  });

  it("rejects duplicate names for the same user", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    await saveTaskFilter("ws-a", { name: "My view", status: "todo" });
    const duplicate = await saveTaskFilter("ws-a", {
      name: "My view",
      priority: "low",
    });

    expect(duplicate.success).toBe(false);
    expect(duplicate.error).toMatch(/already exists/i);
    expect(await SavedFilter.countDocuments()).toBe(1);
  });

  it("allows the same name for different users", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    const aliceSave = await saveTaskFilter("ws-a", { name: "My view" });

    actAs(bob);
    const bobSave = await saveTaskFilter("ws-a", { name: "My view" });

    expect(aliceSave.success).toBe(true);
    expect(bobSave.success).toBe(true);
    expect(await SavedFilter.countDocuments()).toBe(2);
  });

  it("rejects empty or oversized names", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const empty = await saveTaskFilter("ws-a", { name: "" });
    const oversized = await saveTaskFilter("ws-a", { name: "x".repeat(51) });

    expect(empty.success).toBe(false);
    expect(oversized.success).toBe(false);
  });

  it("rejects invalid filter values", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const badStatus = await saveTaskFilter("ws-a", {
      name: "Bad",
      status: "bogus" as never,
    });
    const badAssignee = await saveTaskFilter("ws-a", {
      name: "Bad",
      assigneeId: "not-an-id",
    });

    expect(badStatus.success).toBe(false);
    expect(badAssignee.success).toBe(false);
  });

  it("saves a view with sorting preferences and returns them from the DAL", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "By priority",
      status: "todo",
      sortBy: "priority",
      sortOrder: "desc",
    });

    expect(result.success).toBe(true);

    const views = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(views).toHaveLength(1);
    expect(views[0]).toMatchObject({
      name: "By priority",
      status: "todo",
      sortBy: "priority",
      sortOrder: "desc",
    });
  });

  it("saves a sort-only view without any filters", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "By due date",
      sortBy: "dueDate",
      sortOrder: "desc",
    });

    expect(result.success).toBe(true);

    const views = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(views).toHaveLength(1);
    expect(views[0].name).toBe("By due date");
    expect(views[0].sortBy).toBe("dueDate");
    expect(views[0].sortOrder).toBe("desc");
    expect(views[0].status).toBeUndefined();
    expect(views[0].priority).toBeUndefined();
    expect(views[0].assigneeId).toBeUndefined();
    expect(views[0].labelId).toBeUndefined();
  });

  it("rejects an invalid sortBy value", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "Bad sort",
      sortBy: "bogus" as never,
    });

    expect(result.success).toBe(false);
    expect(await SavedFilter.countDocuments()).toBe(0);
  });

  it("rejects an invalid sortOrder value", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "Bad order",
      sortBy: "priority",
      sortOrder: "bogus" as never,
    });

    expect(result.success).toBe(false);
    expect(await SavedFilter.countDocuments()).toBe(0);
  });

  it("saves a view with a due-date filter and returns it from the DAL", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "Overdue tasks",
      dueDate: "overdue",
    });

    expect(result.success).toBe(true);

    const views = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(views).toHaveLength(1);
    expect(views[0]).toMatchObject({
      name: "Overdue tasks",
      dueDate: "overdue",
    });
  });

  it("rejects an invalid due-date filter value", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await saveTaskFilter("ws-a", {
      name: "Bad due date",
      dueDate: "bogus" as never,
    });

    expect(result.success).toBe(false);
    expect(await SavedFilter.countDocuments()).toBe(0);
  });

  it("keeps older views without a due-date filter readable", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    await SavedFilter.create({
      workspaceId: workspace._id,
      userId: alice._id,
      name: "Legacy view",
      status: "todo",
    });

    const views = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(views).toHaveLength(1);
    expect(views[0].name).toBe("Legacy view");
    expect(views[0].status).toBe("todo");
    expect(views[0].dueDate).toBeUndefined();
  });

  it("keeps older views without sorting preferences readable", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);

    await SavedFilter.create({
      workspaceId: workspace._id,
      userId: alice._id,
      name: "Old view",
      status: "todo",
    });

    const views = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(views).toHaveLength(1);
    expect(views[0].name).toBe("Old view");
    expect(views[0].status).toBe("todo");
    expect(views[0].sortBy).toBeUndefined();
    expect(views[0].sortOrder).toBeUndefined();
  });

  it("rejects a non-member assignee but accepts a member", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");
    const carol = await makeUser("Carol");

    actAs(alice);
    const nonMember = await saveTaskFilter("ws-a", {
      name: "Bad assignee",
      assigneeId: carol._id.toString(),
    });
    expect(nonMember.success).toBe(false);
    expect(nonMember.error).toMatch(/member/i);

    await addMember(workspace, bob, "member");

    actAs(alice);
    const memberSave = await saveTaskFilter("ws-a", {
      name: "Good assignee",
      assigneeId: bob._id.toString(),
    });
    expect(memberSave.success).toBe(true);
  });

  it("rejects non-members of the workspace", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");

    actAs(bob);
    const result = await saveTaskFilter("ws-a", { name: "Intrusion" });

    expect(result.success).toBe(false);
    expect(await SavedFilter.countDocuments()).toBe(0);
  });
});

describe("deleteTaskFilter", () => {
  it("deletes the user's own view", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    await saveTaskFilter("ws-a", { name: "Doomed", status: "todo" });
    const saved = await SavedFilter.findOne({ name: "Doomed" }).lean();

    const result = await deleteTaskFilter("ws-a", saved!._id.toString());

    expect(result.success).toBe(true);
    expect(await SavedFilter.countDocuments()).toBe(0);
  });

  it("cannot delete another user's view", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    await saveTaskFilter("ws-a", { name: "Alice's view" });
    const aliceView = await SavedFilter.findOne({
      name: "Alice's view",
    }).lean();

    actAs(bob);
    const result = await deleteTaskFilter("ws-a", aliceView!._id.toString());

    expect(result.success).toBe(false);
    expect(result.error).toBe("View not found");
    expect(await SavedFilter.exists({ _id: aliceView!._id })).not.toBeNull();
  });

  it("rejects an invalid filter ID", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);

    actAs(alice);
    const result = await deleteTaskFilter("ws-a", "not-an-id");

    expect(result.success).toBe(false);
  });
});

describe("getTaskFilters scoping", () => {
  it("returns only the requesting user's views for that workspace", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    await saveTaskFilter("ws-a", { name: "Alice view" });

    actAs(bob);
    await saveTaskFilter("ws-a", { name: "Bob view" });

    const aliceViews = await getTaskFilters(
      workspace._id.toString(),
      alice._id.toString(),
    );
    const bobViews = await getTaskFilters(
      workspace._id.toString(),
      bob._id.toString(),
    );

    expect(aliceViews).toHaveLength(1);
    expect(aliceViews[0].name).toBe("Alice view");
    expect(bobViews).toHaveLength(1);
    expect(bobViews[0].name).toBe("Bob view");
  });

  it("views do not leak across workspaces", async () => {
    const alice = await makeUser("Alice");
    const wsA = await makeWorkspace("ws-a", alice);
    const wsB = await makeWorkspace("ws-b", alice);

    actAs(alice);
    await saveTaskFilter("ws-a", { name: "Workspace A view" });

    const bViews = await getTaskFilters(
      wsB._id.toString(),
      alice._id.toString(),
    );
    const aViews = await getTaskFilters(
      wsA._id.toString(),
      alice._id.toString(),
    );

    expect(bViews).toHaveLength(0);
    expect(aViews).toHaveLength(1);
  });
});
