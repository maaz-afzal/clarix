import { beforeEach, describe, expect, it } from "vitest";
import { getProjectAnalytics } from "@/lib/dal/analytics";
import { Task, makeProject, makeUser, makeWorkspace, resetDb } from "./helpers";
function daysAgo(n: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - n);
  return date;
}

beforeEach(async () => {
  await resetDb();
});

describe("getProjectAnalytics - burndown", () => {
  it("computes a cumulative remaining-open-tasks line across a 7-day range", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    const project = await makeProject(workspace, alice, "Project A");
    await Task.create({
      projectId: project._id,
      workspaceId: workspace._id,
      title: "A",
      createdBy: alice._id,
      position: 1,
      createdAt: daysAgo(10),
    });
    await Task.create({
      projectId: project._id,
      workspaceId: workspace._id,
      title: "B",
      createdBy: alice._id,
      position: 2,
      createdAt: daysAgo(5),
    });
    await Task.create({
      projectId: project._id,
      workspaceId: workspace._id,
      title: "C",
      createdBy: alice._id,
      position: 3,
      status: "done",
      createdAt: daysAgo(10),
      completedAt: daysAgo(3),
    });
    await Task.create({
      projectId: project._id,
      workspaceId: workspace._id,
      title: "D",
      createdBy: alice._id,
      position: 4,
      status: "done",
      createdAt: daysAgo(10),
      completedAt: daysAgo(8),
    });

    const analytics = await getProjectAnalytics(
      project._id.toString(),
      workspace._id.toString(),
      7,
    );

    expect(analytics.burndown).toHaveLength(7);
    expect(analytics.burndown.map((b) => b.remaining)).toEqual([
      2, 3, 3, 2, 2, 2, 2,
    ]);

    expect(analytics.trend).toHaveLength(7);
    expect(analytics.trend.map((t) => t.completed)).toEqual([
      0, 0, 0, 1, 0, 0, 0,
    ]);
  });

  it("never lets remaining go negative", async () => {
    const bob = await makeUser("Bob");
    const workspace = await makeWorkspace("ws-b", bob);
    const project = await makeProject(workspace, bob, "Project B");
    const analytics = await getProjectAnalytics(
      project._id.toString(),
      workspace._id.toString(),
      7,
    );

    expect(analytics.burndown.every((b) => b.remaining >= 0)).toBe(true);
  });

  it("respects the requested range length", async () => {
    const carol = await makeUser("Carol");
    const workspace = await makeWorkspace("ws-c", carol);
    const project = await makeProject(workspace, carol, "Project C");

    const analytics = await getProjectAnalytics(
      project._id.toString(),
      workspace._id.toString(),
      30,
    );

    expect(analytics.burndown).toHaveLength(30);
    expect(analytics.trend).toHaveLength(30);
  });
});
