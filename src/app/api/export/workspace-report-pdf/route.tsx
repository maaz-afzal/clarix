import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { auth } from "@/lib/auth";
import { getAuthorizedWorkspaceReport } from "@/lib/dal/export";
import { WorkspaceReportDocument } from "@/lib/pdf/workspace-report";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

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

  if (!workspaceSlug) {
    return NextResponse.json(
      { error: "workspaceSlug is required" },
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

  const data = await getAuthorizedWorkspaceReport(workspaceSlug);
  if (!data) {
    return NextResponse.json(
      { error: "Workspace not found or you don't have access" },
      { status: 404 },
    );
  }

  const buffer = await renderToBuffer(<WorkspaceReportDocument {...data} />);
  const fileName = `${data.workspace.name.replace(/[^a-z0-9-]+/gi, "-")}-report.pdf`;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
