import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import { changePassword } from "@/actions/auth";
import User from "@/models/User";
import { actAs, makeUser, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

async function makeCredentialUser(name: string, password = "oldpassword1") {
  return User.create({
    name,
    email: `${name.toLowerCase()}@test.dev`,
    password: await bcrypt.hash(password, 10),
  });
}

describe("changePassword", () => {
  it("changes the password after verifying the current one", async () => {
    const alice = await makeCredentialUser("Alice");
    actAs(alice);

    const result = await changePassword({
      currentPassword: "oldpassword1",
      newPassword: "newpassword2",
      confirmPassword: "newpassword2",
    });

    expect(result.success).toBe(true);

    const updated = await User.findById(alice._id).select("+password").lean();
    expect(await bcrypt.compare("newpassword2", updated!.password!)).toBe(true);
    expect(await bcrypt.compare("oldpassword1", updated!.password!)).toBe(
      false,
    );
  });

  it("rejects a wrong current password and leaves it unchanged", async () => {
    const alice = await makeCredentialUser("Alice");
    actAs(alice);

    const result = await changePassword({
      currentPassword: "wrongpassword",
      newPassword: "newpassword2",
      confirmPassword: "newpassword2",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/incorrect/i);

    const updated = await User.findById(alice._id).select("+password").lean();
    expect(await bcrypt.compare("oldpassword1", updated!.password!)).toBe(true);
  });

  it("rejects Google-only users (no password set)", async () => {
    const alice = await makeUser("Alice");
    actAs(alice);

    const result = await changePassword({
      currentPassword: "anything1",
      newPassword: "newpassword2",
      confirmPassword: "newpassword2",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/not set up/i);
  });

  it("rejects when the new password equals the current one", async () => {
    const alice = await makeCredentialUser("Alice");
    actAs(alice);

    const result = await changePassword({
      currentPassword: "oldpassword1",
      newPassword: "oldpassword1",
      confirmPassword: "oldpassword1",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/different/i);
  });

  it("rejects invalid input at the schema level", async () => {
    const alice = await makeCredentialUser("Alice");
    actAs(alice);

    const short = await changePassword({
      currentPassword: "oldpassword1",
      newPassword: "short",
      confirmPassword: "short",
    });
    const mismatch = await changePassword({
      currentPassword: "oldpassword1",
      newPassword: "newpassword2",
      confirmPassword: "differentpass",
    });

    expect(short.success).toBe(false);
    expect(mismatch.success).toBe(false);
  });

  it("rejects unauthenticated callers", async () => {
    await makeCredentialUser("Alice");
    actAs(null);

    const result = await changePassword({
      currentPassword: "oldpassword1",
      newPassword: "newpassword2",
      confirmPassword: "newpassword2",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/log in/i);
  });
});
