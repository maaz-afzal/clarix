import { beforeEach, describe, expect, it } from "vitest";
import { markAllRead, markNotificationRead } from "@/actions/notification";
import Notification from "@/models/Notification";
import { actAs, addMember, makeUser, makeWorkspace, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

describe("markNotificationRead", () => {
  it("marks a user's notification in the verified workspace as read", async () => {
    const alice = await makeUser("Alice");
    const workspace = await makeWorkspace("ws-a", alice);
    actAs(alice);

    const notification = await Notification.create({
      userId: alice._id,
      workspaceId: workspace._id,
      type: "mention",
      message: "You were mentioned",
    });

    const result = await markNotificationRead("ws-a", notification._id.toString());

    expect(result.success).toBe(true);

    const updated = await Notification.findById(notification._id).lean();
    expect(updated?.isRead).toBe(true);
  });

  it("cannot mark a notification from another workspace as read using a different slug", async () => {
    const alice = await makeUser("Alice");
    await makeWorkspace("ws-a", alice);
    const workspaceB = await makeWorkspace("ws-b", alice);

    await Notification.create({
      userId: alice._id,
      workspaceId: workspaceB._id,
      type: "mention",
      message: "Workspace B notification",
    });

    actAs(alice);
    const result = await markNotificationRead(
      "ws-a",
      (await Notification.findOne({
        userId: alice._id,
        workspaceId: workspaceB._id,
      }))!._id.toString(),
    );

    expect(result.success).toBe(false);

    const notification = await Notification.findOne({
      workspaceId: workspaceB._id,
    }).lean();
    expect(notification?.isRead).toBe(false);
  });

  it("does not mark another user's notification as read", async () => {
    const alice = await makeUser("Alice");
    const bob = await makeUser("Bob");
    const workspace = await makeWorkspace("ws-a", alice);
    await addMember(workspace, bob, "member");

    const notification = await Notification.create({
      userId: bob._id,
      workspaceId: workspace._id,
      type: "mention",
      message: "Bob's notification",
    });

    actAs(alice);
    const result = await markNotificationRead("ws-a", notification._id.toString());

    expect(result.success).toBe(false);

    const updated = await Notification.findById(notification._id).lean();
    expect(updated?.isRead).toBe(false);
  });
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

    const result = await markAllRead("ws-a", "comment");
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

    await markAllRead("ws-b");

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
    await markAllRead("ws-c");

    const daveNotification = await Notification.findOne({ userId: dave._id }).lean();
    expect(daveNotification?.isRead).toBe(false);
  });

  it("does not touch notifications from another workspace for the same user", async () => {
    const alice = await makeUser("Alice");
    const workspaceA = await makeWorkspace("ws-a", alice);
    const workspaceB = await makeWorkspace("ws-b", alice);

    await Notification.create({
      userId: alice._id,
      workspaceId: workspaceA._id,
      type: "comment",
      message: "workspace A notification",
    });
    await Notification.create({
      userId: alice._id,
      workspaceId: workspaceB._id,
      type: "comment",
      message: "workspace B notification",
    });

    actAs(alice);
    await markAllRead("ws-a");

    const workspaceANotifications = await Notification.find({
      userId: alice._id,
      workspaceId: workspaceA._id,
    }).lean();
    const workspaceBNotifications = await Notification.find({
      userId: alice._id,
      workspaceId: workspaceB._id,
    }).lean();

    expect(workspaceANotifications.every((n) => n.isRead)).toBe(true);
    expect(workspaceBNotifications.every((n) => !n.isRead)).toBe(true);
  });
});
