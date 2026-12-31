import { beforeEach, describe, expect, it } from "vitest";
import { getMyTasksForWorkspace } from "@/lib/dal/task";
import {
  getDueDateBucket,
  groupMyTasks,
} from "@/lib/my-task-groups";
import { updateTask } from "@/actions/task";
import Label from "@/models/Label";
import {
  Task,
  actAs,
  makeProject,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
});

describe("getMyTasksForWorkspace", () => {
  it("returns assigned tasks across projects with project metadata", async () => {
    const alice = await makeUser("Alice");
    const bob = await makeUser("Bob");
    const workspace = await makeWorkspace("ws-a", alice);
    const projectA = await makeProject(workspace, alice, "Project A");
    const projectB = await makeProject(workspace, alice, "Project B");

    await projectB.updateOne({ color: "#123456" });

    const label = await Label.create({
      workspaceId: workspace._id,
      name: "Bug",
      color: "#ef4444",
      createdBy: alice._id,
    });

    const taskA = await Task.create({
      projectId: projectA._id,
      workspaceId: workspace._id,
      title: "Task A",
      createdBy: alice._id,
      assigneeId: alice._id,
      labels: [label._id],
    });

    await Task.create({
      projectId: projectB._id,
      workspaceId: workspace._id,
      title: "Task B",
      status: "done",
      createdBy: alice._id,
      assigneeId: alice._id,
      dueDate: new Date("2026-06-15T12:00:00.000Z"),
    });

    await Task.create({
      projectId: projectA._id,
      workspaceId: workspace._id,
      title: "Bob's task",
      createdBy: alice._id,
      assigneeId: bob._id,
    });

    await Task.create({
      projectId: projectA._id,
      workspaceId: workspace._id,
      title: "Unassigned task",
      createdBy: alice._id,
    });

    const tasks = await getMyTasksForWorkspace(
      workspace._id.toString(),
      alice._id.toString(),
    );

    expect(tasks).toHaveLength(2);

    const byTitle = new Map(tasks.map((task) => [task.title, task]));
    expect(byTitle.get("Task A")?.projectId).toBe(projectA._id.toString());
    expect(byTitle.get("Task A")?.projectName).toBe("Project A");
    expect(byTitle.get("Task A")?.projectColor).toBe("#6366f1");
    expect(byTitle.get("Task A")?.labels).toEqual([
      { _id: label._id.toString(), name: "Bug", color: "#ef4444" },
    ]);
    expect(byTitle.get("Task B")?.projectName).toBe("Project B");
    expect(byTitle.get("Task B")?.projectColor).toBe("#123456");
    expect(byTitle.get("Task B")?.status).toBe("done");
    expect(taskA._id).toBeDefined();
  });

  it("never leaks tasks from another workspace", async () => {
    const alice = await makeUser("Alice");
    const bob = await makeUser("Bob");
    const workspaceA = await makeWorkspace("ws-a", alice);
    const workspaceB = await makeWorkspace("ws-b", bob);
    const projectA = await makeProject(workspaceA, alice, "Project A");
    const projectB = await makeProject(workspaceB, bob, "Project B");

    await Task.create({
      projectId: projectA._id,
      workspaceId: workspaceA._id,
      title: "A task",
      createdBy: alice._id,
      assigneeId: alice._id,
    });
    await Task.create({
      projectId: projectB._id,
      workspaceId: workspaceB._id,
      title: "B task",
      createdBy: bob._id,
      assigneeId: alice._id,
    });

    const tasks = await getMyTasksForWorkspace(
      workspaceA._id.toString(),
      alice._id.toString(),
    );

    expect(tasks.map((task) => task.title)).toEqual(["A task"]);
  });

  it("reflects status updates made through the task action", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const project = await makeProject(workspace, alice, "Project A");
    const task = await Task.create({
      projectId: project._id,
      workspaceId: workspace._id,
      title: "Assigned task",
      createdBy: alice._id,
      assigneeId: alice._id,
    });

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      status: "done",
    });
    expect(result.success).toBe(true);

    const tasks = await getMyTasksForWorkspace(
      workspace._id.toString(),
      alice._id.toString(),
    );
    expect(tasks[0].status).toBe("done");
  });

  it("returns an empty list for malformed or empty workspace scopes", async () => {
    expect(await getMyTasksForWorkspace("invalid", "also-invalid")).toEqual([]);

    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    expect(
      await getMyTasksForWorkspace(
        workspace._id.toString(),
        alice._id.toString(),
      ),
    ).toEqual([]);
  });
});

