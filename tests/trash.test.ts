import { beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import {
  bulkDeleteTasks,
  bulkRestoreTasks,
  deleteTask,
  permanentlyDeleteTask,
  restoreTask,
  updateTask,
} from "@/actions/task";
import {
  deleteProject,
  permanentlyDeleteProject,
  restoreProject,
} from "@/actions/project";
import { emptyTrash } from "@/actions/trash";
import { addComment } from "@/actions/comment";
import { getTrashForWorkspace } from "@/lib/dal/trash";
import {
  getTasksByProject,
  getTaskById,
  getMyTasksForWorkspace,
  getTaskStatsByWorkspace,
} from "@/lib/dal/task";
import {
  getProjectsByWorkspace,
  getProjectById,
  getProjectsForNav,
} from "@/lib/dal/project";
import { getDashboardStats, getRecentActivity } from "@/lib/dal/dashboard";
import { getWorkspaceActivity } from "@/lib/dal/activity";
import { searchWorkspace } from "@/lib/dal/search";
import { getLabelsByWorkspace } from "@/lib/dal/label";
import { getWorkspaceAIContext } from "@/lib/ai-context";
import { getProjectAnalytics } from "@/lib/dal/analytics";
import { checkDueDateReminders } from "@/lib/reminders";
import { deleteFile } from "@/lib/cloudinary";
import Label from "@/models/Label";
import Notification from "@/models/Notification";
import {
  Activity,
  Attachment,
  Comment,
  Project,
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

async function addTaskRelatedData(
  taskId: mongoose.Types.ObjectId,
  workspaceId: mongoose.Types.ObjectId,
  projectId: mongoose.Types.ObjectId,
  userId: mongoose.Types.ObjectId,
  publicId = "pub-1",
) {
  await Comment.create({
    taskId,
    userId,
    content: "related comment",
  });
  await Activity.create({
    workspaceId,
    projectId,
    taskId,
    userId,
    action: "task_created",
    metadata: { taskTitle: "Related task" },
  });
  await Attachment.create({
    taskId,
    workspaceId,
    uploadedBy: userId,
    url: "https://example.test/a.png",
    publicId,
    fileName: "a.png",
    fileSize: 10,
    format: "png",
  });
}

describe("soft deleting tasks", () => {
  it("hides trashed tasks from active queries but keeps related data", async () => {
    const { alice, workspace, project } = await seed();
    const label = await Label.create({
      workspaceId: workspace._id,
      name: "Bug",
      color: "#ef4444",
      createdBy: alice._id,
    });
    const task = await makeTask(project, alice, {
      title: "Important task",
      assigneeId: alice._id,
    });
    await task.updateOne({
      labels: [label._id],
      dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
    });
    await addTaskRelatedData(task._id, workspace._id, project._id, alice._id);

    actAs(alice);
    const result = await deleteTask("ws-a", task._id.toString());
    expect(result.success).toBe(true);

    const stored = await Task.findById(task._id).lean();
    expect(stored?.deletedAt).toBeInstanceOf(Date);
    expect(await Comment.countDocuments({ taskId: task._id })).toBe(1);
    expect(await Activity.countDocuments({ taskId: task._id })).toBe(1);
    expect(await Attachment.countDocuments({ taskId: task._id })).toBe(1);
    expect(deleteFile).not.toHaveBeenCalled();

    expect(await getTasksByProject(project._id.toString())).toEqual([]);
    expect(await getTaskById(task._id.toString())).toBeNull();
    expect(
      await getMyTasksForWorkspace(
        workspace._id.toString(),
        alice._id.toString(),
      ),
    ).toEqual([]);
    expect(await getWorkspaceAIContext(workspace._id.toString())).toMatchObject(
      {
        tasks: [],
        aggregates: { totalTasks: 0 },
      },
    );
    expect(await getDashboardStats(workspace._id.toString())).toMatchObject({
      totalTasks: 0,
      overdueTasks: 0,
    });

    const stats = await getTaskStatsByWorkspace(workspace._id.toString());
    expect(stats.byStatus.todo).toBe(0);

    const search = await searchWorkspace(
      workspace._id.toString(),
      "Important task",
    );
    expect(search.tasks).toEqual([]);

    const labels = await getLabelsByWorkspace(workspace._id.toString());
    expect(labels[0].taskCount).toBe(0);

    const activity = await getWorkspaceActivity(workspace._id.toString());
    expect(activity.items).toEqual([]);
    expect(await getRecentActivity(workspace._id.toString())).toEqual([]);

    expect(
      await getProjectAnalytics(
        project._id.toString(),
        workspace._id.toString(),
      ),
    ).toMatchObject({ total: 0 });

    expect(
      await updateTask("ws-a", task._id.toString(), { title: "Changed" }),
    ).toEqual({ success: false, error: "Resource not found" });
    expect(
      await addComment("ws-a", task._id.toString(), { content: "hello" }),
    ).toEqual({ success: false, error: "Resource not found" });

    const restored = await restoreTask("ws-a", task._id.toString());
    expect(restored.success).toBe(true);

    const visible = await getTasksByProject(project._id.toString());
    expect(visible).toHaveLength(1);
    expect(visible[0].title).toBe("Important task");
    expect(visible[0].labels).toHaveLength(1);
    expect(await getTaskById(task._id.toString())).not.toBeNull();
    expect((await getDashboardStats(workspace._id.toString())).totalTasks).toBe(
      1,
    );
    const restoredActivity = await getWorkspaceActivity(
      workspace._id.toString(),
    );
    expect(restoredActivity.items).toHaveLength(1);
  });

  it("excludes trashed tasks from due date reminders", async () => {
    const { alice, workspace, project } = await seed();
    const task = await makeTask(project, alice, {
      assigneeId: alice._id,
    });
    await task.updateOne({
      dueDate: new Date(Date.now() + 60 * 60 * 1000),
    });

    actAs(alice);
    await deleteTask("ws-a", task._id.toString());
    await checkDueDateReminders(workspace._id.toString(), "ws-a");

    expect(
      await Notification.countDocuments({ workspaceId: workspace._id }),
    ).toBe(0);
  });

  it("supports bulk restore after a bulk move to Trash", async () => {
    const { alice, project } = await seed();
    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    actAs(alice);
    const deleted = await bulkDeleteTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
    });
    expect(deleted.success).toBe(true);
    expect(await getTasksByProject(project._id.toString())).toEqual([]);

    const restored = await bulkRestoreTasks("ws-a", {
      taskIds: [taskA._id.toString(), taskB._id.toString()],
    });
    expect(restored.success).toBe(true);
    expect(await getTasksByProject(project._id.toString())).toHaveLength(2);
  });

  it("permanently deletes a trashed task and cascades related data", async () => {
    const { alice, workspace, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });
    await addTaskRelatedData(task._id, workspace._id, project._id, alice._id);

    actAs(alice);
    await deleteTask("ws-a", task._id.toString());

    const result = await permanentlyDeleteTask("ws-a", task._id.toString());
    expect(result.success).toBe(true);
    expect(await Task.exists({ _id: task._id })).toBeNull();
    expect(await Comment.countDocuments({ taskId: task._id })).toBe(0);
    expect(await Activity.countDocuments({ taskId: task._id })).toBe(0);
    expect(await Attachment.countDocuments({ taskId: task._id })).toBe(0);
    expect(deleteFile).toHaveBeenCalledWith("pub-1", "image");

    const activeTask = await makeTask(project, alice, { title: "Task B" });
    const activeResult = await permanentlyDeleteTask(
      "ws-a",
      activeTask._id.toString(),
    );
    expect(activeResult.success).toBe(false);
    expect(await Task.exists({ _id: activeTask._id })).not.toBeNull();
  });
});

