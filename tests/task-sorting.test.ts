import { describe, expect, it } from "vitest";
import { sortTasks, type TaskSortField } from "@/lib/task-sorting";

const tasks = [
  {
    _id: "task-c",
    title: "Gamma",
    position: 3,
    priority: "low" as const,
    dueDate: undefined,
    createdAt: "2026-01-03T00:00:00.000Z",
  },
  {
    _id: "task-a",
    title: "Alpha",
    position: 1,
    priority: "urgent" as const,
    dueDate: "2026-01-20T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    _id: "task-b",
    title: "Beta",
    position: 2,
    priority: "high" as const,
    dueDate: "2026-01-10T00:00:00.000Z",
    createdAt: "2026-01-02T00:00:00.000Z",
  },
];

function ids(field: TaskSortField, order: "asc" | "desc" = "asc") {
  return sortTasks(tasks, field, order).map((task) => task._id);
}

describe("sortTasks", () => {
  it("preserves manual position order regardless of direction", () => {
    expect(ids("manual")).toEqual(["task-a", "task-b", "task-c"]);
    expect(ids("manual", "desc")).toEqual(["task-a", "task-b", "task-c"]);
  });

  it("sorts due dates ascending and keeps tasks without dates last", () => {
    expect(ids("dueDate")).toEqual(["task-b", "task-a", "task-c"]);
  });

  it("sorts priority from low to urgent or urgent to low", () => {
    expect(ids("priority")).toEqual(["task-c", "task-b", "task-a"]);
    expect(ids("priority", "desc")).toEqual(["task-a", "task-b", "task-c"]);
  });

  it("sorts creation dates and titles in either direction", () => {
    expect(ids("createdAt")).toEqual(["task-a", "task-b", "task-c"]);
    expect(ids("title", "desc")).toEqual(["task-c", "task-b", "task-a"]);
  });

  it("does not mutate the original task array", () => {
    const originalIds = tasks.map((task) => task._id);
    sortTasks(tasks, "title", "asc");
    expect(tasks.map((task) => task._id)).toEqual(originalIds);
  });
});
