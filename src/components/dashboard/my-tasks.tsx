import { CircleCheck } from "lucide-react";
import type { MyTask } from "@/lib/dal/dashboard";
import { getDueDateBucket } from "@/lib/my-task-groups";
import { EmptyState } from "./panel";
import { TaskRow } from "./task-row";

interface MyTasksProps {
  tasks: MyTask[];
  workspaceSlug: string;
}

export default function MyTasks({ tasks, workspaceSlug }: MyTasksProps) {
  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={CircleCheck}
        title="No tasks are assigned to you"
        text="Tasks assigned to you will appear here."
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
          status={task.status}
          dueDate={task.dueDate}
          isLate={getDueDateBucket(task.dueDate ?? undefined) === "overdue"}
        />
      ))}
    </ul>
  );
}