describe("soft deleting projects", () => {
  it("hides the project and its tasks, then restores both", async () => {
    const { alice, workspace, project } = await seed();
    const taskA = await makeTask(project, alice, {
      title: "Task A",
      assigneeId: alice._id,
    });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    actAs(alice);
    const result = await deleteProject("ws-a", project._id.toString());
    expect(result.success).toBe(true);

    expect(await getProjectsByWorkspace(workspace._id.toString())).toEqual([]);
    expect(await getProjectById(project._id.toString())).toBeNull();
    expect(await getProjectsForNav(workspace._id.toString())).toEqual([]);
    expect(await getTasksByProject(project._id.toString())).toEqual([]);
    expect(await getTaskById(taskA._id.toString())).toBeNull();
    expect(await getDashboardStats(workspace._id.toString())).toMatchObject({
      totalProjects: 0,
      totalTasks: 0,
    });
    expect(
      (await searchWorkspace(workspace._id.toString(), "Project A")).projects,
    ).toEqual([]);

    const trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.projects).toHaveLength(1);
    expect(trash.projects[0]).toMatchObject({
      _id: project._id.toString(),
      name: "Project A",
      taskCount: 2,
    });
    expect(trash.tasks).toHaveLength(2);
    expect(trash.tasks.every((task) => task.deletedWithProject)).toBe(true);

    const restored = await restoreProject("ws-a", project._id.toString());
    expect(restored.success).toBe(true);
    expect(await getProjectById(project._id.toString())).not.toBeNull();
    expect(await getTasksByProject(project._id.toString())).toHaveLength(2);
    const storedTask = await Task.findById(taskB._id).lean();
    expect(storedTask?.deletedAt).toBeNull();
    expect(storedTask?.deletedWithProject).toBeNull();
  });

  it("keeps independently trashed tasks in Trash when a project is restored", async () => {
    const { alice, workspace, project } = await seed();
    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    actAs(alice);
    await deleteTask("ws-a", taskB._id.toString());
    await deleteProject("ws-a", project._id.toString());
    await restoreProject("ws-a", project._id.toString());

    const visible = await getTasksByProject(project._id.toString());
    expect(visible.map((task) => task._id)).toEqual([taskA._id.toString()]);
    expect(
      await Task.exists({ _id: taskB._id, deletedAt: { $ne: null } }),
    ).not.toBeNull();
    const trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.tasks.map((task) => task._id)).toEqual([taskB._id.toString()]);
  });

  it("restoring a task from a trashed project restores the project too", async () => {
    const { alice, project } = await seed();
    const taskA = await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, { title: "Task B" });

    actAs(alice);
    await deleteProject("ws-a", project._id.toString());

    const restored = await restoreTask("ws-a", taskA._id.toString());
    expect(restored.success).toBe(true);
    expect(await getProjectById(project._id.toString())).not.toBeNull();
    expect(await getTasksByProject(project._id.toString())).toHaveLength(2);
    expect(
      await Task.exists({ _id: taskB._id, deletedAt: null }),
    ).not.toBeNull();
  });

  it("permanently deletes a trashed project with its tasks and related data", async () => {
    const { alice, workspace, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });
    await addTaskRelatedData(task._id, workspace._id, project._id, alice._id);

    actAs(alice);
    await deleteProject("ws-a", project._id.toString());

    const result = await permanentlyDeleteProject(
      "ws-a",
      project._id.toString(),
    );
    expect(result.success).toBe(true);
    expect(await Project.exists({ _id: project._id })).toBeNull();
    expect(await Task.exists({ _id: task._id })).toBeNull();
    expect(await Comment.countDocuments({ taskId: task._id })).toBe(0);
    expect(await Activity.countDocuments({ taskId: task._id })).toBe(0);
    expect(await Attachment.countDocuments({ taskId: task._id })).toBe(0);
    expect(deleteFile).toHaveBeenCalled();
  });
});

