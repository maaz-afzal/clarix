import { FileSpreadsheet, FileText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

interface WorkspaceExportButtonsProps {
  workspaceSlug: string;
}

export default function WorkspaceExportButtons({
  workspaceSlug,
}: WorkspaceExportButtonsProps) {
  const query = `workspaceSlug=${encodeURIComponent(workspaceSlug)}`;

  return (
    <div className="flex items-center gap-2">
      <a
        href={`/api/export/workspace-tasks-csv?${query}`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <FileSpreadsheet className="size-4" aria-hidden="true" />
        Export CSV
      </a>
      <a
        href={`/api/export/workspace-report-pdf?${query}`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <FileText className="size-4" aria-hidden="true" />
        Export PDF
      </a>
    </div>
  );
}
