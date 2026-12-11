import { after } from "next/server";
import PusherServer from "pusher";
import mongoose from "mongoose";
import { env } from "@/env";
import connectDB from "@/lib/db";
import Project from "@/models/Project";
import WorkspaceMember from "@/models/WorkspaceMember";

const PROJECT_CHANNEL_PREFIX = "private-project-";
const USER_CHANNEL_PREFIX = "private-user-";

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

// Channel name se hi decide hota hai kaunsa tenant check chahiye:
// - user channel: sirf apna hi
// - project channel: usi workspace ka member hona zaroori (tenant isolation
//   yahin enforce hoti hai, jaisa baaki DAL functions mein hota hai)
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

    const project = await Project.findById(projectId)
      .select("workspaceId")
      .lean();
    if (!project) return false;

    const membership = await WorkspaceMember.findOne({
      workspaceId: project.workspaceId,
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();

    return Boolean(membership);
  }

  return false;
}

// Best-effort: Pusher configure na ho, ya trigger fail ho jaye, to bhi
// caller (task actions, notifications) ka flow kabhi iski wajah se nahi rukta.
export async function broadcastProjectUpdate(projectId: string): Promise<void> {
  if (!pusherServer) return;

  try {
    await pusherServer.trigger(projectChannel(projectId), "task-changed", {});
  } catch (error) {
    console.error("Pusher broadcast error (project):", error);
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

// Task actions ke liye: broadcast ko request ke response ke baad chalata hai
// (Pusher ke network round-trip ka wait kiye bina action turant return ho
// jaaye), `after` ki request-scope requirement ko bhi handle karta hai
// (jaise test environment mein) taake caller kabhi crash na ho.
export function scheduleProjectBroadcast(projectId: string): void {
  try {
    after(() => broadcastProjectUpdate(projectId));
  } catch (error) {
    console.error("Could not schedule Pusher broadcast:", error);
  }
}

// /api/pusher/auth route isko call karta hai - tenant/ownership check
// pehle ho chuka hota hai, ye sirf Pusher ka signed auth response banata hai.
export function authorizePusherChannel(socketId: string, channel: string) {
  if (!pusherServer) {
    throw new Error("Pusher is not configured");
  }

  // Plain private channel hai (presence nahi), isliye channel_data
  // zaroori nahi - tenant/ownership check caller (auth route) mein
  // pehle ho chuka hota hai.
  return pusherServer.authorizeChannel(socketId, channel);
}
