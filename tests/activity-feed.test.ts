import { beforeEach, describe, expect, it } from "vitest";
import { getWorkspaceActivity } from "@/lib/dal/activity";
import { updateTask } from "@/actions/task";
import {
  inviteMember,
  removeMember,
  updateMemberRole,
  acceptInvitation,
} from "@/actions/members";
import { addComment } from "@/actions/comment";
import Invitation from "@/models/Invitation";
import {
  Activity,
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

describe("getWorkspaceActivity", () => {
  it("returns activities newest first and pages with a cursor", async () => {
    const { alice, workspace } = await seed();

    for (let i = 0; i < 5; i++) {
      await Activity.create({
        workspaceId: workspace._id,
        userId: alice._id,
        action: `action_${i}`,
        metadata: {},
      });
    }

    const page1 = await getWorkspaceActivity(workspace._id.toString(), {
      limit: 2,
    });
    expect(page1.items).toHaveLength(2);
    expect(page1.items[0].action).toBe("action_4");
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await getWorkspaceActivity(workspace._id.toString(), {
      cursor: page1.nextCursor!,
      limit: 2,
    });
    expect(page2.items.map((i) => i.action)).toEqual(["action_2", "action_1"]);
    expect(page2.nextCursor).not.toBeNull();

    const page3 = await getWorkspaceActivity(workspace._id.toString(), {
      cursor: page2.nextCursor!,
      limit: 2,
    });
    expect(page3.items.map((i) => i.action)).toEqual(["action_0"]);
    expect(page3.nextCursor).toBeNull();

    const all = [...page1.items, ...page2.items, ...page3.items];
    expect(new Set(all.map((i) => i._id)).size).toBe(5);
  });

  it("never leaks activities from another workspace (tenant isolation)", async () => {
    const { alice, workspace } = await seed();
    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);

    await Activity.create({
      workspaceId: workspace._id,
      userId: alice._id,
      action: "a_event",
      metadata: {},
    });
    await Activity.create({
      workspaceId: otherWorkspace._id,
      userId: bob._id,
      action: "b_event",
      metadata: {},
    });

    const result = await getWorkspaceActivity(workspace._id.toString());

    expect(result.items).toHaveLength(1);
    expect(result.items[0].action).toBe("a_event");
  });

  it("maps project names and task links for task-scoped events", async () => {
    const { alice, workspace, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });

    await Activity.create({
      workspaceId: workspace._id,
      projectId: project._id,
      taskId: task._id,
      userId: alice._id,
      action: "task_created",
      metadata: { taskTitle: "Task A" },
    });

    const result = await getWorkspaceActivity(workspace._id.toString());

    expect(result.items[0].projectName).toBe("Project A");
    expect(result.items[0].taskId).toBe(task._id.toString());
    expect(result.items[0].user.name).toBe("Alice");
  });
});

describe("task activity logging", () => {
  it("logs task_assigned when the assignee changes", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      assigneeId: bob._id.toString(),
    });
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "task_assigned",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.metadata).toMatchObject({
      taskTitle: "Task A",
      assigneeName: "Bob",
    });
  });

  it("does not log task_assigned when the assignee does not change", async () => {
    const { alice, workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const task = await makeTask(project, alice, {
      title: "Task A",
      assigneeId: bob._id,
    });

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      title: "Task A renamed",
    });
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "task_assigned",
    }).lean();
    expect(activity).toBeNull();
  });

  it("includes the task title in status change logs", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    const result = await updateTask("ws-a", task._id.toString(), {
      status: "in-progress",
    });
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "task_status_changed",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.metadata).toMatchObject({
      taskTitle: "Task A",
      from: "todo",
      to: "in-progress",
    });
  });

  it("logs comment_added with the task title", async () => {
    const { alice, project } = await seed();
    const task = await makeTask(project, alice, { title: "Task A" });

    actAs(alice);
    const result = await addComment("ws-a", task._id.toString(), {
      content: "hello",
    });
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "comment_added",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.metadata).toMatchObject({ taskTitle: "Task A" });
    expect(activity!.taskId?.toString()).toBe(task._id.toString());
  });
});

describe("member activity logging", () => {
  it("logs invitation_sent when an invitation is created", async () => {
    const { alice } = await seed();

    actAs(alice);
    const result = await inviteMember("ws-a", {
      email: "carol@test.dev",
      role: "member",
    });
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "invitation_sent",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.metadata).toMatchObject({
      email: "carol@test.dev",
      role: "member",
    });
    expect(activity!.userId.toString()).toBe(alice._id.toString());
  });

  it("logs member_joined when an invitation is accepted", async () => {
    const { alice, workspace } = await seed();
    const bob = await makeUser("Bob");

    await Invitation.create({
      workspaceId: workspace._id,
      email: "bob@test.dev",
      role: "member",
      token: "test-join-token",
      invitedBy: alice._id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    actAs(bob);
    const result = await acceptInvitation("test-join-token");
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "member_joined",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.userId.toString()).toBe(bob._id.toString());
    expect(activity!.workspaceId.toString()).toBe(workspace._id.toString());
  });

  it("logs member_removed with the member name", async () => {
    const { alice, workspace } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    const result = await removeMember("ws-a", bob._id.toString());
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "member_removed",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.metadata).toMatchObject({ memberName: "Bob" });
  });

  it("logs member_role_changed with from and to roles", async () => {
    const { alice, workspace } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(alice);
    const result = await updateMemberRole("ws-a", bob._id.toString(), "admin");
    expect(result.success).toBe(true);

    const activity = await Activity.findOne({
      action: "member_role_changed",
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity!.metadata).toMatchObject({
      memberName: "Bob",
      from: "member",
      to: "admin",
    });
  });
});
