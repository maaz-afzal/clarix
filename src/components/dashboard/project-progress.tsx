import Link from "next/link";
import { FolderKanban } from "lucide-react";
import type { ProjectProgress } from "@/lib/dal/dashboard";
import { EmptyState } from "./panel";

interface ProjectProgressProps {
  projects: ProjectProgress[];
  workspaceSlug: string;
}

export default function ProjectProgressList({
  projects,
  workspaceSlug,
}: ProjectProgressProps) {
  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No active projects"
        text="Create a project to start tracking progress."
      />
    );
  }

  return (
    <ul className="grid gap-px bg-border sm:grid-cols-2">
      {projects.map((project) => (
        <li key={project._id} className="bg-card sm:last:odd:col-span-2">
          <Link
            href={`/${workspaceSlug}/projects/${project._id}`}
            className="block h-full px-5 py-4 transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex items-center gap-2.5">
              <span
                className="size-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: project.color }}
              />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {project.name}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {project.percentage}%
              </span>
            </span>
            <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${project.percentage}%`,
                  backgroundColor: project.color,
                }}
              />
            </span>
            <span className="mt-2 block text-xs text-muted-foreground">
              {project.completed} of {project.total} tasks done
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
