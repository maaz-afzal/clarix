import { after } from "next/server";
import PusherServer from "pusher";
import mongoose from "mongoose";
import { env } from "@/env";
import connectDB from "@/lib/db";
import Project from "@/models/Project";
import WorkspaceMember from "@/models/WorkspaceMember";

const PROJECT_CHANNEL_PREFIX = "private-project-";
const USER_CHANNEL_PREFIX = "private-user-";
const WORKSPACE_CHANNEL_PREFIX = "private-workspace-";

const pusherServer =
  env.PUSHER_APP_ID && env.PUSHER_KEY && env.PUSHER_SECRET && env.PUSHER_CLUSTER
    ? new PusherServer({
        appId: env.PUSHER_APP_ID,
        key: env.PUSHER_KEY,
        secret: env.PUSHER_SECRET,
        cluster: env.PUSHER_CLUSTER,
        useTLS: true,
      })
    : null;

export function isPusherConfigured(): boolean {
  return pusherServer !== null;
}

export function projectChannel(projectId: string): string {
  return `${PROJECT_CHANNEL_PREFIX}${projectId}`;
}

export function userChannel(userId: string): string {
  return `${USER_CHANNEL_PREFIX}${userId}`;
}

export function workspaceChannel(workspaceId: string): string {
  return `${WORKSPACE_CHANNEL_PREFIX}${workspaceId}`;
}

export async function isAuthorizedForChannel(
  channel: string,
  userId: string,
): Promise<boolean> {
  if (channel.startsWith(USER_CHANNEL_PREFIX)) {
    return channel === userChannel(userId);
  }

  if (channel.startsWith(PROJECT_CHANNEL_PREFIX)) {
    const projectId = channel.slice(PROJECT_CHANNEL_PREFIX.length);
    if (!mongoose.isValidObjectId(projectId)) return false;

    await connectDB();

    const project = await Project.findOne({
      _id: projectId,
      deletedAt: null,
    })
      .select("workspaceId")
      .lean();
    if (!project) return false;

    const membership = await WorkspaceMember.findOne({
      workspaceId: project.workspaceId,
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();

    return Boolean(membership);
  }

  if (channel.startsWith(WORKSPACE_CHANNEL_PREFIX)) {
    const workspaceId = channel.slice(WORKSPACE_CHANNEL_PREFIX.length);
    if (!mongoose.isValidObjectId(workspaceId)) return false;

    await connectDB();

    const membership = await WorkspaceMember.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();

    return Boolean(membership);
  }

  return false;
}

export async function broadcastProjectUpdate(projectId: string): Promise<void> {
  if (!pusherServer) return;

  try {
    await pusherServer.trigger(projectChannel(projectId), "task-changed", {});
  } catch (error) {
    console.error("Pusher broadcast error (project):", error);
  }
}

export async function broadcastWorkspaceUpdate(
  workspaceId: string,
): Promise<void> {
  if (!pusherServer) return;

  try {
    await pusherServer.trigger(
      workspaceChannel(workspaceId),
      "members-changed",
      {},
    );
  } catch (error) {
    console.error("Pusher broadcast error (workspace):", error);
  }
}

export function scheduleWorkspaceBroadcast(workspaceId: string): void {
  try {
    after(() => broadcastWorkspaceUpdate(workspaceId));
  } catch (error) {
    console.error("Could not schedule Pusher broadcast:", error);
  }
}

export async function broadcastNewNotification(userId: string): Promise<void> {
  if (!pusherServer) return;

  try {
    await pusherServer.trigger(userChannel(userId), "notification-created", {});
  } catch (error) {
    console.error("Pusher broadcast error (notification):", error);
  }
}

export function scheduleProjectBroadcast(projectId: string): void {
  try {
    after(() => broadcastProjectUpdate(projectId));
  } catch (error) {
    console.error("Could not schedule Pusher broadcast:", error);
  }
}

export function authorizePusherChannel(socketId: string, channel: string) {
  if (!pusherServer) {
    throw new Error("Pusher is not configured");
  }

  return pusherServer.authorizeChannel(socketId, channel);
}
