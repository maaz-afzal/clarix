import { beforeEach, describe, expect, it } from "vitest";
import { markAllRead } from "@/actions/notification";
import Notification from "@/models/Notification";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

describe("markAllRead with a type filter", () => {
  it("only marks notifications of the given type as read", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    actAs(alice);

    await Notification.create([
      {
        userId: alice._id,
        workspaceId: workspace._id,
        type: "comment",
        message: "comment 1",
      },
      {
        userId: alice._id,
        workspaceId: workspace._id,
        type: "mention",
        message: "mention 1",
      },
    ]);

    const result = await markAllRead("ws-a", workspace._id.toString(), "comment");
    expect(result.success).toBe(true);

    const notifications = await Notification.find({ userId: alice._id }).lean();
    const comment = notifications.find((n) => n.type === "comment");
    const mention = notifications.find((n) => n.type === "mention");

    expect(comment?.isRead).toBe(true);
    expect(mention?.isRead).toBe(false);
  });

  it("marks every type as read when no type is given", async () => {
    const bob = await makeUser("Bob");
    const workspace = await makeWorkspace("ws-b", bob);
    actAs(bob);

    await Notification.create([
      {
        userId: bob._id,
        workspaceId: workspace._id,
        type: "comment",
        message: "comment 1",
      },
      {
        userId: bob._id,
        workspaceId: workspace._id,
        type: "mention",
        message: "mention 1",
      },
    ]);

    await markAllRead("ws-b", workspace._id.toString());

    const notifications = await Notification.find({ userId: bob._id }).lean();
    expect(notifications.every((n) => n.isRead)).toBe(true);
  });

  it("does not touch another user's notifications", async () => {
    const carol = await makeUser("Carol");
    const dave = await makeUser("Dave");
    const workspace = await makeWorkspace("ws-c", carol);
    await addMember(workspace, dave, "member");

    await Notification.create({
      userId: dave._id,
      workspaceId: workspace._id,
      type: "comment",
      message: "for dave",
    });

    actAs(carol);
    await markAllRead("ws-c", workspace._id.toString());

    const daveNotification = await Notification.findOne({ userId: dave._id }).lean();
    expect(daveNotification?.isRead).toBe(false);
  });
});
