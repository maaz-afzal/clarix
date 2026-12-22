import { getTaskComments, getTaskActivity } from "@/lib/dal/comments";
import { getWorkspaceMembers } from "@/lib/dal/members";
import { getTaskAttachments } from "@/lib/dal/attachments";
import { getLabelsByWorkspace } from "@/lib/dal/label";
import { getTasksByProject, type TaskItem } from "@/lib/dal/task";
import { canModifyTask, type MemberRole } from "@/lib/authorization";
import CommentSection from "./comment-section";
import ActivityLog from "./activity-log";
import TaskEditSidebar from "./task-edit-sidebar";
import TaskDependencies from "./task-dependencies";
import AttachmentsSection from "./attachments-section";
import AIBreakdownPanel from "@/components/ai/ai-breakdown-panel";

interface CommonProps {
  task: TaskItem;
  workspaceSlug: string;
  projectId: string;
}

export async function TaskComments({
  task,
  workspaceSlug,
  user,
  role,
}: CommonProps & {
  user: { id: string; name: string; image?: string };
  role: string;
}) {
  const comments = await getTaskComments(task._id);

  return (
    <CommentSection
      comments={comments}
      workspaceSlug={workspaceSlug}
      taskId={task._id}
      currentUserId={user.id}
      currentUserName={user.name}
      currentUserImage={user.image}
      currentUserRole={role}
    />
  );
}

export async function TaskActivity({ task }: { task: TaskItem }) {
  const activities = await getTaskActivity(task._id);
  if (activities.length === 0) return null;

  return (
    <div className="border-t pt-6">
      <h3 className="mb-4 text-sm font-semibold">Activity</h3>
      <ActivityLog activities={activities} />
    </div>
  );
}

export async function TaskSidebarPanels({
  task,
  workspaceSlug,
  projectId,
  workspaceId,
  currentUserId,
  currentRole,
}: CommonProps & {
  workspaceId: string;
  currentUserId: string;
  currentRole: string;
}) {
  const [members, attachments, projectTasks, labels] = await Promise.all([
    getWorkspaceMembers(workspaceId),
    getTaskAttachments(task._id),
    getTasksByProject(projectId),
    getLabelsByWorkspace(workspaceId),
  ]);

  const canModify = canModifyTask(
    task,
    currentUserId,
    currentRole as MemberRole,
  );

  return (
    <>
      <TaskEditSidebar
        task={task}
        members={members}
        labels={labels}
        workspaceSlug={workspaceSlug}
      />
      <div className="mt-4 border-t pt-4">
        <TaskDependencies
          task={task}
          workspaceSlug={workspaceSlug}
          projectId={projectId}
          projectTasks={projectTasks.map((t) => ({
            _id: t._id,
            title: t.title,
            status: t.status,
          }))}
          canModify={canModify}
        />
      </div>
      <div className="mt-4 border-t pt-4">
        <AIBreakdownPanel task={task} workspaceSlug={workspaceSlug} />
      </div>
      <div className="mt-4 border-t pt-4">
        <AttachmentsSection
          initialAttachments={attachments}
          workspaceSlug={workspaceSlug}
          taskId={task._id}
          projectId={projectId}
        />
      </div>
    </>
  );
}