describe("getDueDateBucket", () => {
  const now = new Date(2026, 5, 15, 12, 0, 0);

  it("classifies undefined and invalid dates as no-due", () => {
    expect(getDueDateBucket(undefined, now)).toBe("no-due");
    expect(getDueDateBucket("not-a-date", now)).toBe("no-due");
  });

  it("uses local calendar day boundaries", () => {
    expect(
      getDueDateBucket(new Date(2026, 5, 14, 23, 59, 59).toISOString(), now),
    ).toBe("overdue");
    expect(
      getDueDateBucket(new Date(2026, 5, 15, 0, 0, 0).toISOString(), now),
    ).toBe("today");
    expect(
      getDueDateBucket(new Date(2026, 5, 15, 23, 59, 59).toISOString(), now),
    ).toBe("today");
    expect(
      getDueDateBucket(new Date(2026, 5, 16, 0, 0, 0).toISOString(), now),
    ).toBe("upcoming");
  });
});

describe("groupMyTasks", () => {
  const now = new Date(2026, 5, 15, 12, 0, 0);

  function task(
    title: string,
    extra: {
      status?: string;
      priority?: string;
      dueDate?: string;
    } = {},
  ) {
    return {
      _id: title,
      title,
      status: extra.status ?? "todo",
      priority: extra.priority ?? "medium",
      dueDate: extra.dueDate,
    };
  }

  it("groups open tasks by due bucket and completed tasks separately", () => {
    const tasks = [
      task("Overdue task", {
        dueDate: new Date(2026, 5, 14, 10).toISOString(),
      }),
      task("Today task", {
        dueDate: new Date(2026, 5, 15, 18).toISOString(),
      }),
      task("Upcoming task", {
        dueDate: new Date(2026, 5, 20, 9).toISOString(),
      }),
      task("No due task"),
      task("Completed past task", {
        status: "done",
        dueDate: new Date(2026, 5, 1).toISOString(),
      }),
      task("Completed no due task", { status: "done" }),
    ];

    const groups = groupMyTasks(tasks, now);
    expect(groups.map((group) => group.key)).toEqual([
      "overdue",
      "today",
      "upcoming",
      "no-due",
      "completed",
    ]);

    const byKey = new Map(groups.map((group) => [group.key, group.tasks]));
    expect(byKey.get("overdue")?.map((t) => t.title)).toEqual([
      "Overdue task",
    ]);
    expect(byKey.get("today")?.map((t) => t.title)).toEqual(["Today task"]);
    expect(byKey.get("upcoming")?.map((t) => t.title)).toEqual([
      "Upcoming task",
    ]);
    expect(byKey.get("no-due")?.map((t) => t.title)).toEqual(["No due task"]);
    expect(byKey.get("completed")?.map((t) => t.title)).toEqual([
      "Completed past task",
      "Completed no due task",
    ]);
  });

  it("sorts overdue tasks by due date and undated tasks by priority", () => {
    const tasks = [
      task("Later overdue", {
        dueDate: new Date(2026, 5, 14).toISOString(),
      }),
      task("Earlier overdue", {
        dueDate: new Date(2026, 5, 10).toISOString(),
      }),
      task("Low priority", { priority: "low" }),
      task("Urgent priority", { priority: "urgent" }),
      task("High priority", { priority: "high" }),
    ];

    const groups = groupMyTasks(tasks, now);
    const byKey = new Map(groups.map((group) => [group.key, group.tasks]));
    expect(byKey.get("overdue")?.map((t) => t.title)).toEqual([
      "Earlier overdue",
      "Later overdue",
    ]);
    expect(byKey.get("no-due")?.map((t) => t.title)).toEqual([
      "Urgent priority",
      "High priority",
      "Low priority",
    ]);
  });

  it("treats invalid due dates as no due date", () => {
    const groups = groupMyTasks(
      [task("Invalid due", { dueDate: "garbage" })],
      now,
    );
    const byKey = new Map(groups.map((group) => [group.key, group.tasks]));
    expect(byKey.get("no-due")?.map((t) => t.title)).toEqual(["Invalid due"]);
  });
});
