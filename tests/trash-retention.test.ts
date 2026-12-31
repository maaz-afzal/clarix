import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { updateWorkspace } from "@/actions/workspace";
import { deleteTask } from "@/actions/task";
import { deleteProject } from "@/actions/project";
import { restoreAllTrash } from "@/actions/trash";
import { getTrashForWorkspace } from "@/lib/dal/trash";
import {
  getWorkspaceBySlug,
  getWorkspaceMembership,
} from "@/lib/dal/workspace";
import {
  purgeExpiredTrashForAllWorkspaces,
  purgeExpiredTrashForWorkspace,
} from "@/lib/trash-purge";
import {
  DEFAULT_TRASH_RETENTION_DAYS,
  getTrashExpiresAt,
  getTrashRetentionCutoff,
  normalizeTrashRetentionDays,
} from "@/lib/trash-retention";
import { deleteFile } from "@/lib/cloudinary";
import Workspace from "@/models/Workspace";
import { GET as trashCronGET } from "@/app/api/cron/trash/route";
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

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(async () => {
  await resetDb();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function seed() {
  const alice = await makeUser("Alice");
  const workspace = await makeWorkspace("ws-a", alice);
  const project = await makeProject(workspace, alice, "Project A");
  return { alice, workspace, project };
}

async function addTaskRelatedData(
  taskId: import("mongoose").Types.ObjectId,
  workspaceId: import("mongoose").Types.ObjectId,
  projectId: import("mongoose").Types.ObjectId,
  userId: import("mongoose").Types.ObjectId,
  publicId: string,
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
    url: `https://example.test/${publicId}.png`,
    publicId,
    fileName: `${publicId}.png`,
    fileSize: 10,
    format: "png",
  });
}

describe("trash retention settings", () => {
  it("defaults new workspaces to 30 days and normalizes legacy workspaces", async () => {
    const { workspace, alice } = await seed();

    expect(
      (await getWorkspaceBySlug("ws-a"))?.trashRetentionDays,
    ).toBe(DEFAULT_TRASH_RETENTION_DAYS);
    expect(
      (
        await getWorkspaceMembership("ws-a", alice._id.toString())
      )?.trashRetentionDays,
    ).toBe(DEFAULT_TRASH_RETENTION_DAYS);

    await Workspace.collection.updateOne(
      { _id: workspace._id },
      { $unset: { trashRetentionDays: "" } },
    );

    expect(
      (await getWorkspaceBySlug("ws-a"))?.trashRetentionDays,
    ).toBe(DEFAULT_TRASH_RETENTION_DAYS);
    expect(normalizeTrashRetentionDays("invalid")).toBe(
      DEFAULT_TRASH_RETENTION_DAYS,
    );
  });

  it("updates and validates retention policy with permissions", async () => {
    const { workspace, alice } = await seed();
    const admin = await makeUser("Admin");
    const member = await makeUser("Member");
    await addMember(workspace, admin, "admin");
    await addMember(workspace, member, "member");

    actAs(alice);
    expect(
      (await updateWorkspace("ws-a", { trashRetentionDays: 7 })).success,
    ).toBe(true);
    expect(
      (await Workspace.findById(workspace._id).lean())?.trashRetentionDays,
    ).toBe(7);

    expect(
      (
        await updateWorkspace("ws-a", {
          trashRetentionDays: 5 as never,
        })
      ).success,
    ).toBe(false);
    expect(
      (await Workspace.findById(workspace._id).lean())?.trashRetentionDays,
    ).toBe(7);

    actAs(admin);
    expect(
      (await updateWorkspace("ws-a", { trashRetentionDays: 0 })).success,
    ).toBe(true);
    expect(
      (await Workspace.findById(workspace._id).lean())?.trashRetentionDays,
    ).toBe(0);

    actAs(member);
    const denied = await updateWorkspace("ws-a", { trashRetentionDays: 60 });
    expect(denied.success).toBe(false);
    expect(
      (await Workspace.findById(workspace._id).lean())?.trashRetentionDays,
    ).toBe(0);
  });

  it("computes visible expiry dates from deletedAt and current policy", async () => {
    const { workspace, project, alice } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });
    const deletedAt = new Date("2026-01-01T00:00:00.000Z");

    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { trashRetentionDays: 7 } },
    );
    await Task.updateOne({ _id: task._id }, { $set: { deletedAt } });

    let trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.tasks[0].expiresAt).toBe(
      new Date(deletedAt.getTime() + 7 * DAY_MS).toISOString(),
    );

    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { trashRetentionDays: 0 } },
    );
    trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.tasks[0].expiresAt).toBeNull();

    await Workspace.collection.updateOne(
      { _id: workspace._id },
      { $unset: { trashRetentionDays: "" } },
    );
    trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.tasks[0].expiresAt).toBe(
      new Date(deletedAt.getTime() + 30 * DAY_MS).toISOString(),
    );
    expect(getTrashExpiresAt(deletedAt, 0)).toBeNull();
    expect(getTrashRetentionCutoff(0)).toBeNull();
  });
});

