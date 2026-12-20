import mongoose from "mongoose";
import { addWeeks, addDays } from "date-fns";
import { beforeEach, describe, expect, it } from "vitest";
import {
  updateTask,
  updateTaskPositions,
  bulkUpdateTasks,
} from "@/actions/task";
import {
  Activity,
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

async function makeRecurring(
  project: {
    _id: mongoose.Types.ObjectId;
    workspaceId: mongoose.Types.ObjectId;
  },
  creator: { _id: mongoose.Types.ObjectId },
  frequency: "daily" | "weekly" | "monthly" = "weekly",
  dueDate = new Date(),
) {
  const task = await makeTask(project, creator, {
    title: "Weekly standup",
  });
  await Task.updateOne(
    { _id: task._id },
    { $set: { dueDate, recurrence: { frequency } } },
  );
  return task;
}

describe("recurrence validation", () => {
  it("sets recurrence on a task that has a due date", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });
    await Task.updateOne(
      { _id: task._id },
      { $set: { dueDate: new Date() } },
    );

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      recurrence: "weekly",
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated?.recurrence?.frequency).toBe("weekly");
  });

  it("rejects recurrence without a due date", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      recurrence: "daily",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/due date/i);
  });

  it("rejects removing the due date of a recurring task", async () => {
    const { alice, project } = await seed();
    const task = await makeRecurring(project, alice);

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      dueDate: "",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/clear the recurrence/i);
  });

  it("allows clearing recurrence and due date together", async () => {
    const { alice, project } = await seed();
    const task = await makeRecurring(project, alice);

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      dueDate: "",
      recurrence: null,
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated?.dueDate).toBeNull();
    expect(updated?.recurrence).toBeFalsy();
  });

  it("clears recurrence with null", async () => {
    const { alice, project } = await seed();
    const task = await makeRecurring(project, alice);

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      recurrence: null,
    });

    expect(result.success).toBe(true);

    const updated = await Task.findById(task._id).lean();
    expect(updated?.recurrence).toBeFalsy();
  });
});

describe("spawn on completion", () => {
  it("spawns the next weekly instance with copied fields", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const dueDate = new Date();
    const task = await makeRecurring(project, alice, "weekly", dueDate);
    await Task.updateOne(
      { _id: task._id },
      { $set: { priority: "high", assigneeId: bob._id } },
    );

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      status: "done",
    });
    expect(result.success).toBe(true);

    const child = await Task.findOne({
      recurrenceOf: task._id,
    }).lean();
    expect(child).not.toBeNull();
    expect(child!.title).toBe("Weekly standup");
    expect(child!.status).toBe("todo");
    expect(child!.priority).toBe("high");
    expect(child!.assigneeId?.toString()).toBe(bob._id.toString());
    expect(child!.createdBy.toString()).toBe(alice._id.toString());
    expect(child!.recurrence?.frequency).toBe("weekly");
    expect(child!.dueDate!.getTime()).toBe(
      addWeeks(dueDate, 1).getTime(),
    );
    expect(child!.completedAt).toBeFalsy();

    const activity = await Activity.findOne({
      taskId: child!._id,
      action: "task_created",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.metadata).toMatchObject({ recurring: true });

    const parent = await Task.findById(task._id).lean();
    expect(parent!.status).toBe("done");
    expect(parent!.completedAt).not.toBeNull();
  });

  it("computes the daily interval", async () => {
    const { alice, project } = await seed();
    const dueDate = new Date();
    const task = await makeRecurring(project, alice, "daily", dueDate);

    actAs(alice);
    await updateTask("ws-a", task._id.toString(), { status: "done" });

    const child = await Task.findOne({
      recurrenceOf: task._id,
    }).lean();
    expect(child).not.toBeNull();
    expect(child!.dueDate!.getTime()).toBe(addDays(dueDate, 1).getTime());
  });

  it("clamps monthly end-of-month dates", async () => {
    const { alice, project } = await seed();
    const dueDate = new Date(2026, 0, 31);
    const task = await makeRecurring(project, alice, "monthly", dueDate);

    actAs(alice);
    await updateTask("ws-a", task._id.toString(), { status: "done" });

    const child = await Task.findOne({
      recurrenceOf: task._id,
    }).lean();
    expect(child).not.toBeNull();
    expect(child!.dueDate!.getFullYear()).toBe(2026);
    expect(child!.dueDate!.getMonth()).toBe(1);
    expect(child!.dueDate!.getDate()).toBe(28);
  });

  it("does not spawn when a child already exists (idempotency)", async () => {
    const { alice, project } = await seed();
    const task = await makeRecurring(project, alice);

    await Task.create({
      projectId: project._id,
      workspaceId: project.workspaceId,
      title: "Existing child",
      status: "todo",
      createdBy: alice._id,
      position: 999999,
      recurrenceOf: task._id,
    });

    actAs(alice);
    await updateTask("ws-a", task._id.toString(), { status: "done" });

    const children = await Task.find({
      recurrenceOf: task._id,
    }).lean();
    expect(children).toHaveLength(1);
    expect(children[0].title).toBe("Existing child");
  });

  it("does not spawn for non-recurring tasks", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "One-off" });

    actAs(alice);
    await updateTask("ws-a", task._id.toString(), { status: "done" });

    expect(
      await Task.countDocuments({ recurrenceOf: task._id }),
    ).toBe(0);
  });

  it("stops spawning after recurrence is cleared", async () => {
    const { alice, project } = await seed();
    const task = await makeRecurring(project, alice);

    actAs(alice);
    await updateTask("ws-a", task._id.toString(), { recurrence: null });
    await updateTask("ws-a", task._id.toString(), { status: "done" });

    expect(
      await Task.countDocuments({ recurrenceOf: task._id }),
    ).toBe(0);
  });
});

describe("spawn via other completion paths", () => {
  it("spawns when a recurring task is dragged to done (positions path)", async () => {
    const { alice, project } = await seed();
    const task = await makeRecurring(project, alice);

    actAs(alice);
    const result = await updateTaskPositions("ws-a", [
      { taskId: task._id.toString(), position: 1000, status: "done" },
    ]);

    expect(result.success).toBe(true);
    expect(
      await Task.countDocuments({ recurrenceOf: task._id }),
    ).toBe(1);
  });

  it("spawns per task on bulk status change", async () => {
    const { alice, project } = await seed();
    const taskA = await makeRecurring(project, alice);
    const taskB = await makeRecurring(project, alice, "daily");

    actAs(alice);
    const result = await bulkUpdateTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
      status: "done",
    });

    expect(result.success).toBe(true);
    expect(
      await Task.countDocuments({ recurrenceOf: taskA._id }),
    ).toBe(1);
    expect(
      await Task.countDocuments({ recurrenceOf: taskB._id }),
    ).toBe(1);
  });
});