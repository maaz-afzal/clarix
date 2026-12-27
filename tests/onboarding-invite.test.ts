import { beforeEach, describe, expect, it } from "vitest";
import { inviteMember } from "@/actions/members";
import { getOnboardingSummary } from "@/lib/dal/onboarding";
import Invitation from "@/models/Invitation";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

beforeEach(resetDb);

describe("onboarding invites", () => {
  it("returns a link for the invitation that was created", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    actAs(alice);

    const result = await inviteMember("ws-a", {
      email: "carol@test.dev",
      role: "member",
    });

    const invitation = await Invitation.findOne().lean();
    expect(result.success).toBe(true);
    expect(result.inviteUrl).toContain(`/invite/${invitation!.token}`);

    const summary = await getOnboardingSummary(workspace._id.toString());
    expect(summary).toMatchObject({ members: 1, invites: 1, projects: 0 });
  });

  it("gives no link to someone who may not invite", async () => {
    const alice = await makeUser("Alice");
    const bob = await makeUser("Bob");
    const workspace = await makeWorkspace("ws-a", alice);
    await addMember(workspace, bob, "member");
    actAs(bob);

    const result = await inviteMember("ws-a", {
      email: "carol@test.dev",
      role: "member",
    });

    expect(result.success).toBe(false);
    expect(result.inviteUrl).toBeUndefined();
    expect(await Invitation.countDocuments()).toBe(0);
  });
});
