import { beforeEach, describe, expect, it } from "vitest";
import { proposeActionSchema } from "@/lib/validations/ai";
import { resolveActionDisplay, STATUS_LABELS } from "@/lib/copilot-actions";
import { getWorkspaceAIContext } from "@/lib/ai-context";
import { buildCopilotSystemPrompt } from "@/lib/ai-prompts";
import type { WorkspaceAIContext } from "@/lib/ai-context";
import {
  addMember,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

const FAKE_CONTEXT: WorkspaceAIContext = {
  projects: [
    {
      _id: "aaaaaaaaaaaaaaaaaaaaaaaa",
      name: "Project A",
      status: "active",
      taskCount: 1,
      completedCount: 0,
    },
  ],
  tasks: [
    {
      _id: "bbbbbbbbbbbbbbbbbbbbbbbb",
      projectId: "aaaaaaaaaaaaaaaaaaaaaaaa",
      title: "Fix login",
      status: "todo",
      priority: "high",
      projectName: "Project A",
    },
  ],
  members: [
    {
      _id: "cccccccccccccccccccccccc",
      name: "Alice",
      role: "owner",
    },
  ],
  aggregates: { totalTasks: 1, overdueTasks: 0, byStatus: { todo: 1 } },
};

const TASK_ID = "bbbbbbbbbbbbbbbbbbbbbbbb";
const PROJECT_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";
const MEMBER_ID = "cccccccccccccccccccccccc";

describe("proposeActionSchema", () => {
  it("accepts the three allowed proposal types", () => {
    const status = proposeActionSchema.safeParse({
      type: "task_status",
      taskId: TASK_ID,
      status: "done",
    });
    const assign = proposeActionSchema.safeParse({
      type: "task_assign",
      taskId: TASK_ID,
      assigneeId: MEMBER_ID,
    });
    const create = proposeActionSchema.safeParse({
      type: "task_create",
      projectId: PROJECT_ID,
      title: "New task",
      description: "Optional",
      priority: "high",
    });

    expect(status.success).toBe(true);
    expect(assign.success).toBe(true);
    expect(create.success).toBe(true);
  });

  it("rejects delete proposals (not an allowed type)", () => {
    const result = proposeActionSchema.safeParse({
      type: "task_delete",
      taskId: TASK_ID,
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid IDs and missing fields", () => {
    const badId = proposeActionSchema.safeParse({
      type: "task_status",
      taskId: "not-an-id",
      status: "done",
    });
    const missingStatus = proposeActionSchema.safeParse({
      type: "task_status",
      taskId: TASK_ID,
    });
    const badPriority = proposeActionSchema.safeParse({
      type: "task_create",
      projectId: PROJECT_ID,
      title: "X",
      priority: "whatever",
    });

    expect(badId.success).toBe(false);
    expect(missingStatus.success).toBe(false);
    expect(badPriority.success).toBe(false);
  });
});

describe("resolveActionDisplay", () => {
  it("resolves task_status display from context", () => {
    const display = resolveActionDisplay(
      { type: "task_status", taskId: TASK_ID, status: "done" },
      FAKE_CONTEXT,
    );

    expect(display).toMatchObject({
      taskTitle: "Fix login",
      projectName: "Project A",
      statusLabel: STATUS_LABELS.done,
    });
  });

  it("resolves task_assign display with assignee name", () => {
    const display = resolveActionDisplay(
      { type: "task_assign", taskId: TASK_ID, assigneeId: MEMBER_ID },
      FAKE_CONTEXT,
    );

    expect(display).toMatchObject({
      taskTitle: "Fix login",
      assigneeName: "Alice",
    });
  });

  it("resolves task_create display with project name", () => {
    const display = resolveActionDisplay(
      { type: "task_create", projectId: PROJECT_ID, title: "New" },
      FAKE_CONTEXT,
    );

    expect(display.projectName).toBe("Project A");
    expect(display.taskTitle).toBeUndefined();
  });

  it("returns generic display for unknown IDs", () => {
    const display = resolveActionDisplay(
      {
        type: "task_status",
        taskId: "dddddddddddddddddddddddd",
        status: "done",
      },
      FAKE_CONTEXT,
    );

    expect(display.taskTitle).toBeUndefined();
    expect(display.statusLabel).toBe(STATUS_LABELS.done);
  });
});

describe("copilot context IDs", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("includes IDs in context and prompt for proposals", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const project = await makeProject(workspace, alice, "Project A");
    const task = await makeTask(project, alice, { title: "Fix login" });
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const context = await getWorkspaceAIContext(workspace._id.toString());

    expect(context.tasks[0]._id).toBe(task._id.toString());
    expect(context.tasks[0].projectId).toBe(project._id.toString());
    expect(context.projects[0]._id).toBe(project._id.toString());
    expect(context.members.find((m) => m.name === "Bob")?._id).toBe(
      bob._id.toString(),
    );

    const prompt = buildCopilotSystemPrompt(context);
    expect(prompt).toContain(`id: ${task._id.toString()}`);
    expect(prompt).toContain(`id: ${project._id.toString()}`);
    expect(prompt).toContain(`id: ${bob._id.toString()}`);
    expect(prompt).toContain("proposeAction");
  });
});
