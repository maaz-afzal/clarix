import { describe, expect, it } from "vitest";
import {
  isEmailNotificationEnabled,
  normalizeEmailPreferences,
} from "@/lib/email-preferences";

describe("isEmailNotificationEnabled", () => {
  it("defaults to true when the field is missing", () => {
    expect(isEmailNotificationEnabled(undefined, "comment")).toBe(true);
  });

  it("treats a legacy boolean true as enabling every type", () => {
    expect(isEmailNotificationEnabled(true, "mention")).toBe(true);
    expect(isEmailNotificationEnabled(true, "invitation")).toBe(true);
  });

  it("treats a legacy boolean false as disabling every type", () => {
    expect(isEmailNotificationEnabled(false, "comment")).toBe(false);
  });

  it("reads the matching key from the granular object shape", () => {
    const prefs = { assignment: false, comment: true };
    expect(isEmailNotificationEnabled(prefs, "assignment")).toBe(false);
    expect(isEmailNotificationEnabled(prefs, "comment")).toBe(true);
  });

  it("defaults a missing sub-key in the object shape to true", () => {
    const prefs = { assignment: false };
    expect(isEmailNotificationEnabled(prefs, "mention")).toBe(true);
  });
});

describe("normalizeEmailPreferences", () => {
  it("returns all five types enabled when given undefined", () => {
    expect(normalizeEmailPreferences(undefined)).toEqual({
      assignment: true,
      comment: true,
      mention: true,
      invitation: true,
      due_date: true,
    });
  });

  it("returns all five types disabled for a legacy false", () => {
    expect(normalizeEmailPreferences(false)).toEqual({
      assignment: false,
      comment: false,
      mention: false,
      invitation: false,
      due_date: false,
    });
  });

  it("merges a partial object with true defaults for missing keys", () => {
    expect(normalizeEmailPreferences({ mention: false })).toEqual({
      assignment: true,
      comment: true,
      mention: false,
      invitation: true,
      due_date: true,
    });
  });
});
