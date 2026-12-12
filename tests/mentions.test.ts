import { describe, expect, it } from "vitest";
import { parseMentions } from "@/lib/mentions";

const members = [
  { userId: "u1", name: "Alice Khan" },
  { userId: "u2", name: "Bob" },
  { userId: "u3", name: "Ali" },
];

describe("parseMentions", () => {
  it("matches a full, multi-word name", () => {
    expect(parseMentions("hey @Alice Khan can you check this", members)).toEqual([
      "u1",
    ]);
  });

  it("is case-insensitive", () => {
    expect(parseMentions("hey @ALICE KHAN", members)).toEqual(["u1"]);
  });

  it("matches a single-word name", () => {
    expect(parseMentions("ping @Bob please", members)).toEqual(["u2"]);
  });

  it("does not match a shorter name that is a prefix of another (word boundary)", () => {
    expect(parseMentions("cc @Alice Khan", members)).toEqual(["u1"]);
    expect(parseMentions("cc @Ali", members)).toEqual(["u3"]);
  });

  it("matches multiple distinct mentions in one comment", () => {
    const ids = parseMentions("@Bob and @Alice Khan should see this", members);
    expect(ids.sort()).toEqual(["u1", "u2"]);
  });

  it("deduplicates a name mentioned twice", () => {
    expect(parseMentions("@Bob @Bob", members)).toEqual(["u2"]);
  });

  it("returns an empty array when no one is mentioned", () => {
    expect(parseMentions("no mentions here", members)).toEqual([]);
  });

  it("ignores members with an empty name", () => {
    expect(
      parseMentions("@", [{ userId: "u4", name: "   " }]),
    ).toEqual([]);
  });

  it("does not break on names containing regex-special characters", () => {
    const special = [{ userId: "u5", name: "A.J. (Dev)" }];
    expect(parseMentions("hey @A.J. (Dev) take a look", special)).toEqual([
      "u5",
    ]);
  });
});
