import { beforeEach, describe, expect, it } from "vitest";
import {
  addTaskDependency,
  removeTaskDependency,
  deleteTask,
  restoreTask,
  permanentlyDeleteTask,
} from "@/actions/task";
import { getTasksByProject, getTaskById } from "@/lib/dal/task";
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

describe("addTaskDependency", () => {
  it("adds a dependency between two tasks in the same project", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    const result = await addTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskB._id.toString(),
    );

    expect(result.success).toBe(true);

    const updated = await Task.findById(taskA._id).lean();
    expect(updated?.blockedBy?.map(String)).toContain(taskB._id.toString());

    const activity = await Activity.findOne({
      taskId: taskA._id,
      action: "dependency_added",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity?.metadata).toMatchObject({ dependencyTitle: "Task B" });
  });

  it("rejects a dependency on a task from another project", async () => {
    const { alice, workspace, project } = await seed();
    actAs(alice);

    const otherProject = await makeProject(workspace, alice, "Project B");
    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskOther = await makeTask(otherProject, alice, {
      title: "Task Other",
    });

    const result = await addTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskOther._id.toString(),
    );

    expect(result.success).toBe(false);

    const updated = await Task.findById(taskA._id).lean();
    expect(updated?.blockedBy ?? []).toHaveLength(0);
  });

  it("rejects a dependency on a task from another workspace (tenant isolation)", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const otherProject = await makeProject(otherWorkspace, bob, "Project B");
    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskForeign = await makeTask(otherProject, bob, {
      title: "Task Foreign",
    });

    const result = await addTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskForeign._id.toString(),
    );

    expect(result.success).toBe(false);
  });

  it("rejects a self-dependency", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });

    const result = await addTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskA._id.toString(),
    );

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/itself/i);
  });

  it("rejects a duplicate dependency", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    await addTaskDependency("ws-a", taskA._id.toString(), taskB._id.toString());

    const result = await addTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskB._id.toString(),
    );

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/already exists/i);
  });

  it("prevents a direct circular dependency", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    await addTaskDependency("ws-a", taskA._id.toString(), taskB._id.toString());

    const result = await addTaskDependency(
      "ws-a",
      taskB._id.toString(),
      taskA._id.toString(),
    );

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/circular/i);
  });

  it("prevents a transitive circular dependency", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });
    const taskC = await makeTask(project, alice, { title: "Task C" });

    await addTaskDependency("ws-a", taskA._id.toString(), taskB._id.toString());
    await addTaskDependency("ws-a", taskB._id.toString(), taskC._id.toString());

    const result = await addTaskDependency(
      "ws-a",
      taskC._id.toString(),
      taskA._id.toString(),
    );

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/circular/i);

    const updatedA = await Task.findById(taskA._id).lean();
    const updatedB = await Task.findById(taskB._id).lean();
    expect(updatedA?.blockedBy?.map(String)).toContain(taskB._id.toString());
    expect(updatedB?.blockedBy?.map(String)).toContain(taskC._id.toString());
  });

  it("rejects when the user cannot modify the task", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, bob, { title: "Task B" });

    actAs(bob);

    const result = await addTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskB._id.toString(),
    );

    expect(result.success).toBe(false);
  });

  it("allows a member to manage dependencies on their own task", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const taskA = await makeTask(project, bob, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    actAs(bob);

    const result = await addTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskB._id.toString(),
    );

    expect(result.success).toBe(true);
  });
});

describe("removeTaskDependency", () => {
  it("removes an existing dependency", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    await addTaskDependency("ws-a", taskA._id.toString(), taskB._id.toString());

    const result = await removeTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskB._id.toString(),
    );

    expect(result.success).toBe(true);

    const updated = await Task.findById(taskA._id).lean();
    expect(updated?.blockedBy ?? []).toHaveLength(0);
  });

  it("rejects removing a dependency that does not exist", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    const result = await removeTaskDependency(
      "ws-a",
      taskA._id.toString(),
      taskB._id.toString(),
    );

    expect(result.success).toBe(false);
  });
});

describe("task deletion with dependencies", () => {
  it("preserves blockedBy references and hides them while the dependency is in Trash", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    await addTaskDependency("ws-a", taskA._id.toString(), taskB._id.toString());

    const result = await deleteTask("ws-a", taskB._id.toString());
    expect(result.success).toBe(true);

    const stored = await Task.findById(taskA._id).lean();
    expect(stored?.blockedBy ?? []).toHaveLength(1);

    const tasks = await getTasksByProject(project._id.toString());
    expect(tasks.map((t) => t._id)).toEqual([taskA._id.toString()]);
    expect(tasks[0].blockedBy).toEqual([]);

    const restored = await restoreTask("ws-a", taskB._id.toString());
    expect(restored.success).toBe(true);

    const tasksAfterRestore = await getTasksByProject(project._id.toString());
    const restoredA = tasksAfterRestore.find(
      (t) => t._id === taskA._id.toString(),
    );
    expect(restoredA?.blockedBy).toHaveLength(1);
    expect(restoredA?.blockedBy[0]._id).toBe(taskB._id.toString());
  });

  it("cleans up blockedBy references when a trashed task is permanently deleted", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    await addTaskDependency("ws-a", taskA._id.toString(), taskB._id.toString());
    await deleteTask("ws-a", taskB._id.toString());

    const result = await permanentlyDeleteTask(
      "ws-a",
      taskB._id.toString(),
    );
    expect(result.success).toBe(true);

    const updated = await Task.findById(taskA._id).lean();
    expect(updated?.blockedBy ?? []).toHaveLength(0);
    expect(await Task.exists({ _id: taskB._id })).toBeNull();
  });
});

describe("DAL dependency shape", () => {
  it("getTasksByProject and getTaskById expose blockedBy with title and status", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    await addTaskDependency("ws-a", taskA._id.toString(), taskB._id.toString());

    const tasks = await getTasksByProject(project._id.toString());
    const itemA = tasks.find((t) => t._id === taskA._id.toString());

    expect(itemA?.blockedBy).toHaveLength(1);
    expect(itemA?.blockedBy[0]).toMatchObject({
      _id: taskB._id.toString(),
      title: "Task B",
      status: "todo",
    });

    const single = await getTaskById(taskA._id.toString());
    expect(single?.blockedBy).toHaveLength(1);
    expect(single?.blockedBy[0].title).toBe("Task B");
  });
});