describe("emptyTrash", () => {
  it("permanently deletes only trashed items in the workspace", async () => {
    const { alice, workspace, project } = await seed();
    const activeTask = await makeTask(project, alice, { title: "Active task" });
    const trashedTask = await makeTask(project, alice, {
      title: "Trashed task",
    });
    await addTaskRelatedData(
      trashedTask._id,
      workspace._id,
      project._id,
      alice._id,
    );

    const secondProject = await makeProject(workspace, alice, "Project B");
    const secondTask = await makeTask(secondProject, alice, {
      title: "Project B task",
    });

    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const otherProject = await makeProject(otherWorkspace, bob, "Project C");
    const otherTask = await makeTask(otherProject, bob, { title: "Other" });
    actAs(bob);
    await deleteTask("ws-b", otherTask._id.toString());
    await deleteProject("ws-b", otherProject._id.toString());

    actAs(alice);
    await deleteTask("ws-a", trashedTask._id.toString());
    await deleteProject("ws-a", secondProject._id.toString());

    const trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.tasks).toHaveLength(2);
    expect(trash.projects).toHaveLength(1);

    const result = await emptyTrash("ws-a");
    expect(result.success).toBe(true);

    expect(await Task.exists({ _id: activeTask._id })).not.toBeNull();
    expect(await Task.exists({ _id: trashedTask._id })).toBeNull();
    expect(await Project.exists({ _id: project._id })).not.toBeNull();
    expect(await Project.exists({ _id: secondProject._id })).toBeNull();
    expect(await Task.exists({ _id: secondTask._id })).toBeNull();
    expect(await Comment.countDocuments({ taskId: trashedTask._id })).toBe(0);
    expect(await Attachment.countDocuments({ taskId: trashedTask._id })).toBe(
      0,
    );

    expect(await getTrashForWorkspace(workspace._id.toString())).toEqual({
      tasks: [],
      projects: [],
    });

    expect(await Task.exists({ _id: otherTask._id })).not.toBeNull();
    expect(await Project.exists({ _id: otherProject._id })).not.toBeNull();
  });

  it("rejects members", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    await deleteTask("ws-a", task._id.toString());

    actAs(bob);
    const result = await emptyTrash("ws-a");
    expect(result).toEqual({
      success: false,
      error: "You do not have permission to do this",
    });
    expect(await Task.exists({ _id: task._id })).not.toBeNull();
  });
});

