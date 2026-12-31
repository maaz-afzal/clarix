import { NextRequest, NextResponse } from "next/server";
import { purgeExpiredTrashForAllWorkspaces } from "@/lib/trash-purge";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured" },
      { status: 503 },
    );
  }

  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await purgeExpiredTrashForAllWorkspaces();
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error("Trash retention cron error:", error);
    return NextResponse.json(
      { error: "Could not purge expired Trash" },
      { status: 500 },
    );
  }
}