describe("purgeExpiredTrashForWorkspace", () => {
  it("purges expired tasks and projects with related data while keeping recent and active items", async () => {
    const { alice, workspace, project } = await seed();
    const now = new Date("2026-02-01T12:00:00.000Z");
    const expiredAt = new Date(now.getTime() - 8 * DAY_MS);
    const recentAt = new Date(now.getTime() - 2 * DAY_MS);

    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { trashRetentionDays: 7 } },
    );

    const activeTask = await makeTask(project, alice, { title: "Active" });
    const recentTask = await makeTask(project, alice, { title: "Recent" });
    const expiredTask = await makeTask(project, alice, { title: "Expired" });
    await Task.updateOne(
      { _id: recentTask._id },
      { $set: { deletedAt: recentAt } },
    );
    await Task.updateOne(
      { _id: expiredTask._id },
      { $set: { deletedAt: expiredAt } },
    );
    await addTaskRelatedData(
      expiredTask._id,
      workspace._id,
      project._id,
      alice._id,
      "expired-task",
    );

    const expiredProject = await makeProject(workspace, alice, "Expired Project");
    const expiredProjectTask = await makeTask(expiredProject, alice, {
      title: "Expired project task",
    });
    await Project.updateOne(
      { _id: expiredProject._id },
      { $set: { deletedAt: expiredAt } },
    );
    await Task.updateOne(
      { _id: expiredProjectTask._id },
      {
        $set: { deletedAt: expiredAt, deletedWithProject: expiredProject._id },
      },
    );
    await addTaskRelatedData(
      expiredProjectTask._id,
      workspace._id,
      expiredProject._id,
      alice._id,
      "expired-project-task",
    );

    const recentProject = await makeProject(workspace, alice, "Recent Project");
    const recentProjectTask = await makeTask(recentProject, alice, {
      title: "Recent project task",
    });
    await Project.updateOne(
      { _id: recentProject._id },
      { $set: { deletedAt: recentAt } },
    );
    await Task.updateOne(
      { _id: recentProjectTask._id },
      {
        $set: { deletedAt: recentAt, deletedWithProject: recentProject._id },
      },
    );

    const result = await purgeExpiredTrashForWorkspace(
      workspace._id.toString(),
      now,
    );
    expect(result).toEqual({ projects: 1, tasks: 2 });

    expect(await Task.exists({ _id: activeTask._id })).not.toBeNull();
    expect(await Task.exists({ _id: recentTask._id })).not.toBeNull();
    expect(await Task.exists({ _id: expiredTask._id })).toBeNull();
    expect(await Task.exists({ _id: expiredProjectTask._id })).toBeNull();
    expect(await Project.exists({ _id: expiredProject._id })).toBeNull();
    expect(await Project.exists({ _id: recentProject._id })).not.toBeNull();
    expect(
      await Task.exists({ _id: recentProjectTask._id }),
    ).not.toBeNull();

    expect(await Comment.countDocuments({ taskId: expiredTask._id })).toBe(0);
    expect(await Activity.countDocuments({ taskId: expiredTask._id })).toBe(0);
    expect(await Attachment.countDocuments({ taskId: expiredTask._id })).toBe(0);
    expect(
      await Comment.countDocuments({ taskId: expiredProjectTask._id }),
    ).toBe(0);
    expect(deleteFile).toHaveBeenCalledWith("expired-task", "image");
    expect(deleteFile).toHaveBeenCalledWith("expired-project-task", "image");

    const trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.projects.map((item) => item._id)).toEqual([
      recentProject._id.toString(),
    ]);
    expect(trash.tasks.map((item) => item._id).sort()).toEqual(
      [recentTask._id.toString(), recentProjectTask._id.toString()].sort(),
    );
  });

  it("treats the cutoff as inclusive and handles malformed or missing workspaces", async () => {
    const { alice, workspace, project } = await seed();
    const now = new Date("2026-02-01T12:00:00.000Z");
    await Workspace.updateOne(
      { _id: workspace._id },
      { $set: { trashRetentionDays: 7 } },
    );

    const atCutoff = await makeTask(project, alice, { title: "At cutoff" });
    const justInside = await makeTask(project, alice, { title: "Just inside" });
    await Task.updateOne(
      { _id: atCutoff._id },
      { $set: { deletedAt: new Date(now.getTime() - 7 * DAY_MS) } },
    );
    await Task.updateOne(
      { _id: justInside._id },
      {
        $set: {
          deletedAt: new Date(now.getTime() - 7 * DAY_MS + 1),
        },
      },
    );

    const result = await purgeExpiredTrashForWorkspace(
      workspace._id.toString(),
      now,
    );
    expect(result).toEqual({ projects: 0, tasks: 1 });
    expect(await Task.exists({ _id: atCutoff._id })).toBeNull();
    expect(await Task.exists({ _id: justInside._id })).not.toBeNull();

    expect(await purgeExpiredTrashForWorkspace("not-an-id", now)).toEqual({
      projects: 0,
      tasks: 0,
    });
    expect(
      await purgeExpiredTrashForWorkspace(
        "000000000000000000000000",
        now,
      ),
    ).toEqual({ projects: 0, tasks: 0 });
  });

  it("purges newly expired items when retention is shortened", async () => {
    const { alice, project } = await seed();
    const oldTrashedTask = await makeTask(project, alice, {
      title: "Old trashed task",
    });
    const activeTask = await makeTask(project, alice, { title: "Active task" });
    await Task.updateOne(
      { _id: oldTrashedTask._id },
      { $set: { deletedAt: new Date(Date.now() - 10 * DAY_MS) } },
    );

    actAs(alice);
    expect(
      (await updateWorkspace("ws-a", { trashRetentionDays: 7 })).success,
    ).toBe(true);
    expect(await Task.exists({ _id: oldTrashedTask._id })).toBeNull();
    expect(await Task.exists({ _id: activeTask._id })).not.toBeNull();
    expect(await Task.exists({ _id: activeTask._id, deletedAt: null })).not.toBeNull();
  });
});