describe("trash permissions and tenant isolation", () => {
  it("rejects members from restoring or permanently deleting trashed items", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    await deleteTask("ws-a", task._id.toString());
    await deleteProject("ws-a", project._id.toString());

    actAs(bob);
    expect((await restoreTask("ws-a", task._id.toString())).success).toBe(
      false,
    );
    expect(
      (await permanentlyDeleteTask("ws-a", task._id.toString())).success,
    ).toBe(false);
    expect((await restoreProject("ws-a", project._id.toString())).success).toBe(
      false,
    );
    expect(
      (await permanentlyDeleteProject("ws-a", project._id.toString())).success,
    ).toBe(false);

    expect(await Task.exists({ _id: task._id })).not.toBeNull();
    expect(await Project.exists({ _id: project._id })).not.toBeNull();
  });

  it("cannot restore or permanently delete another workspace's trashed items", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    await deleteTask("ws-a", task._id.toString());
    await deleteProject("ws-a", project._id.toString());

    const bob = await makeUser("Bob");
    await makeWorkspace("ws-b", bob);
    actAs(bob);

    expect((await restoreTask("ws-b", task._id.toString())).success).toBe(
      false,
    );
    expect(
      (await permanentlyDeleteTask("ws-b", task._id.toString())).success,
    ).toBe(false);
    expect((await restoreProject("ws-b", project._id.toString())).success).toBe(
      false,
    );
    expect(
      (await permanentlyDeleteProject("ws-b", project._id.toString())).success,
    ).toBe(false);

    expect(
      await Task.exists({ _id: task._id, deletedAt: { $ne: null } }),
    ).not.toBeNull();
    expect(
      await Project.exists({ _id: project._id, deletedAt: { $ne: null } }),
    ).not.toBeNull();
  });
});

describe("getTrashForWorkspace", () => {
  it("returns trashed projects and tasks with project metadata", async () => {
    const { alice, workspace, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    await deleteTask("ws-a", task._id.toString());
    const trash = await getTrashForWorkspace(workspace._id.toString());

    expect(trash.projects).toEqual([]);
    expect(trash.tasks).toHaveLength(1);
    expect(trash.tasks[0]).toMatchObject({
      _id: task._id.toString(),
      title: "Task A",
      projectId: project._id.toString(),
      projectName: "Project A",
      deletedWithProject: false,
    });
    expect(typeof trash.tasks[0].deletedAt).toBe("string");
  });

  it("returns empty lists for malformed workspace ids", async () => {
    expect(await getTrashForWorkspace("not-an-id")).toEqual({
      tasks: [],
      projects: [],
    });
  });
});
