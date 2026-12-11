import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { authorizePusherChannel, isAuthorizedForChannel } from "@/lib/pusher";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Please log in to continue" },
      { status: 401 },
    );
  }

  const formData = await request.formData();
  const socketId = formData.get("socket_id")?.toString();
  const channel = formData.get("channel_name")?.toString();

  if (!socketId || !channel) {
    return NextResponse.json(
      { error: "socket_id and channel_name are required" },
      { status: 400 },
    );
  }

  const authorized = await isAuthorizedForChannel(channel, session.user.id);
  if (!authorized) {
    return NextResponse.json(
      { error: "You don't have access to this channel" },
      { status: 403 },
    );
  }

  try {
    const response = authorizePusherChannel(socketId, channel);
    return NextResponse.json(response);
  } catch (error) {
    console.error("Pusher auth error:", error);
    return NextResponse.json(
      { error: "Could not authorize channel" },
      { status: 500 },
    );
  }
}
