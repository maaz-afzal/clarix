import { beforeEach, describe, expect, it } from "vitest";
import { buildTasksCsv } from "@/lib/export-csv";
import {
  getAuthorizedProjectForExport,
  getAuthorizedProjectReport,
} from "@/lib/dal/export";
import type { TaskItem } from "@/lib/dal/task";
import {
  actAs,
  addMember,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

describe("buildTasksCsv", () => {
  function task(overrides: Partial<TaskItem> = {}): TaskItem {
    return {
      _id: "t1",
      projectId: "p1",
      workspaceId: "w1",
      title: "Task",
      status: "todo",
      priority: "medium",
      createdBy: "u1",
      position: 0,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      ...overrides,
    };
  }

  it("writes the header row and one row per task", () => {
    const csv = buildTasksCsv([task({ title: "A" }), task({ title: "B" })]);
    const lines = csv.replace("\uFEFF", "").split("\r\n");
    expect(lines[0]).toBe(
      "Title,Description,Status,Priority,Assignee,Due Date,Created At",
    );
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("A");
    expect(lines[2]).toContain("B");
  });

  it("quotes a field that contains a comma", () => {
    const csv = buildTasksCsv([task({ title: "Fix login, signup" })]);
    expect(csv).toContain('"Fix login, signup"');
  });

  it("doubles an internal quote and wraps the field", () => {
    const csv = buildTasksCsv([task({ title: 'Say "hi"' })]);
    expect(csv).toContain('"Say ""hi"""');
  });

  it("guards a title that looks like a spreadsheet formula", () => {
    const csv = buildTasksCsv([task({ title: "=SUM(A1:A9)" })]);
    const firstDataLine = csv.replace("\uFEFF", "").split("\r\n")[1];
    expect(firstDataLine.startsWith("'=SUM")).toBe(true);
  });

  it("falls back to Unassigned when there is no assignee", () => {
    const csv = buildTasksCsv([task()]);
    expect(csv).toContain("Unassigned");
  });

  it("uses the assignee's name when one is set", () => {
    const csv = buildTasksCsv([
      task({ assignee: { _id: "u2", name: "Amy" } }),
    ]);
    expect(csv).toContain("Amy");
  });
});

let s: Awaited<ReturnType<typeof seed>>;

async function seed() {
  const alice = await makeUser("Alice");
  const bob = await makeUser("Bob");
  const wsA = await makeWorkspace("ws-a", alice);
  const wsB = await makeWorkspace("ws-b", bob);
  const projectA = await makeProject(wsA, alice, "Project A");
  const projectB = await makeProject(wsB, bob, "Secret Project B");
  await makeTask(projectA, alice, { title: "Task A" });
  await addMember(wsB, alice, "member");
  return { alice, bob, wsA, wsB, projectA, projectB };
}

beforeEach(async () => {
  await resetDb();
  s = await seed();
  actAs(null);
});

describe("getAuthorizedProjectForExport", () => {
  it("returns the project and its tasks for a member", async () => {
    actAs(s.alice);
    const result = await getAuthorizedProjectForExport(
      "ws-a",
      s.projectA._id.toString(),
    );
    expect(result?.project.name).toBe("Project A");
    expect(result?.tasks).toHaveLength(1);
    expect(result?.tasks[0].title).toBe("Task A");
  });

  it("returns null for another workspace's project, even through a slug the user belongs to", async () => {
    actAs(s.alice);
    // Alice ws-b ki member hai, lekin ws-a ke slug se ws-b ka project access
    // nahi hona chahiye (projectId aur membership dono ka workspace match zaroori hai).
    const result = await getAuthorizedProjectForExport(
      "ws-a",
      s.projectB._id.toString(),
    );
    expect(result).toBeNull();
  });

  it("returns null for a workspace the user is not a member of", async () => {
    actAs(s.bob);
    const result = await getAuthorizedProjectForExport(
      "ws-a",
      s.projectA._id.toString(),
    );
    expect(result).toBeNull();
  });

  it("returns null when logged out", async () => {
    actAs(null);
    const result = await getAuthorizedProjectForExport(
      "ws-a",
      s.projectA._id.toString(),
    );
    expect(result).toBeNull();
  });
});

describe("getAuthorizedProjectReport", () => {
  it("returns project, tasks and analytics together for a member", async () => {
    actAs(s.alice);
    const result = await getAuthorizedProjectReport(
      "ws-a",
      s.projectA._id.toString(),
    );
    expect(result?.project.name).toBe("Project A");
    expect(result?.analytics.total).toBe(1);
    expect(result?.analytics.byStatus.todo).toBe(1);
  });

  it("returns null for cross-workspace access", async () => {
    actAs(s.bob);
    const result = await getAuthorizedProjectReport(
      "ws-a",
      s.projectA._id.toString(),
    );
    expect(result).toBeNull();
  });
});
