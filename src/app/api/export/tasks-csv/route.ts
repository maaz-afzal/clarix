import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getAuthorizedProjectForExport } from "@/lib/dal/export";
import { buildTasksCsv } from "@/lib/export-csv";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Please log in to continue" },
      { status: 401 },
    );
  }

  const { searchParams } = request.nextUrl;
  const workspaceSlug = searchParams.get("workspaceSlug");
  const projectId = searchParams.get("projectId");

  if (!workspaceSlug || !projectId) {
    return NextResponse.json(
      { error: "workspaceSlug and projectId are required" },
      { status: 400 },
    );
  }

  const limit = checkRateLimit(`export:${session.user.id}`, 20, 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many export requests. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil((limit.resetAt - Date.now()) / 1000)),
        },
      },
    );
  }

  const data = await getAuthorizedProjectForExport(workspaceSlug, projectId);
  if (!data) {
    return NextResponse.json(
      { error: "Project not found or you don't have access" },
      { status: 404 },
    );
  }

  const csv = buildTasksCsv(data.tasks);
  const fileName = `${data.project.name.replace(/[^a-z0-9-]+/gi, "-")}-tasks.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
