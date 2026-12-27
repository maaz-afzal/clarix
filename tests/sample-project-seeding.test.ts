import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorkspace } from "@/actions/workspace";
import { seedSampleProject } from "@/lib/sample-project";
import Workspace from "@/models/Workspace";
import { Project, Task, Comment, actAs, makeUser, resetDb } from "./helpers";

vi.mock("@/lib/sample-project", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/sample-project")>();
  return {
    ...actual,
    seedSampleProject: vi.fn(actual.seedSampleProject),
  };
});

beforeEach(async () => {
  await resetDb();
});

describe("createWorkspace with sample project", () => {
  it("seeds a sample project with demo tasks when requested", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    const result = await createWorkspace({
      name: "Acme",
      template: "sample",
    });

    expect(result.success).toBe(true);

    const workspace = await Workspace.findOne({ slug: result.slug }).lean();
    expect(workspace).not.toBeNull();

    const project = await Project.findOne({
      name: "Sample Project",
      createdBy: alice._id,
    }).lean();
    expect(project).not.toBeNull();
    expect(project!.workspaceId.toString()).toBe(workspace!._id.toString());
    expect(project!.status).toBe("active");

    const tasks = await Task.find({ projectId: project!._id }).lean();
    expect(tasks).toHaveLength(6);

    const done = tasks.filter((t) => t.status === "done");
    const inProgress = tasks.filter((t) => t.status === "in-progress");
    const todo = tasks.filter((t) => t.status === "todo");

    expect(done).toHaveLength(1);
    expect(done[0].completedAt).not.toBeNull();
    expect(inProgress).toHaveLength(1);
    expect(todo).toHaveLength(4);

    const assigned = tasks.filter(
      (t) => t.assigneeId?.toString() === alice._id.toString(),
    );
    expect(assigned).toHaveLength(1);

    const todoPositions = todo.map((t) => t.position);
    expect(new Set(todoPositions).size).toBe(todoPositions.length);

    const withDueDate = tasks.find((t) => t.dueDate);
    expect(withDueDate).toBeDefined();
    expect(withDueDate!.dueDate!.getTime()).toBeGreaterThan(Date.now());

    const welcomeTask = tasks.find((t) => t.title === "Read the welcome guide");
    expect(welcomeTask).toBeDefined();
    const comments = await Comment.find({
      taskId: welcomeTask!._id,
    }).lean();
    expect(comments).toHaveLength(1);
  });

  it("creates no sample project for a blank or omitted template", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    const withFalse = await createWorkspace({
      name: "Acme",
      template: "blank",
    });
    const withoutFlag = await createWorkspace({ name: "Beta" });

    expect(withFalse.success).toBe(true);
    expect(withoutFlag.success).toBe(true);

    expect(await Project.countDocuments()).toBe(0);
    expect(await Task.countDocuments()).toBe(0);
    expect(await Comment.countDocuments()).toBe(0);
  });

  it("scopes seeded data to the new workspace (tenant isolation)", async () => {
    const alice = await makeUser("Alice");
    const bob = await makeUser("Bob");

    actAs(alice);
    const acme = await createWorkspace({
      name: "Acme",
      template: "sample",
    });
    expect(acme.success).toBe(true);

    actAs(bob);
    const beta = await createWorkspace({ name: "Beta" });
    expect(beta.success).toBe(true);

    const acmeWorkspace = await Workspace.findOne({ slug: acme.slug }).lean();
    const betaWorkspace = await Workspace.findOne({ slug: beta.slug }).lean();
    expect(acmeWorkspace).not.toBeNull();
    expect(betaWorkspace).not.toBeNull();

    const acmeProjects = await Project.find({
      workspaceId: acmeWorkspace!._id,
    }).lean();
    const betaProjects = await Project.find({
      workspaceId: betaWorkspace!._id,
    }).lean();
    expect(acmeProjects).toHaveLength(1);
    expect(betaProjects).toHaveLength(0);

    const acmeTasks = await Task.find({
      workspaceId: acmeWorkspace!._id,
    }).lean();
    const betaTasks = await Task.find({
      workspaceId: betaWorkspace!._id,
    }).lean();
    expect(acmeTasks).toHaveLength(6);
    expect(betaTasks).toHaveLength(0);
  });

  it("still creates the workspace when seeding fails", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    vi.mocked(seedSampleProject).mockRejectedValueOnce(new Error("seed boom"));

    const result = await createWorkspace({
      name: "Acme",
      template: "sample",
    });

    expect(result.success).toBe(true);
    expect(result.slug).toBe("acme");
    expect(await Project.countDocuments()).toBe(0);
  });

  it("builds the chosen starter in the chosen color", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    const result = await createWorkspace({
      name: "Acme",
      template: "software",
      color: "#22c55e",
    });
    expect(result.success).toBe(true);

    const workspace = await Workspace.findOne({ slug: result.slug }).lean();
    const project = await Project.findOne({ createdBy: alice._id }).lean();
    expect(workspace!.color).toBe("#22c55e");
    expect(project!.name).toBe("Product Launch");
    expect(project!.color).toBe("#22c55e");
    expect(await Task.countDocuments({ projectId: project!._id })).toBe(5);
    expect(await Comment.countDocuments()).toBe(0);
  });
});
