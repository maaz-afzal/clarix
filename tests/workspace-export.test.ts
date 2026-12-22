import { beforeEach, describe, expect, it } from "vitest";
import { buildWorkspaceTasksCsv } from "@/lib/export-csv";
import {
  getAuthorizedWorkspaceForExport,
  getAuthorizedWorkspaceReport,
} from "@/lib/dal/export";
import type { WorkspaceTaskRow } from "@/lib/dal/export";
import {
  actAs,
  addMember,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
  Task,
} from "./helpers";

describe("buildWorkspaceTasksCsv", () => {
  function task(overrides: Partial<WorkspaceTaskRow> = {}): WorkspaceTaskRow {
    return {
      _id: "t1",
      projectId: "p1",
      projectName: "Project A",
      workspaceId: "w1",
      title: "Task",
      status: "todo",
      priority: "medium",
      createdBy: "u1",
      position: 0,
      blockedBy: [],
      labels: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      ...overrides,
    };
  }

  it("includes a Project column as the first column", () => {
    const csv = buildWorkspaceTasksCsv([
      task({ projectName: "Marketing Site" }),
    ]);
    const lines = csv.replace("\uFEFF", "").split("\r\n");
    expect(lines[0]).toBe(
      "Project,Title,Description,Status,Priority,Assignee,Due Date,Created At",
    );
    expect(lines[1].startsWith("Marketing Site,")).toBe(true);
  });

  it("writes one row per task across different projects", () => {
    const csv = buildWorkspaceTasksCsv([
      task({ title: "A", projectName: "Project A" }),
      task({ title: "B", projectName: "Project B" }),
    ]);
    const lines = csv.replace("\uFEFF", "").split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("Project A");
    expect(lines[2]).toContain("Project B");
  });
});

let s: Awaited<ReturnType<typeof seed>>;

async function seed() {
  const alice = await makeUser("Alice");
  const bob = await makeUser("Bob");
  const wsA = await makeWorkspace("ws-a", alice);
  const wsB = await makeWorkspace("ws-b", bob);
  const projectA1 = await makeProject(wsA, alice, "Project A1");
  const projectA2 = await makeProject(wsA, alice, "Project A2");
  const projectB = await makeProject(wsB, bob, "Secret Project B");

  await makeTask(projectA1, alice, { title: "Task 1", status: "done" });
  await makeTask(projectA2, alice, { title: "Task 2" });
  await Task.create({
    projectId: projectA2._id,
    workspaceId: wsA._id,
    title: "Overdue task",
    createdBy: alice._id,
    position: 2000,
    status: "todo",
    dueDate: new Date("2020-01-01"),
  });

  await addMember(wsB, alice, "member");
  return { alice, bob, wsA, wsB, projectA1, projectA2, projectB };
}

beforeEach(async () => {
  await resetDb();
  s = await seed();
  actAs(null);
});

describe("getAuthorizedWorkspaceForExport", () => {
  it("returns tasks from every project in the workspace, each with its project name", async () => {
    actAs(s.alice);
    const result = await getAuthorizedWorkspaceForExport("ws-a");

    expect(result?.workspace.name).toBeTruthy();
    expect(result?.tasks).toHaveLength(3);

    const byTitle = new Map(result?.tasks.map((t) => [t.title, t.projectName]));
    expect(byTitle.get("Task 1")).toBe("Project A1");
    expect(byTitle.get("Task 2")).toBe("Project A2");
  });

  it("returns null for a workspace the user is not a member of", async () => {
    actAs(s.bob);
    const result = await getAuthorizedWorkspaceForExport("ws-a");
    expect(result).toBeNull();
  });

  it("returns null when logged out", async () => {
    actAs(null);
    const result = await getAuthorizedWorkspaceForExport("ws-a");
    expect(result).toBeNull();
  });
});

describe("getAuthorizedWorkspaceReport", () => {
  it("summarizes each project's task/completed/overdue counts and totals", async () => {
    actAs(s.alice);
    const result = await getAuthorizedWorkspaceReport("ws-a");

    expect(result?.projects).toHaveLength(2);

    const a1 = result?.projects.find((p) => p.name === "Project A1");
    const a2 = result?.projects.find((p) => p.name === "Project A2");

    expect(a1?.taskCount).toBe(1);
    expect(a1?.completedCount).toBe(1);
    expect(a1?.overdueCount).toBe(0);

    expect(a2?.taskCount).toBe(2);
    expect(a2?.completedCount).toBe(0);
    expect(a2?.overdueCount).toBe(1);

    expect(result?.totals).toEqual({
      taskCount: 3,
      completedCount: 1,
      overdueCount: 1,
    });
  });

  it("does not leak another workspace's projects into the totals", async () => {
    actAs(s.alice);
    const result = await getAuthorizedWorkspaceReport("ws-a");
    const names = result?.projects.map((p) => p.name) ?? [];
    expect(names).not.toContain("Secret Project B");
  });

  it("returns null for a workspace the user is not a member of", async () => {
    actAs(s.bob);
    const result = await getAuthorizedWorkspaceReport("ws-a");
    expect(result).toBeNull();
  });
});
