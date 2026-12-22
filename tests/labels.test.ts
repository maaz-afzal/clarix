import { beforeEach, describe, expect, it } from "vitest";
import { createLabel, updateLabel, deleteLabel } from "@/actions/label";
import { updateTask } from "@/actions/task";
import { getTasksByProject } from "@/lib/dal/task";
import { getLabelsByWorkspace } from "@/lib/dal/label";
import Label from "@/models/Label";
import {
  Task,
  actAs,
  addMember,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
});

async function seed() {
  const alice = await makeUser("Alice");
  const workspace = await makeWorkspace("ws-a", alice);
  const project = await makeProject(workspace, alice, "Project A");
  return { alice, workspace, project };
}

describe("label registry", () => {
  it("lets admins create labels and rejects members", async () => {
    const { alice, workspace } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    const created = await createLabel("ws-a", {
      name: "bug",
      color: "#ef4444",
    });
    expect(created.success).toBe(true);

    actAs(bob);
    const rejected = await createLabel("ws-a", {
      name: "design",
      color: "#22c55e",
    });
    expect(rejected.success).toBe(false);
    expect(await Label.countDocuments()).toBe(1);
  });

  it("rejects duplicate names case-insensitively", async () => {
    const { alice } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "Bug", color: "#ef4444" });
    const duplicate = await createLabel("ws-a", {
      name: "bug",
      color: "#22c55e",
    });

    expect(duplicate.success).toBe(false);
    expect(duplicate.error).toMatch(/already exists/i);
  });

  it("rejects invalid colors and empty names", async () => {
    const { alice } = await seed();

    actAs(alice);
    const badColor = await createLabel("ws-a", {
      name: "x",
      color: "not-a-color" as never,
    });
    const emptyName = await createLabel("ws-a", {
      name: "",
      color: "#ef4444",
    });

    expect(badColor.success).toBe(false);
    expect(emptyName.success).toBe(false);
  });

  it("updates a label's name and color", async () => {
    const { alice } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    const result = await updateLabel("ws-a", label!._id.toString(), {
      name: "defect",
      color: "#3b82f6",
    });

    expect(result.success).toBe(true);

    const updated = await Label.findById(label!._id).lean();
    expect(updated!.name).toBe("defect");
    expect(updated!.color).toBe("#3b82f6");
  });

  it("allows renaming to a differently-cased version of its own name", async () => {
    const { alice } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    const result = await updateLabel("ws-a", label!._id.toString(), {
      name: "BUG",
    });

    expect(result.success).toBe(true);
  });

  it("deletes a label and removes it from tasks", async () => {
    const { alice, project } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    const task = await makeTask(project, alice, { title: "Task A" });
    await Task.updateOne({ _id: task._id }, { $set: { labels: [label!._id] } });

    const result = await deleteLabel("ws-a", label!._id.toString());
    expect(result.success).toBe(true);

    expect(await Label.countDocuments()).toBe(0);
    const updated = await Task.findById(task._id).lean();
    expect(updated!.labels).toHaveLength(0);
  });

  it("rejects members from deleting labels", async () => {
    const { alice, workspace } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    actAs(bob);
    const result = await deleteLabel("ws-a", label!._id.toString());

    expect(result.success).toBe(false);
    expect(await Label.countDocuments()).toBe(1);
  });

  it("does not touch another workspace's label", async () => {
    const { alice } = await seed();
    const bob = await makeUser("Bob");
    await makeWorkspace("ws-b", bob);

    actAs(bob);
    await createLabel("ws-b", { name: "foreign", color: "#ef4444" });
    const foreignLabel = await Label.findOne({ name: "foreign" }).lean();

    actAs(alice);
    const result = await deleteLabel("ws-a", foreignLabel!._id.toString());

    expect(result.success).toBe(false);
    expect(await Label.exists({ _id: foreignLabel!._id })).not.toBeNull();
  });

  it("counts tasks per label", async () => {
    const { alice, workspace, project } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    const taskA = await makeTask(project, alice, { title: "A" });
    const taskB = await makeTask(project, alice, { title: "B" });
    await Task.updateOne(
      { _id: taskA._id },
      { $set: { labels: [label!._id] } },
    );
    await Task.updateOne(
      { _id: taskB._id },
      { $set: { labels: [label!._id] } },
    );

    const labels = await getLabelsByWorkspace(workspace._id.toString());

    expect(labels).toHaveLength(1);
    expect(labels[0].taskCount).toBe(2);
  });
});

describe("task label assignment", () => {
  it("applies labels through updateTask", async () => {
    const { alice, project } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    const task = await makeTask(project, alice, { title: "Task A" });
    const result = await updateTask("ws-a", task._id.toString(), {
      labelIds: [label!._id.toString()],
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated!.labels.map(String)).toEqual([label!._id.toString()]);
  });

  it("rejects labels from another workspace (tenant isolation)", async () => {
    const { alice, project } = await seed();
    const bob = await makeUser("Bob");
    await makeWorkspace("ws-b", bob);

    actAs(bob);
    await createLabel("ws-b", { name: "foreign", color: "#ef4444" });
    const foreignLabel = await Label.findOne({ name: "foreign" }).lean();

    actAs(alice);
    const task = await makeTask(project, alice, { title: "Task A" });
    const result = await updateTask("ws-a", task._id.toString(), {
      labelIds: [foreignLabel!._id.toString()],
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/not found/i);
  });

  it("dedupes and enforces the 10-label cap", async () => {
    const { alice, project } = await seed();

    actAs(alice);
    for (let i = 0; i < 11; i++) {
      await createLabel("ws-a", { name: `label-${i}`, color: "#ef4444" });
    }
    const labels = await Label.find().lean();

    const task = await makeTask(project, alice, { title: "Task A" });

    const duped = [
      ...labels.slice(0, 9).map((l) => l._id.toString()),
      labels[0]._id.toString(),
    ];
    const dupResult = await updateTask("ws-a", task._id.toString(), {
      labelIds: duped,
    });
    expect(dupResult.success).toBe(true);

    const deduped = await Task.findById(task._id).lean();
    expect(deduped!.labels).toHaveLength(9);

    const overflow = await updateTask("ws-a", task._id.toString(), {
      labelIds: labels.map((l) => l._id.toString()),
    });
    expect(overflow.success).toBe(false);
  });

  it("filters tasks by label", async () => {
    const { alice, project } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    const withLabel = await makeTask(project, alice, { title: "Labeled" });
    await makeTask(project, alice, { title: "Unlabeled" });
    await Task.updateOne(
      { _id: withLabel._id },
      { $set: { labels: [label!._id] } },
    );

    const filtered = await getTasksByProject(project._id.toString(), {
      labelId: label!._id.toString(),
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toBe("Labeled");
    expect(filtered[0].labels).toHaveLength(1);
    expect(filtered[0].labels[0]).toMatchObject({
      name: "bug",
      color: "#ef4444",
    });
  });

  it("clears labels with an empty array", async () => {
    const { alice, project } = await seed();

    actAs(alice);
    await createLabel("ws-a", { name: "bug", color: "#ef4444" });
    const label = await Label.findOne({ name: "bug" }).lean();

    const task = await makeTask(project, alice, { title: "Task A" });
    await updateTask("ws-a", task._id.toString(), {
      labelIds: [label!._id.toString()],
    });
    const cleared = await updateTask("ws-a", task._id.toString(), {
      labelIds: [],
    });

    expect(cleared.success).toBe(true);
    const updated = await Task.findById(task._id).lean();
    expect(updated!.labels).toHaveLength(0);
  });
});
