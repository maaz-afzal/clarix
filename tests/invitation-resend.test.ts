import { beforeEach, describe, expect, it } from "vitest";
import { resendInvitation } from "@/actions/members";
import Invitation from "@/models/Invitation";
import Notification from "@/models/Notification";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(async () => {
  await resetDb();
});

async function seedInvitation() {
  const alice = await makeUser("Alice");
  const workspace = await makeWorkspace("ws-a", alice);
  const invitation = await Invitation.create({
    workspaceId: workspace._id,
    email: "carol@test.dev",
    role: "member",
    token: "old-token-value",
    invitedBy: alice._id,
    expiresAt: new Date(Date.now() + 3 * DAY_MS),
  });
  return { alice, workspace, invitation };
}

describe("resendInvitation", () => {
  it("refreshes the token and expiry", async () => {
    const { alice, invitation } = await seedInvitation();

    actAs(alice);
    const result = await resendInvitation("ws-a", invitation._id.toString());

    expect(result.success).toBe(true);

    const updated = await Invitation.findById(invitation._id).lean();
    expect(updated!.token).not.toBe("old-token-value");
    expect(updated!.token).toMatch(/^[0-9a-f]{64}$/);

    const daysLeft = (updated!.expiresAt.getTime() - Date.now()) / DAY_MS;
    expect(daysLeft).toBeGreaterThan(6.9);
  });

  it("notifies instead of emailing when the invitee has an account", async () => {
    const { alice, invitation } = await seedInvitation();

    const carol = await makeUser("Carol");

    actAs(alice);
    const result = await resendInvitation("ws-a", invitation._id.toString());

    expect(result.success).toBe(true);

    const notification = await Notification.findOne({
      userId: carol._id,
      type: "invitation",
    }).lean();
    expect(notification).not.toBeNull();
  });

  it("rejects members", async () => {
    const { workspace, invitation } = await seedInvitation();
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "member");

    actAs(bob);
    const result = await resendInvitation("ws-a", invitation._id.toString());

    expect(result.success).toBe(false);
  });

  it("rejects invalid IDs", async () => {
    const { alice } = await seedInvitation();

    actAs(alice);
    const result = await resendInvitation("ws-a", "not-an-id");

    expect(result.success).toBe(false);
    expect(result.error).toBe("Invitation not found");
  });

  it("rejects another workspace's invitation (tenant isolation)", async () => {
    const { alice, invitation } = await seedInvitation();
    const bob = await makeUser("Bob");
    const wsB = await makeWorkspace("ws-b", bob);

    await addMember(wsB, alice, "admin");

    actAs(alice);
    const result = await resendInvitation("ws-b", invitation._id.toString());

    expect(result.success).toBe(false);
    expect(result.error).toBe("Invitation not found");
  });

  it("rejects expired or accepted invitations", async () => {
    const { alice, invitation } = await seedInvitation();

    await Invitation.updateOne(
      { _id: invitation._id },
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );

    actAs(alice);
    const expiredResult = await resendInvitation(
      "ws-a",
      invitation._id.toString(),
    );
    expect(expiredResult.success).toBe(false);

    await Invitation.updateOne(
      { _id: invitation._id },
      {
        $set: { status: "accepted", expiresAt: new Date(Date.now() + DAY_MS) },
      },
    );
    const acceptedResult = await resendInvitation(
      "ws-a",
      invitation._id.toString(),
    );
    expect(acceptedResult.success).toBe(false);
  });

  it("rate limits resends through the same bucket as invitations", async () => {
    const { alice, invitation } = await seedInvitation();

    actAs(alice);

    for (let i = 0; i < 20; i++) {
      const result = await resendInvitation("ws-a", invitation._id.toString());
      expect(result.success).toBe(true);
    }

    const blocked = await resendInvitation("ws-a", invitation._id.toString());
    expect(blocked.success).toBe(false);
    expect(blocked.error).toMatch(/too many requests/i);
  });
});
