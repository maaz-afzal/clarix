import { beforeEach, describe, expect, it } from "vitest";
import { updateTask } from "@/actions/task";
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

describe("updateTask field preservation", () => {
  it("preserves priority when only status changes", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });
    await Task.updateOne(
      { _id: task._id },
      { $set: { priority: "high", dueDate: new Date() } },
    );

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      status: "done",
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated!.status).toBe("done");
    expect(updated!.priority).toBe("high");
    expect(updated!.dueDate).not.toBeNull();
  });

  it("preserves status and completedAt when only title changes", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });
    const completedAt = new Date();
    await Task.updateOne(
      { _id: task._id },
      { $set: { status: "done", completedAt, priority: "urgent" } },
    );

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      title: "Task A renamed",
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated!.title).toBe("Task A renamed");
    expect(updated!.status).toBe("done");
    expect(updated!.priority).toBe("urgent");
    expect(updated!.completedAt!.getTime()).toBe(completedAt.getTime());
  });

  it("preserves assignee and due date when only priority changes", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const task = await makeTask(project, alice, { title: "Task A" });
    const dueDate = new Date();
    await Task.updateOne(
      { _id: task._id },
      { $set: { assigneeId: bob._id, dueDate } },
    );

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      priority: "low",
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated!.priority).toBe("low");
    expect(updated!.assigneeId?.toString()).toBe(bob._id.toString());
    expect(updated!.dueDate!.getTime()).toBe(dueDate.getTime());
  });

  it("still updates every field when all are sent", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      title: "Updated",
      description: "New description",
      status: "in-progress",
      priority: "high",
      assigneeId: bob._id.toString(),
      dueDate: "2026-12-31",
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated!.title).toBe("Updated");
    expect(updated!.description).toBe("New description");
    expect(updated!.status).toBe("in-progress");
    expect(updated!.priority).toBe("high");
    expect(updated!.assigneeId?.toString()).toBe(bob._id.toString());
    expect(updated!.dueDate).not.toBeNull();
  });
});
