import crypto from "crypto";
import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import { requestPasswordReset, resetPassword } from "@/actions/auth";
import PasswordResetToken from "@/models/PasswordResetToken";
import User from "@/models/User";
import { resetDb } from "./helpers";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function makeCredentialUser(name: string, password = "oldpassword1") {
  return User.create({
    name,
    email: `${name.toLowerCase()}@test.dev`,
    password: await bcrypt.hash(password, 10),
  });
}

beforeEach(async () => {
  await resetDb();
});

describe("requestPasswordReset", () => {
  it("creates a hashed reset token for an existing credentials user", async () => {
    const user = await makeCredentialUser("Alice");

    const result = await requestPasswordReset({ email: "alice@test.dev" });

    expect(result.success).toBe(true);

    const tokens = await PasswordResetToken.find({ userId: user._id }).lean();
    expect(tokens).toHaveLength(1);
    expect(tokens[0].tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(tokens[0].usedAt).toBeNull();
  });

  it("returns the same response for an unknown email and creates no token", async () => {
    const result = await requestPasswordReset({ email: "nobody@test.dev" });

    expect(result.success).toBe(true);
    expect(await PasswordResetToken.countDocuments()).toBe(0);
  });

  it("does not create a token for Google-only users (no password)", async () => {
    await User.create({ name: "Google User", email: "google@test.dev" });

    const result = await requestPasswordReset({ email: "google@test.dev" });

    expect(result.success).toBe(true);
    expect(await PasswordResetToken.countDocuments()).toBe(0);
  });

  it("rate limits after 3 requests in the window", async () => {
    await makeCredentialUser("Ratey");

    for (let i = 0; i < 3; i++) {
      const result = await requestPasswordReset({ email: "ratey@test.dev" });
      expect(result.success).toBe(true);
    }

    const fourth = await requestPasswordReset({ email: "ratey@test.dev" });

    expect(fourth.success).toBe(false);
    expect(fourth.error).toMatch(/too many requests/i);
  });

  it("invalidates previous tokens when a new request is made", async () => {
    const user = await makeCredentialUser("Alice2");

    await requestPasswordReset({ email: "alice2@test.dev" });
    const first = await PasswordResetToken.find({ userId: user._id }).lean();
    expect(first).toHaveLength(1);

    await requestPasswordReset({ email: "alice2@test.dev" });
    const second = await PasswordResetToken.find({ userId: user._id }).lean();

    expect(second).toHaveLength(1);
    expect(second[0]._id.toString()).not.toBe(first[0]._id.toString());
  });

  it("stores a hash that is not directly usable as a reset token", async () => {
    const user = await makeCredentialUser("Alice5");
    await requestPasswordReset({ email: "alice5@test.dev" });

    const stored = await PasswordResetToken.findOne({
      userId: user._id,
    }).lean();
    expect(stored).not.toBeNull();

    const result = await resetPassword({
      token: stored!.tokenHash,
      password: "newpassword2",
    });

    expect(result.success).toBe(false);
  });
});

describe("resetPassword", () => {
  it("resets the password with a valid token and marks it used", async () => {
    const user = await makeCredentialUser("Alice3", "oldpassword1");
    const rawToken = crypto.randomBytes(32).toString("hex");

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    const result = await resetPassword({
      token: rawToken,
      password: "newpassword2",
    });

    expect(result.success).toBe(true);

    const updated = await User.findById(user._id).select("+password").lean();
    expect(await bcrypt.compare("newpassword2", updated!.password!)).toBe(true);
    expect(await bcrypt.compare("oldpassword1", updated!.password!)).toBe(
      false,
    );

    const usedToken = await PasswordResetToken.findOne({
      tokenHash: hashToken(rawToken),
    }).lean();
    expect(usedToken?.usedAt).not.toBeNull();
  });

  it("rejects an expired token", async () => {
    const user = await makeCredentialUser("Alice4");
    const rawToken = crypto.randomBytes(32).toString("hex");

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() - 1000),
    });

    const result = await resetPassword({
      token: rawToken,
      password: "newpassword2",
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/invalid or has expired/i);
  });

  it("rejects a used token on double submit", async () => {
    const user = await makeCredentialUser("Alice6");
    const rawToken = crypto.randomBytes(32).toString("hex");

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    const first = await resetPassword({
      token: rawToken,
      password: "newpassword2",
    });
    expect(first.success).toBe(true);

    const second = await resetPassword({
      token: rawToken,
      password: "anotherpassword3",
    });
    expect(second.success).toBe(false);
    expect(second.error).toMatch(/invalid or has expired/i);
  });

  it("rejects a malformed token at the schema level", async () => {
    const result = await resetPassword({
      token: "not-a-valid-token",
      password: "newpassword2",
    });

    expect(result.success).toBe(false);
    expect(await PasswordResetToken.countDocuments()).toBe(0);
  });

  it("rejects a weak password and leaves the token unused", async () => {
    const user = await makeCredentialUser("Alice7");
    const rawToken = crypto.randomBytes(32).toString("hex");

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    const result = await resetPassword({ token: rawToken, password: "short" });

    expect(result.success).toBe(false);

    const token = await PasswordResetToken.findOne({
      tokenHash: hashToken(rawToken),
    }).lean();
    expect(token?.usedAt).toBeNull();
  });
});
