import { describe, expect, it } from "vitest";
import { formatTimeUntil } from "@/lib/utils";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

describe("formatTimeUntil", () => {
  const BUFFER = 60 * 1000;

  it("formats days", () => {
    expect(formatTimeUntil(new Date(Date.now() + 5 * DAY_MS + BUFFER))).toBe(
      "in 5 days",
    );
    expect(formatTimeUntil(new Date(Date.now() + DAY_MS + BUFFER))).toBe(
      "in 1 day",
    );
    expect(
      formatTimeUntil(new Date(Date.now() + 2 * DAY_MS + 20 * HOUR_MS)),
    ).toBe("in 2 days");
  });

  it("formats hours", () => {
    expect(formatTimeUntil(new Date(Date.now() + 3 * HOUR_MS + BUFFER))).toBe(
      "in 3 hours",
    );
    expect(formatTimeUntil(new Date(Date.now() + HOUR_MS + BUFFER))).toBe(
      "in 1 hour",
    );
  });

  it("formats sub-hour remainders", () => {
    expect(formatTimeUntil(new Date(Date.now() + 30 * 60 * 1000))).toBe(
      "in less than an hour",
    );
  });

  it("handles past dates defensively", () => {
    expect(formatTimeUntil(new Date(Date.now() - 1000))).toBe("expired");
    expect(formatTimeUntil(new Date())).toBe("expired");
  });
});
