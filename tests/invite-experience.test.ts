import { beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { acceptInvitation } from "@/actions/members";
import { getInvitationPreview, isWorkspaceMember } from "@/lib/dal/invitations";
import { getInviteOutcome } from "@/lib/invite-state";
import type { InvitationPreview } from "@/lib/dal/invitations";
import Activity from "@/models/Activity";
import Invitation from "@/models/Invitation";
import Workspace from "@/models/Workspace";
import WorkspaceMember from "@/models/WorkspaceMember";
import {
  actAs,
  addMember,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

const DAY_MS = 24 * 60 * 60 * 1000;

function preview(
  overrides: Partial<InvitationPreview> = {},
): InvitationPreview {
  return {
    _id: "invitation-1",
    email: "bob@test.dev",
    role: "member",
    status: "pending",
    expiresAt: new Date(Date.now() + DAY_MS).toISOString(),
    invitedByName: "Alice",
    workspace: {
      _id: "workspace-1",
      name: "Acme Studio",
      slug: "acme-studio",
      color: "#5e3f8f",
      logo: null,
    },
    ...overrides,
  };
}

describe("getInviteOutcome", () => {
  const now = new Date("2026-12-31T12:00:00.000Z");
  const future = new Date("2027-01-05T12:00:00.000Z").toISOString();
  const past = new Date("2026-12-20T12:00:00.000Z").toISOString();

  it("reports a missing invitation", () => {
    expect(getInviteOutcome(null, null, false, now)).toBe("not_found");
  });

  it("asks a signed-out visitor to sign in", () => {
    expect(
      getInviteOutcome(preview({ expiresAt: future }), null, false, now),
    ).toBe("sign_in");
  });

  it("allows the matching signed-in account to join", () => {
    expect(
      getInviteOutcome(
        preview({ expiresAt: future }),
        { email: "Bob@Test.dev" },
        false,
        now,
      ),
    ).toBe("ready");
  });

  it("rejects a signed-in account with a different email", () => {
    expect(
      getInviteOutcome(
        preview({ expiresAt: future }),
        { email: "carol@test.dev" },
        false,
        now,
      ),
    ).toBe("wrong_account");
  });

  it("treats a missing session email as the wrong account", () => {
    expect(
      getInviteOutcome(
        preview({ expiresAt: future }),
        { email: null },
        false,
        now,
      ),
    ).toBe("wrong_account");
  });

  it("reports pending invitations past their expiry as expired", () => {
    expect(
      getInviteOutcome(
        preview({ expiresAt: past }),
        { email: "bob@test.dev" },
        false,
        now,
      ),
    ).toBe("expired");
  });

  it("reports an invitation marked expired as expired", () => {
    expect(
      getInviteOutcome(
        preview({ status: "expired", expiresAt: future }),
        { email: "bob@test.dev" },
        false,
        now,
      ),
    ).toBe("expired");
  });

  it("reports accepted invitations as used, even after the expiry date", () => {
    expect(
      getInviteOutcome(
        preview({ status: "accepted", expiresAt: past }),
        { email: "bob@test.dev" },
        false,
        now,
      ),
    ).toBe("used");
  });

  it("sends an existing member to the workspace even if the link expired", () => {
    expect(
      getInviteOutcome(
        preview({ status: "expired", expiresAt: past }),
        { email: "bob@test.dev" },
        true,
        now,
      ),
    ).toBe("already_member");
  });
});

async function seedInvitation(
  overrides: {
    email?: string;
    role?: "admin" | "member";
    token?: string;
    expiresAt?: Date;
    status?: "pending" | "accepted" | "expired";
  } = {},
) {
  const alice = await makeUser("Alice");
  const workspace = await makeWorkspace("ws-a", alice);
  const invitation = await Invitation.create({
    workspaceId: workspace._id,
    email: overrides.email ?? "bob@test.dev",
    role: overrides.role ?? "member",
    token: overrides.token ?? "invite-token",
    invitedBy: alice._id,
    expiresAt: overrides.expiresAt ?? new Date(Date.now() + DAY_MS),
    status: overrides.status ?? "pending",
  });
  return { alice, workspace, invitation };
}

beforeEach(async () => {
  await resetDb();
});

describe("invitation preview data", () => {
  it("loads workspace branding, inviter name, role, and expiry", async () => {
    const { workspace, invitation } = await seedInvitation({
      role: "admin",
      token: "preview-token",
    });
    await Workspace.updateOne(
      { _id: workspace._id },
      {
        $set: {
          name: "Acme Studio",
          color: "#5e3f8f",
          logo: "https://res.cloudinary.com/demo/image/upload/logo.png",
        },
      },
    );

    const result = await getInvitationPreview("preview-token");

    expect(result).toMatchObject({
      _id: invitation._id.toString(),
      email: "bob@test.dev",
      role: "admin",
      status: "pending",
      invitedByName: "Alice",
      workspace: {
        _id: workspace._id.toString(),
        name: "Acme Studio",
        slug: "ws-a",
        color: "#5e3f8f",
        logo: "https://res.cloudinary.com/demo/image/upload/logo.png",
      },
    });
    expect(result?.expiresAt).toBe(invitation.expiresAt.toISOString());
  });

  it("falls back to the default workspace color and no logo", async () => {
    const { workspace } = await seedInvitation({ token: "plain-token" });
    await Workspace.updateOne(
      { _id: workspace._id },
      { $unset: { color: 1, logo: 1 } },
    );

    const result = await getInvitationPreview("plain-token");

    expect(result?.workspace.color).toBe("#6366f1");
    expect(result?.workspace.logo).toBeNull();
  });

  it("falls back to a generic inviter name when the user is unavailable", async () => {
    await seedInvitation({ token: "orphan-inviter-token" });
    await Invitation.updateOne(
      { token: "orphan-inviter-token" },
      { $set: { invitedBy: new mongoose.Types.ObjectId() } },
    );

    const result = await getInvitationPreview("orphan-inviter-token");

    expect(result?.invitedByName).toBe("A teammate");
  });

  it("returns null for missing, empty, oversized, or unknown tokens", async () => {
    await seedInvitation({ token: "known-token" });

    expect(await getInvitationPreview("missing-token")).toBeNull();
    expect(await getInvitationPreview("")).toBeNull();
    expect(await getInvitationPreview("x".repeat(257))).toBeNull();
  });

  it("returns null when the invitation's workspace no longer exists", async () => {
    const { workspace } = await seedInvitation({ token: "deleted-workspace" });
    await Workspace.deleteOne({ _id: workspace._id });

    expect(await getInvitationPreview("deleted-workspace")).toBeNull();
  });

  it("checks workspace membership safely", async () => {
    const { alice, workspace } = await seedInvitation();
    const bob = await makeUser("Bob");

    expect(
      await isWorkspaceMember(workspace._id.toString(), alice._id.toString()),
    ).toBe(true);
    expect(
      await isWorkspaceMember(workspace._id.toString(), bob._id.toString()),
    ).toBe(false);
    expect(await isWorkspaceMember("not-an-id", bob._id.toString())).toBe(false);
  });
});

describe("explicit invitation acceptance", () => {
  it("joins the workspace with the invited role and marks the invite accepted", async () => {
    const { workspace } = await seedInvitation({ role: "admin" });
    const bob = await makeUser("Bob");
    actAs(bob);

    const result = await acceptInvitation("invite-token");

    expect(result).toEqual({ success: true, workspaceSlug: "ws-a" });

    const membership = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: bob._id,
    }).lean();
    expect(membership?.role).toBe("admin");

    const invitation = await Invitation.findOne({
      token: "invite-token",
    }).lean();
    expect(invitation?.status).toBe("accepted");

    const activity = await Activity.findOne({
      action: "member_joined",
      userId: bob._id,
    }).lean();
    expect(activity).not.toBeNull();
    expect(activity?.metadata).toMatchObject({ role: "admin" });
  });

  it("requires authentication", async () => {
    await seedInvitation();
    actAs(null);

    const result = await acceptInvitation("invite-token");

    expect(result.success).toBe(false);
    expect(result.error).toBe("Please log in to continue");
    expect(await WorkspaceMember.countDocuments()).toBe(1);
  });

  it("rejects an account with a different email", async () => {
    const { workspace } = await seedInvitation();
    const carol = await makeUser("Carol");
    actAs(carol);

    const result = await acceptInvitation("invite-token");

    expect(result.success).toBe(false);
    expect(result.error).toBe(
      "This invitation was sent to a different email address",
    );
    expect(
      await WorkspaceMember.exists({
        workspaceId: workspace._id,
        userId: carol._id,
      }),
    ).toBeNull();
    expect(
      (await Invitation.findOne({ token: "invite-token" }).lean())?.status,
    ).toBe("pending");
  });

  it("rejects empty and oversized tokens without accepting an invite", async () => {
    await seedInvitation();
    const bob = await makeUser("Bob");
    actAs(bob);

    for (const token of ["", "x".repeat(257)]) {
      const result = await acceptInvitation(token);
      expect(result).toEqual({
        success: false,
        error: "Invitation is not valid or has expired",
      });
    }

    expect(
      (await Invitation.findOne({ token: "invite-token" }).lean())?.status,
    ).toBe("pending");
    expect(await WorkspaceMember.countDocuments()).toBe(1);
  });

  it("rejects an expired invitation", async () => {
    const { workspace } = await seedInvitation({
      expiresAt: new Date(Date.now() - 1000),
    });
    const bob = await makeUser("Bob");
    actAs(bob);

    const result = await acceptInvitation("invite-token");

    expect(result.success).toBe(false);
    expect(
      await WorkspaceMember.exists({
        workspaceId: workspace._id,
        userId: bob._id,
      }),
    ).toBeNull();
  });

  it("rejects an invitation whose workspace no longer exists", async () => {
    const { workspace } = await seedInvitation({ token: "dangling-token" });
    await Workspace.deleteOne({ _id: workspace._id });
    const bob = await makeUser("Bob");
    actAs(bob);

    const result = await acceptInvitation("dangling-token");

    expect(result).toEqual({
      success: false,
      error: "Invitation is not valid or has expired",
    });
    expect(await WorkspaceMember.countDocuments()).toBe(1);
  });

  it("rejects an already accepted invite when the user is not a member", async () => {
    const { workspace } = await seedInvitation({
      status: "accepted",
      token: "accepted-token",
    });
    const bob = await makeUser("Bob");
    actAs(bob);

    const result = await acceptInvitation("accepted-token");

    expect(result.success).toBe(false);
    expect(
      await WorkspaceMember.exists({
        workspaceId: workspace._id,
        userId: bob._id,
      }),
    ).toBeNull();
  });

  it("keeps an existing member's role and marks a pending invite accepted", async () => {
    const { workspace } = await seedInvitation({
      role: "member",
      token: "existing-member-token",
    });
    const bob = await makeUser("Bob");
    await addMember(workspace, bob, "admin");
    actAs(bob);

    const result = await acceptInvitation("existing-member-token");

    expect(result).toEqual({ success: true, workspaceSlug: "ws-a" });
    expect(await WorkspaceMember.countDocuments()).toBe(2);
    const membership = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: bob._id,
    }).lean();
    expect(membership?.role).toBe("admin");
    expect(
      (await Invitation.findOne({ token: "existing-member-token" }).lean())
        ?.status,
    ).toBe("accepted");
    expect(
      await Activity.countDocuments({
        action: "member_joined",
        userId: bob._id,
      }),
    ).toBe(0);
  });
});
