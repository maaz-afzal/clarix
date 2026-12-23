import { beforeEach, describe, expect, it } from "vitest";
import { checkDueDateReminders } from "@/lib/reminders";
import Notification from "@/models/Notification";
import {
  Task,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

const HOUR_MS = 60 * 60 * 1000;

beforeEach(async () => {
  await resetDb();
});

async function seed() {
  const alice = await makeUser("Alice");
  const workspace = await makeWorkspace("ws-a", alice);
  const project = await makeProject(workspace, alice, "Project A");
  return { alice, workspace, project };
}

async function dueNotifications() {
  return Notification.find({ type: "due_date" }).lean();
}

describe("checkDueDateReminders", () => {
  it("creates a due_soon reminder for a task due within 24 hours", async () => {
    const { alice, workspace, project } = await seed();
    const task = await makeTask(project, alice, {
      title: "Ship it",
      assigneeId: alice._id,
    });
    await Task.updateOne(
      { _id: task._id },
      { $set: { dueDate: new Date(Date.now() + 12 * HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    const notifications = await dueNotifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].userId.toString()).toBe(alice._id.toString());
    expect(notifications[0].message).toContain("Ship it");
    expect(notifications[0].message).toContain("due soon");
    expect(notifications[0].reminderKey).toBe(
      `due_soon:${task._id.toString()}:${new Date(Date.now() + 12 * HOUR_MS)
        .toISOString()
        .slice(0, 10)}`,
    );
    expect(notifications[0].link).toContain(
      `/ws-a/projects/${project._id.toString()}/tasks/${task._id.toString()}`,
    );
  });

  it("creates an overdue reminder for a past-due task", async () => {
    const { alice, workspace, project } = await seed();
    const task = await makeTask(project, alice, {
      title: "Late task",
      assigneeId: alice._id,
    });
    await Task.updateOne(
      { _id: task._id },
      { $set: { dueDate: new Date(Date.now() - 2 * HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    const notifications = await dueNotifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].message).toContain("overdue");
    expect(notifications[0].reminderKey).toMatch(/^overdue:/);
  });

  it("skips tasks due beyond the 24-hour window", async () => {
    const { alice, workspace, project } = await seed();
    await makeTask(project, alice, {
      title: "Far future",
      assigneeId: alice._id,
    });
    await Task.updateOne(
      { title: "Far future" },
      { $set: { dueDate: new Date(Date.now() + 72 * HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    expect(await dueNotifications()).toHaveLength(0);
  });

  it("skips done tasks", async () => {
    const { alice, workspace, project } = await seed();
    await makeTask(project, alice, {
      title: "Finished",
      status: "done",
      assigneeId: alice._id,
    });
    await Task.updateOne(
      { title: "Finished" },
      { $set: { dueDate: new Date(Date.now() - HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    expect(await dueNotifications()).toHaveLength(0);
  });

  it("skips unassigned tasks", async () => {
    const { alice, workspace, project } = await seed();
    await makeTask(project, alice, { title: "Nobody's task" });
    await Task.updateOne(
      { title: "Nobody's task" },
      { $set: { dueDate: new Date(Date.now() - HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    expect(await dueNotifications()).toHaveLength(0);
  });

  it("is idempotent — a second run creates nothing", async () => {
    const { alice, workspace, project } = await seed();
    await makeTask(project, alice, {
      title: "Once only",
      assigneeId: alice._id,
    });
    await Task.updateOne(
      { title: "Once only" },
      { $set: { dueDate: new Date(Date.now() + 12 * HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");
    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    expect(await dueNotifications()).toHaveLength(1);
  });

  it("fires a fresh reminder when a task is rescheduled", async () => {
    const { alice, workspace, project } = await seed();
    await makeTask(project, alice, {
      title: "Moving target",
      assigneeId: alice._id,
    });
    await Task.updateOne(
      { title: "Moving target" },
      { $set: { dueDate: new Date(Date.now() - 2 * HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");
    expect(await dueNotifications()).toHaveLength(1);

    await Task.updateOne(
      { title: "Moving target" },
      { $set: { dueDate: new Date(Date.now() - 50 * HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    const notifications = await dueNotifications();
    expect(notifications).toHaveLength(2);
    const keys = notifications.map((n) => n.reminderKey);
    expect(new Set(keys).size).toBe(2);
  });

  it("fires both kinds for the same task as time passes", async () => {
    const { alice, workspace, project } = await seed();
    await makeTask(project, alice, {
      title: "Due then late",
      assigneeId: alice._id,
    });
    await Task.updateOne(
      { title: "Due then late" },
      { $set: { dueDate: new Date(Date.now() + 12 * HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");
    expect(await dueNotifications()).toHaveLength(1);

    await Task.updateOne(
      { title: "Due then late" },
      { $set: { dueDate: new Date(Date.now() - HOUR_MS) } },
    );
    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    const notifications = await dueNotifications();
    expect(notifications).toHaveLength(2);
    expect(notifications.map((n) => n.message).join(" ")).toContain("due soon");
    expect(notifications.map((n) => n.message).join(" ")).toContain("overdue");
  });

  it("respects the batch cap of 50", async () => {
    const { alice, workspace, project } = await seed();

    const taskDocs = Array.from({ length: 55 }, (_, i) => ({
      projectId: project._id,
      workspaceId: workspace._id,
      title: `Task ${i}`,
      createdBy: alice._id,
      assigneeId: alice._id,
      position: i,
      dueDate: new Date(Date.now() + 12 * HOUR_MS),
    }));
    await Task.insertMany(taskDocs);

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    expect(await dueNotifications()).toHaveLength(50);
  });

  it("does not touch another workspace's tasks (tenant isolation)", async () => {
    const { workspace } = await seed();
    const bob = await makeUser("Bob");
    const wsB = await makeWorkspace("ws-b", bob);
    const projectB = await makeProject(wsB, bob, "Project B");
    await makeTask(projectB, bob, {
      title: "Foreign task",
      assigneeId: bob._id,
    });
    await Task.updateOne(
      { title: "Foreign task" },
      { $set: { dueDate: new Date(Date.now() - HOUR_MS) } },
    );

    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    expect(await dueNotifications()).toHaveLength(0);
  });
});
