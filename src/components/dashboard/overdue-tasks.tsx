import { PartyPopper } from "lucide-react";
import type { OverdueTask } from "@/lib/dal/dashboard";
import { EmptyState } from "./panel";
import { TaskRow } from "./task-row";

interface OverdueTasksProps {
  tasks: OverdueTask[];
  workspaceSlug: string;
}

export default function OverdueTasks({
  tasks,
  workspaceSlug,
}: OverdueTasksProps) {
  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={PartyPopper}
        title="Nothing is overdue"
        text="Every dated task is on track."
      />
    );
  }

  return (
    <ul className="divide-y">
      {tasks.map((task) => (
        <TaskRow
          key={task._id}
          href={`/${workspaceSlug}/projects/${task.projectId}/tasks/${task._id}`}
          title={task.title}
          projectName={task.projectName}
          priority={task.priority}
          dueDate={task.dueDate}
          isLate
        />
      ))}
    </ul>
  );
}