describe("purgeExpiredTrashForAllWorkspaces", () => {
  it("respects each workspace policy and leaves Never and longer retentions untouched", async () => {
    const now = new Date("2026-02-01T12:00:00.000Z");
    const oldDate = new Date(now.getTime() - 8 * DAY_MS);

    const alice = await makeUser("Alice");
    const wsA = await makeWorkspace("ws-a", alice);
    const projectA = await makeProject(wsA, alice, "Project A");
    const oldTaskA = await makeTask(projectA, alice, { title: "Old A" });
    const freshTaskA = await makeTask(projectA, alice, { title: "Fresh A" });
    await Task.updateOne({ _id: oldTaskA._id }, { $set: { deletedAt: oldDate } });
    await Task.updateOne(
      { _id: freshTaskA._id },
      { $set: { deletedAt: now } },
    );
    await Workspace.updateOne(
      { _id: wsA._id },
      { $set: { trashRetentionDays: 7 } },
    );

    const bob = await makeUser("Bob");
    const wsB = await makeWorkspace("ws-b", bob);
    const projectB = await makeProject(wsB, bob, "Project B");
    const oldTaskB = await makeTask(projectB, bob, { title: "Old B" });
    await Task.updateOne({ _id: oldTaskB._id }, { $set: { deletedAt: oldDate } });
    await Workspace.updateOne(
      { _id: wsB._id },
      { $set: { trashRetentionDays: 0 } },
    );

    const carol = await makeUser("Carol");
    const wsC = await makeWorkspace("ws-c", carol);
    const projectC = await makeProject(wsC, carol, "Project C");
    const taskC = await makeTask(projectC, carol, { title: "Old C" });
    await Task.updateOne({ _id: taskC._id }, { $set: { deletedAt: oldDate } });
    await Workspace.updateOne(
      { _id: wsC._id },
      { $set: { trashRetentionDays: 30 } },
    );

    const summary = await purgeExpiredTrashForAllWorkspaces(now);
    expect(summary).toEqual({ workspaces: 2, projects: 0, tasks: 1 });
    expect(await Task.exists({ _id: oldTaskA._id })).toBeNull();
    expect(await Task.exists({ _id: freshTaskA._id })).not.toBeNull();
    expect(await Task.exists({ _id: oldTaskB._id })).not.toBeNull();
    expect(await Task.exists({ _id: taskC._id })).not.toBeNull();
  });
});

