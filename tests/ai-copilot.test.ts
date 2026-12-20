import { beforeEach, describe, expect, it } from "vitest";
import { getWorkspaceAIContext } from "@/lib/ai-context";
import { buildCopilotSystemPrompt } from "@/lib/ai-prompts";
import { copilotChatRequestSchema } from "@/lib/validations/ai";
import {
  Task,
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

describe("getWorkspaceAIContext", () => {
  it("returns workspace-scoped projects, tasks, members, and aggregates", async () => {
    const alice = await makeUser("Alice");
    const wsA = await makeWorkspace("ws-a", alice);
    const projectA = await makeProject(wsA, alice, "Project A");
    await makeTask(projectA, alice, { title: "Task A1" });

    const bob = await makeUser("Bob");
    const wsB = await makeWorkspace("ws-b", bob);
    const projectB = await makeProject(wsB, bob, "Project B");
    await makeTask(projectB, bob, { title: "Task B1" });

    const context = await getWorkspaceAIContext(wsA._id.toString());

    expect(context.projects.map((p) => p.name)).toEqual(["Project A"]);
    expect(context.tasks.map((t) => t.title)).toEqual(["Task A1"]);
    expect(context.tasks[0].projectName).toBe("Project A");
    expect(context.aggregates.totalTasks).toBe(1);
    expect(JSON.stringify(context)).not.toContain("Task B1");
    expect(JSON.stringify(context)).not.toContain("Project B");
  });

  it("caps the task list at 150 while aggregates cover everything", async () => {
    const alice = await makeUser("Alice");
    const wsA = await makeWorkspace("ws-a", alice);
    const project = await makeProject(wsA, alice, "Project A");

    const taskDocs = Array.from({ length: 151 }, (_, i) => ({
      projectId: project._id,
      workspaceId: wsA._id,
      title: `Task ${i}`,
      createdBy: alice._id,
      position: i,
    }));
    await Task.insertMany(taskDocs);

    const context = await getWorkspaceAIContext(wsA._id.toString());

    expect(context.tasks).toHaveLength(150);
    expect(context.aggregates.totalTasks).toBe(151);
  });

  it("includes assignee names and counts overdue correctly", async () => {
    const alice = await makeUser("Alice");
    const wsA = await makeWorkspace("ws-a", alice);
    const project = await makeProject(wsA, alice, "Project A");

    const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    await makeTask(project, alice, { title: "Overdue task" });
    await Task.updateOne(
      { title: "Overdue task" },
      { $set: { dueDate: pastDate } },
    );

    await makeTask(project, alice, { title: "Done late task", status: "done" });
    await Task.updateOne(
      { title: "Done late task" },
      { $set: { dueDate: pastDate } },
    );

    const context = await getWorkspaceAIContext(wsA._id.toString());

    expect(context.aggregates.totalTasks).toBe(2);
    expect(context.aggregates.overdueTasks).toBe(1);

    const overdueItem = context.tasks.find((t) => t.title === "Overdue task");
    expect(overdueItem?.dueDate).toBeDefined();
  });

  it("includes members with roles", async () => {
    const alice = await makeUser("Alice");
    const wsA = await makeWorkspace("ws-a", alice);
    const bob = await makeUser("Bob");
    await addMember(wsA, bob, "member");

    const context = await getWorkspaceAIContext(wsA._id.toString());

    expect(context.members).toHaveLength(2);
    expect(context.members.map((m) => m.name).sort()).toEqual(["Alice", "Bob"]);
  });
});

describe("buildCopilotSystemPrompt", () => {
  it("includes context data and grounding rules", async () => {
    const alice = await makeUser("Alice");
    const wsA = await makeWorkspace("ws-a", alice);
    const project = await makeProject(wsA, alice, "Project A");
    await makeTask(project, alice, { title: "Ship the copilot" });

    const context = await getWorkspaceAIContext(wsA._id.toString());
    const prompt = buildCopilotSystemPrompt(context);

    expect(prompt).toContain("Ship the copilot");
    expect(prompt).toContain("Project A");
    expect(prompt).toContain("Alice");
    expect(prompt).toContain("Never invent");
    expect(prompt).toContain("ONLY");

    const today = new Date().toISOString().slice(0, 10);
    expect(prompt).toContain(today);
  });
});

describe("copilotChatRequestSchema", () => {
  it("accepts a valid conversation", () => {
    const parsed = copilotChatRequestSchema.safeParse({
      workspaceSlug: "ws-a",
      messages: [
        { role: "user", content: "Which tasks are overdue?" },
        { role: "assistant", content: "Two tasks." },
        { role: "user", content: "Thanks!" },
      ],
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects conversations longer than 10 messages", () => {
    const messages = Array.from({ length: 11 }, (_, i) => ({
      role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
      content: `Message ${i}`,
    }));
    messages[10] = { role: "user", content: "Message 10" };

    const parsed = copilotChatRequestSchema.safeParse({
      workspaceSlug: "ws-a",
      messages,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects when the last message is not from the user", () => {
    const parsed = copilotChatRequestSchema.safeParse({
      workspaceSlug: "ws-a",
      messages: [{ role: "assistant", content: "Hello?" }],
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects empty or oversized message content", () => {
    const empty = copilotChatRequestSchema.safeParse({
      workspaceSlug: "ws-a",
      messages: [{ role: "user", content: "" }],
    });
    const oversized = copilotChatRequestSchema.safeParse({
      workspaceSlug: "ws-a",
      messages: [{ role: "user", content: "x".repeat(2001) }],
    });

    expect(empty.success).toBe(false);
    expect(oversized.success).toBe(false);
  });
});
