import mongoose from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";
import {
  saveProjectTemplate,
  createProjectFromTemplate,
  deleteProjectTemplate,
} from "@/actions/project-template";
import ProjectTemplate from "@/models/ProjectTemplate";
import {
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

async function seed() {
  const alice = await makeUser("Alice");
  const workspace = await makeWorkspace("ws-a", alice);
  const project = await makeProject(workspace, alice, "Website Redesign");
  return { alice, workspace, project };
}

describe("saveProjectTemplate", () => {
  it("saves a project as a template with mapped tasks", async () => {
    const { alice, project } = await seed();

    await makeTask(project, alice, { title: "Task A" });
    const taskB = await makeTask(project, alice, {
      title: "Task B",
      status: "done",
    });
    await Task.updateOne(
      { _id: taskB._id },
      {
        $set: {
          priority: "high",
          position: 2000,
          dueDate: new Date(project.createdAt.getTime() + 3 * DAY_MS),
        },
      },
    );

    actAs(alice);
    const result = await saveProjectTemplate("ws-a", project._id.toString(), {
      name: "Website template",
    });

    expect(result.success).toBe(true);

    const template = await ProjectTemplate.findOne({
      name: "Website template",
    }).lean();
    expect(template).not.toBeNull();
    expect(template!.tasks).toHaveLength(2);

    const taskATemplate = template!.tasks.find((t) => t.title === "Task A");
    const taskBTemplate = template!.tasks.find((t) => t.title === "Task B");

    expect(taskATemplate!.priority).toBe("medium");
    expect(taskATemplate!.dueDateOffsetDays).toBeUndefined();

    expect(taskBTemplate!.priority).toBe("high");
    expect(taskBTemplate!.position).toBe(2000);
    expect(taskBTemplate!.dueDateOffsetDays).toBe(3);
  });

  it("saves an empty template for a project without tasks", async () => {
    const { alice, project } = await seed();
    actAs(alice);

    const result = await saveProjectTemplate("ws-a", project._id.toString(), {
      name: "Empty template",
    });

    expect(result.success).toBe(true);

    const template = await ProjectTemplate.findOne({
      name: "Empty template",
    }).lean();
    expect(template).not.toBeNull();
    expect(template!.tasks).toHaveLength(0);
  });

  it("rejects templates with more than 50 tasks", async () => {
    const { alice, workspace, project } = await seed();

    const taskDocs = Array.from({ length: 51 }, (_, i) => ({
      projectId: project._id,
      workspaceId: workspace._id,
      title: `Task ${i}`,
      createdBy: alice._id,
      position: i * 1000,
    }));
    await Task.insertMany(taskDocs);

    actAs(alice);
    const result = await saveProjectTemplate("ws-a", project._id.toString(), {
      name: "Too many",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/at most 50/i);
    expect(await ProjectTemplate.countDocuments()).toBe(0);
  });

  it("rejects saving a template from another workspace's project (tenant isolation)", async () => {
    const { alice } = await seed();
    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const otherProject = await makeProject(otherWorkspace, bob, "Project B");

    actAs(alice);
    const result = await saveProjectTemplate(
      "ws-a",
      otherProject._id.toString(),
      {
        name: "Intrusion",
      },
    );

    expect(result.success).toBe(false);
    expect(await ProjectTemplate.countDocuments()).toBe(0);
  });

  it("rejects members (requires project_update)", async () => {
    const { workspace, project } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(bob);
    const result = await saveProjectTemplate("ws-a", project._id.toString(), {
      name: "Member attempt",
    });

    expect(result.success).toBe(false);
    expect(await ProjectTemplate.countDocuments()).toBe(0);
  });
});

describe("createProjectFromTemplate", () => {
  async function makeTemplate(
    creatorId: mongoose.Types.ObjectId,
    templateWorkspaceId: mongoose.Types.ObjectId,
  ) {
    return ProjectTemplate.create({
      workspaceId: templateWorkspaceId,
      name: "Sprint template",
      description: "Standard sprint setup",
      color: "#22c55e",
      tasks: [
        { title: "Planning", priority: "high", position: 1000 },
        {
          title: "Review",
          priority: "medium",
          position: 2000,
          dueDateOffsetDays: 5,
        },
      ],
      createdBy: creatorId,
    });
  }

  it("creates a project with todo tasks from the template", async () => {
    const { alice, workspace } = await seed();
    const template = await makeTemplate(alice._id, workspace._id);

    actAs(alice);
    const before = Date.now();
    const result = await createProjectFromTemplate("ws-a", {
      templateId: template._id.toString(),
      name: "Sprint 12",
      description: "Custom description",
    });
    const after = Date.now();

    expect(result.success).toBe(true);

    const project = await Project.findById(result.projectId).lean();
    expect(project).not.toBeNull();
    expect(project!.name).toBe("Sprint 12");
    expect(project!.description).toBe("Custom description");
    expect(project!.color).toBe("#22c55e");
    expect(project!.createdBy.toString()).toBe(alice._id.toString());

    const tasks = await Task.find({ projectId: project!._id })
      .sort({ position: 1 })
      .lean();
    expect(tasks).toHaveLength(2);

    expect(tasks[0].title).toBe("Planning");
    expect(tasks[0].status).toBe("todo");
    expect(tasks[0].dueDate).toBeUndefined();

    expect(tasks[1].title).toBe("Review");
    expect(tasks[1].status).toBe("todo");
    const expectedDue = 5 * DAY_MS;
    expect(tasks[1].dueDate!.getTime()).toBeGreaterThanOrEqual(
      before + expectedDue - 1000,
    );
    expect(tasks[1].dueDate!.getTime()).toBeLessThanOrEqual(
      after + expectedDue + 1000,
    );
  });

  it("creates a project with zero tasks from an empty template", async () => {
    const { alice, workspace } = await seed();
    const template = await ProjectTemplate.create({
      workspaceId: workspace._id,
      name: "Empty",
      tasks: [],
      createdBy: alice._id,
    });

    actAs(alice);
    const result = await createProjectFromTemplate("ws-a", {
      templateId: template._id.toString(),
      name: "From empty",
    });

    expect(result.success).toBe(true);
    expect(await Task.countDocuments({ projectId: result.projectId })).toBe(0);
  });

  it("rejects creating from another workspace's template (tenant isolation)", async () => {
    const { alice } = await seed();
    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const template = await makeTemplate(bob._id, otherWorkspace._id);

    actAs(alice);
    const result = await createProjectFromTemplate("ws-a", {
      templateId: template._id.toString(),
      name: "Intrusion",
    });

    expect(result.success).toBe(false);
    expect(await Project.exists({ name: "Intrusion" })).toBeNull();
  });
});

describe("deleteProjectTemplate", () => {
  it("deletes the template without touching projects", async () => {
    const { alice, workspace, project } = await seed();
    const template = await ProjectTemplate.create({
      workspaceId: workspace._id,
      name: "Doomed",
      tasks: [],
      createdBy: alice._id,
    });

    actAs(alice);
    const result = await deleteProjectTemplate("ws-a", template._id.toString());

    expect(result.success).toBe(true);
    expect(await ProjectTemplate.countDocuments()).toBe(0);
    expect(await Project.exists({ _id: project._id })).not.toBeNull();
  });

  it("rejects members", async () => {
    const { alice, workspace } = await seed();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    const template = await ProjectTemplate.create({
      workspaceId: workspace._id,
      name: "Protected",
      tasks: [],
      createdBy: alice._id,
    });

    actAs(bob);
    const result = await deleteProjectTemplate("ws-a", template._id.toString());

    expect(result.success).toBe(false);
    expect(await ProjectTemplate.exists({ _id: template._id })).not.toBeNull();
  });

  it("rejects another workspace's template", async () => {
    const { alice } = await seed();
    const bob = await makeUser("Bob");
    const otherWorkspace = await makeWorkspace("ws-b", bob);
    const template = await ProjectTemplate.create({
      workspaceId: otherWorkspace._id,
      name: "Foreign",
      tasks: [],
      createdBy: bob._id,
    });

    actAs(alice);
    const result = await deleteProjectTemplate("ws-a", template._id.toString());

    expect(result.success).toBe(false);
    expect(await ProjectTemplate.exists({ _id: template._id })).not.toBeNull();
  });
});
