import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  filterTasksByDueDate,
  isDueDateFilterValue,
  type DueDateFilter,
} from "@/lib/utils";
import { sortTasks } from "@/lib/task-sorting";

let originalTZ: string | undefined;

beforeAll(() => {
  originalTZ = process.env.TZ;
  // Run these assertions against a fixed, deterministic timezone (UTC) so
  // calendar-day boundaries do not depend on the machine running the tests.
  process.env.TZ = "UTC";
});

afterAll(() => {
  if (originalTZ === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = originalTZ;
  }
});

function todayStart(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** ISO string for a task due on the given day offset from today (UTC). */
function isoDayOffset(days: number): string {
  const d = new Date(todayStart());
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function task(dueDate?: string, status: "todo" | "done" = "todo") {
  return { dueDate, status } as { dueDate?: string; status: string };
}

describe("filterTasksByDueDate", () => {
  it("includes overdue tasks (due before today, not done)", () => {
    const overdue = task(isoDayOffset(-1), "todo");
    const today = task(isoDayOffset(0), "todo");
    const tomorrow = task(isoDayOffset(1), "todo");

    const result = filterTasksByDueDate([overdue, today, tomorrow], "overdue");

    expect(result).toHaveLength(1);
    expect(result[0]).toBe(overdue);
  });

  it("excludes completed overdue tasks", () => {
    const doneOverdue = task(isoDayOffset(-1), "done");

    const result = filterTasksByDueDate([doneOverdue], "overdue");

    expect(result).toHaveLength(0);
  });

  it("includes completed tasks due today in the today filter", () => {
    // Only the overdue filter excludes done tasks; today does not.
    const doneToday = task(isoDayOffset(0), "done");

    const result = filterTasksByDueDate([doneToday], "today");

    expect(result).toHaveLength(1);
    expect(result[0]).toBe(doneToday);
  });

  it("includes tasks due today", () => {
    const overdue = task(isoDayOffset(-1), "todo");
    const today = task(isoDayOffset(0), "todo");
    const tomorrow = task(isoDayOffset(1), "todo");

    const result = filterTasksByDueDate([overdue, today, tomorrow], "today");

    expect(result).toHaveLength(1);
    expect(result[0]).toBe(today);
  });

  it("includes tasks due within the next seven days", () => {
    const withinRange = [1, 3, 7].map((d) => task(isoDayOffset(d), "todo"));
    const today = task(isoDayOffset(0), "todo");
    const outside = task(isoDayOffset(8), "todo");

    const result = filterTasksByDueDate(
      [...withinRange, today, outside],
      "next7",
    );

    expect(result).toHaveLength(3);
    expect(result).toEqual(withinRange);
  });

  it("excludes tasks outside the next-seven-days range", () => {
    const outside = task(isoDayOffset(8), "todo");
    const overdue = task(isoDayOffset(-1), "todo");

    const result = filterTasksByDueDate([outside, overdue], "next7");

    expect(result).toHaveLength(0);
  });

  it("includes tasks without a due date for No Due Date", () => {
    const undated = task(undefined, "todo");
    const dated = task(isoDayOffset(2), "todo");

    const result = filterTasksByDueDate([undated, dated], "none");

    expect(result).toHaveLength(1);
    expect(result[0]).toBe(undated);
  });

  it("excludes undated tasks from every other due-date filter", () => {
    const undated = task(undefined, "todo");
    const dated = task(isoDayOffset(10), "todo");

    expect(filterTasksByDueDate([undated, dated], "overdue")).toHaveLength(0);
    expect(filterTasksByDueDate([undated, dated], "today")).toHaveLength(0);
    expect(filterTasksByDueDate([undated, dated], "next7")).toHaveLength(0);
  });

  it("interprets due dates in the local calendar day (timezone-sensitive)", () => {
    const original = process.env.TZ;
    try {
      // Asia/Karachi is UTC+5 year-round (no DST). 02:00 Karachi local time is
      // 21:00 UTC the previous day, so this instant is "today" in Karachi but
      // "yesterday" in UTC, proving the filter uses the local calendar day.
      process.env.TZ = "Asia/Karachi";
      const now = new Date();
      const karachiTodayEarly = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        2,
        0,
        0,
        0,
      );
      const dueTodayKarachiYesterdayUtc = karachiTodayEarly.toISOString();

      expect(
        filterTasksByDueDate([task(dueTodayKarachiYesterdayUtc, "todo")], "today"),
      ).toHaveLength(1);
      expect(
        filterTasksByDueDate([task(dueTodayKarachiYesterdayUtc, "todo")], "overdue"),
      ).toHaveLength(0);
    } finally {
      if (original === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = original;
      }
    }
  });

  it("interprets due dates in the local calendar day for negative UTC offsets", () => {
    const original = process.env.TZ;
    try {
      // America/Bogota is UTC-5 year-round (no DST). 23:00 Bogota local time is
      // 04:00 UTC the next day, so this instant is "today" in Bogota but
      // "tomorrow" in UTC, proving the filter uses the local calendar day.
      process.env.TZ = "America/Bogota";
      const now = new Date();
      const bogotaTodayLate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        0,
        0,
        0,
      );
      const dueTodayBogotaTomorrowUtc = bogotaTodayLate.toISOString();

      expect(
        filterTasksByDueDate([task(dueTodayBogotaTomorrowUtc, "todo")], "today"),
      ).toHaveLength(1);
      expect(
        filterTasksByDueDate([task(dueTodayBogotaTomorrowUtc, "todo")], "overdue"),
      ).toHaveLength(0);
    } finally {
      if (original === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = original;
      }
    }
  });

  it("falls back to All Due Dates for invalid filter values", () => {
    expect(isDueDateFilterValue("bogus")).toBe(false);
    expect(isDueDateFilterValue(null)).toBe(false);
    expect(isDueDateFilterValue("")).toBe(false);
    expect(isDueDateFilterValue("overdue")).toBe(true);

    const dated = task(isoDayOffset(2), "todo");
    const result = filterTasksByDueDate([dated], "bogus" as DueDateFilter);

    expect(result).toHaveLength(1);
  });

  it("works together with sorting on the visible task set", () => {
    // Offset 7 is the inclusive last day of the next-seven-days window; 9 is outside it.
    const tasks = [3, 1, 7, 9].map((d) => ({
      _id: `t-${d}`,
      position: d,
      priority: "medium" as const,
      dueDate: isoDayOffset(d),
      createdAt: isoDayOffset(d),
      title: `Task ${d}`,
      status: "todo" as const,
    }));

    const visible = sortTasks(
      filterTasksByDueDate(tasks, "next7"),
      "dueDate",
      "asc",
    );

    expect(visible).toHaveLength(3);
    expect(visible.map((t) => t.position)).toEqual([1, 3, 7]);
  });
});
