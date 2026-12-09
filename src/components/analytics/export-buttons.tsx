import { FileSpreadsheet, FileText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

interface ExportButtonsProps {
  workspaceSlug: string;
  projectId: string;
}

export default function ExportButtons({ workspaceSlug, projectId }: ExportButtonsProps) {
  const query = `workspaceSlug=${encodeURIComponent(workspaceSlug)}&projectId=${encodeURIComponent(projectId)}`;

  return (
    <div className="flex items-center gap-2">
      <a
        href={`/api/export/tasks-csv?${query}`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <FileSpreadsheet className="size-4" aria-hidden="true" />
        Export CSV
      </a>
      <a
        href={`/api/export/project-report-pdf?${query}`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <FileText className="size-4" aria-hidden="true" />
        Export PDF
      </a>
    </div>
  );
}
