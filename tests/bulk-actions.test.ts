import mongoose from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";
import { bulkUpdateTasks, bulkDeleteTasks } from "@/actions/task";
import Notification from "@/models/Notification";
import {
  Activity,
  Comment,
  actAs,
  addMember,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
  Task,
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

describe("bulkUpdateTasks", () => {
  it("updates status for all selected tasks and logs activity", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
      status: "done",
    });

    expect(result.success).toBe(true);

    const updated = await Task.find({
      _id: { $in: [taskA._id, taskB._id] },
    }).lean();
    expect(updated).toHaveLength(2);
    for (const task of updated) {
      expect(task.status).toBe("done");
      expect(task.completedAt).not.toBeNull();
    }

    const activities = await Activity.find({
      action: "task_status_changed",
    }).lean();
    expect(activities).toHaveLength(2);
  });

  it("updates priority and assignee together", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [taskA._id.toString()],
      priority: "urgent",
      assigneeId: bob._id.toString(),
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(taskA._id).lean();
    expect(updated?.priority).toBe("urgent");
    expect(updated?.assigneeId?.toString()).toBe(bob._id.toString());
  });

  it("clears completedAt when moving tasks out of done", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const task = await makeTask(project, alice, { title: "Task A" });
    await Task.updateOne(
      { _id: task._id },
      { $set: { status: "done", completedAt: new Date() } },
    );

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [task._id.toString()],
      status: "todo",
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated?.status).toBe("todo");
    expect(updated?.completedAt).toBeNull();
  });

  it("rejects when no fields are provided", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const task = await makeTask(project, alice, { title: "Task A" });

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [task._id.toString()],
    });

    expect(result.success).toBe(false);
  });

  it("rejects an empty task list", async () => {
    const { alice } = await seed();
    actAs(alice);

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [],
      status: "done",
    });

    expect(result.success).toBe(false);
  });

  it("rejects batches larger than 100 tasks", async () => {
    const { alice } = await seed();
    actAs(alice);

    const taskIds = Array.from({ length: 101 }, () =>
      new mongoose.Types.ObjectId().toString(),
    );

    const result = await bulkUpdateTasks("ws-a", { taskIds, status: "done" });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/at most 100/i);
  });

  it("rejects tasks from another workspace and leaves local tasks untouched (tenant isolation)", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const otherProject = await makeProject(otherWorkspace, bob, "Project B");
    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskForeign = await makeTask(otherProject, bob, {
      title: "Task Foreign",
    });

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskForeign._id.toString()],
      status: "done",
    });

    expect(result.success).toBe(false);

    const updated = await Task.findById(taskA._id).lean();
    expect(updated?.status).toBe("todo");
  });

  it("is all-or-nothing when one task cannot be modified", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const aliceTask = await makeTask(project, alice, { title: "Alice task" });
    const bobTask = await makeTask(project, bob, { title: "Bob task" });

    actAs(bob);
    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [aliceTask._id.toString(), bobTask._id.toString()],
      status: "done",
    });

    expect(result.success).toBe(false);

    const bobUpdated = await Task.findById(bobTask._id).lean();
    expect(bobUpdated?.status).toBe("todo");
  });

  it("lets a member bulk-update tasks they own", async () => {
    const { workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const taskA = await makeTask(project, bob, { title: "Task A" });
    const taskB = await makeTask(project, bob, { title: "Task B" });

    actAs(bob);
    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
      status: "in-progress",
    });

    expect(result.success).toBe(true);
  });

  it("notifies the assignee once per task on bulk assignment", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
      assigneeId: bob._id.toString(),
    });

    expect(result.success).toBe(true);

    const notifications = await Notification.find({
      userId: bob._id,
      type: "assignment",
    }).lean();
    expect(notifications).toHaveLength(2);
  });

  it("rejects assigning to a non-member", async () => {
    const { alice, project } = await seed();
    const carol = await makeUser("Carol");
    actAs(alice);

    const task = await makeTask(project, alice, { title: "Task A" });

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [task._id.toString()],
      assigneeId: carol._id.toString(),
    });

    expect(result.success).toBe(false);
  });

  it("updates tasks across multiple projects in one batch", async () => {
    const { alice, workspace, project } = await seed();
    actAs(alice);

    const projectB = await makeProject(workspace, alice, "Project B");
    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(projectB, alice, { title: "Task B" });

    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
      status: "done",
    });

    expect(result.success).toBe(true);

    const updated = await Task.find({
      _id: { $in: [taskA._id, taskB._id] },
    }).lean();
    expect(updated.every((t) => t.status === "done")).toBe(true);
  });
});

describe("bulkDeleteTasks", () => {
  it("moves tasks to Trash and keeps their related data for an admin", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    await Comment.create({
      taskId: taskA._id,
      userId: alice._id,
      content: "related comment",
    });

    const result = await bulkDeleteTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
    });

    expect(result.success).toBe(true);
    const trashed = await Task.find({
      _id: { $in: [taskA._id, taskB._id] },
    }).lean();
    expect(trashed).toHaveLength(2);
    expect(trashed.every((task) => task.deletedAt instanceof Date)).toBe(true);
    expect(await Comment.countDocuments({ taskId: taskA._id })).toBe(1);
  });

  it("rejects members", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(bob);
    const result = await bulkDeleteTasks("ws-a", {
      taskIds: [task._id.toString()],
    });

    expect(result.success).toBe(false);
    expect(await Task.exists({ _id: task._id })).not.toBeNull();
  });

  it("rejects cross-workspace task IDs", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const otherProject = await makeProject(otherWorkspace, bob, "Project B");
    const task = await makeTask(project, alice, { title: "Task A" });
    const taskForeign = await makeTask(otherProject, bob, {
      title: "Task Foreign",
    });

    const result = await bulkDeleteTasks("ws-a", {
      taskIds: [task._id.toString(), taskForeign._id.toString()],
    });

    expect(result.success).toBe(false);
    expect(await Task.exists({ _id: task._id })).not.toBeNull();
    expect(await Task.exists({ _id: taskForeign._id })).not.toBeNull();
  });
});