describe("restoreAllTrash", () => {
  it("restores all projects and tasks in the workspace while skipping orphans and other workspaces", async () => {
    const { alice, workspace, project } = await seed();
    const activeTask = await makeTask(project, alice, { title: "Active trash" });

    const trashedProject = await makeProject(workspace, alice, "Trashed Project");
    const independentTask = await makeTask(trashedProject, alice, {
      title: "Independent trash",
    });
    const cascadeTask = await makeTask(trashedProject, alice, {
      title: "Cascade trash",
    });

    const orphanSource = await makeProject(workspace, alice, "Orphan Source");
    const orphanTask = await makeTask(orphanSource, alice, {
      title: "Orphan task",
    });

    actAs(alice);
    await deleteTask("ws-a", activeTask._id.toString());
    await deleteTask("ws-a", independentTask._id.toString());
    await deleteProject("ws-a", trashedProject._id.toString());
    await deleteTask("ws-a", orphanTask._id.toString());
    await Project.deleteOne({ _id: orphanSource._id });

    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const otherProject = await makeProject(otherWorkspace, bob, "Other Project");
    const otherTask = await makeTask(otherProject, bob, {
      title: "Other workspace task",
    });
    actAs(bob);
    await deleteTask("ws-b", otherTask._id.toString());

    actAs(alice);
    const result = await restoreAllTrash("ws-a");
    expect(result).toEqual({
      success: true,
      restoredProjects: 1,
      restoredTasks: 3,
    });

    expect(
      await Project.exists({ _id: trashedProject._id, deletedAt: null, status: "active" }),
    ).not.toBeNull();
    expect(
      await Task.exists({ _id: activeTask._id, deletedAt: null }),
    ).not.toBeNull();
    expect(
      await Task.exists({
        _id: independentTask._id,
        deletedAt: null,
        deletedWithProject: null,
      }),
    ).not.toBeNull();
    expect(
      await Task.exists({
        _id: cascadeTask._id,
        deletedAt: null,
        deletedWithProject: null,
      }),
    ).not.toBeNull();
    expect(
      await Task.exists({ _id: orphanTask._id, deletedAt: { $ne: null } }),
    ).not.toBeNull();
    expect(
      await Task.exists({ _id: otherTask._id, deletedAt: { $ne: null } }),
    ).not.toBeNull();

    const trash = await getTrashForWorkspace(workspace._id.toString());
    expect(trash.projects).toEqual([]);
    expect(trash.tasks.map((task) => task._id)).toEqual([
      orphanTask._id.toString(),
    ]);
  });

  it("rejects members and non-members", async () => {
    const { alice, workspace, project } = await seed();
    const member = await makeUser("Member");
    await addMember(workspace, member, "member");
    const task = await makeTask(project, alice, { title: "Task A" });
    actAs(alice);
    await deleteTask("ws-a", task._id.toString());

    actAs(member);
    const result = await restoreAllTrash("ws-a");
    expect(result).toEqual({
      success: false,
      error: "You do not have permission to do this",
    });
    expect(
      await Task.exists({ _id: task._id, deletedAt: { $ne: null } }),
    ).not.toBeNull();

    const outsider = await makeUser("Outsider");
    await makeWorkspace("ws-b", outsider);
    actAs(outsider);
    expect((await restoreAllTrash("ws-a")).success).toBe(false);
  });
});

describe("trash retention cron route", () => {
  it("rejects missing configuration or authorization and purges with a valid bearer secret", async () => {
    const { alice, workspace, project } = await seed();
    const oldTask = await makeTask(project, alice, { title: "Old task" });
    await Task.updateOne(
      { _id: oldTask._id },
      { $set: { deletedAt: new Date(Date.now() - 40 * DAY_MS) } },
    );

    vi.stubEnv("CRON_SECRET", "");
    const unconfigured = await trashCronGET(
      new NextRequest("http://localhost/api/cron/trash"),
    );
    expect(unconfigured.status).toBe(503);

    vi.stubEnv("CRON_SECRET", "cron-secret");
    const missingAuth = await trashCronGET(
      new NextRequest("http://localhost/api/cron/trash"),
    );
    expect(missingAuth.status).toBe(401);

    const wrongAuth = await trashCronGET(
      new NextRequest("http://localhost/api/cron/trash", {
        headers: { authorization: "Bearer wrong" },
      }),
    );
    expect(wrongAuth.status).toBe(401);
    expect(await Task.exists({ _id: oldTask._id })).not.toBeNull();

    const authorized = await trashCronGET(
      new NextRequest("http://localhost/api/cron/trash", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(authorized.status).toBe(200);
    expect(await authorized.json()).toEqual({
      success: true,
      workspaces: 1,
      projects: 0,
      tasks: 1,
    });
    expect(await Task.exists({ _id: oldTask._id })).toBeNull();
    expect(await Workspace.exists({ _id: workspace._id })).not.toBeNull();
  });
});
