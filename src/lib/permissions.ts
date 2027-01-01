export type MemberRole = "owner" | "admin" | "member";

const PERMISSIONS = {
  workspace_delete: ["owner"],
  workspace_update: ["owner", "admin"],
  member_invite: ["owner", "admin"],
  member_remove: ["owner", "admin"],
  member_role_change: ["owner"],
  label_manage: ["owner", "admin"],
  project_create: ["owner", "admin"],
  project_update: ["owner", "admin"],
  project_delete: ["owner", "admin"],
  project_view: ["owner", "admin", "member"],
  task_create: ["owner", "admin", "member"],
  task_update_own: ["owner", "admin", "member"],
  task_update_any: ["owner", "admin"],
  task_delete: ["owner", "admin"],
  task_assign: ["owner", "admin"],
  comment_create: ["owner", "admin", "member"],
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

export function roleWithArticle(role: MemberRole | string): string {
  if (role === "owner") return "the owner";
  if (role === "admin") return "an admin";
  return "a member";
}

export const ROLE_SHORT_DESCRIPTION: Record<MemberRole, string> = {
  owner:
    "Full control — workspace settings, members, labels, projects, and all tasks",
  admin: "Manages members, labels, projects, and all tasks",
  member: "Creates tasks, comments, and edits their own work",
};

export const ROLE_PERMISSION_SUMMARY: Record<MemberRole, string[]> = {
  owner: [
    "Delete the workspace and change member roles",
    "Invite and remove members",
    "Manage labels",
    "Create, edit, archive, and delete projects",
    "Create, edit, assign, and delete any task",
    "Comment on tasks",
  ],
  admin: [
    "Invite and remove members",
    "Manage labels",
    "Create, edit, archive, and delete projects",
    "Create, edit, assign, and delete any task",
    "Comment on tasks",
  ],
  member: [
    "View all projects and tasks",
    "Create tasks",
    "Edit tasks they created or are assigned to",
    "Comment on tasks",
  ],
};

export function hasPermission(
  role: MemberRole,
  permission: Permission,
): boolean {
  return (PERMISSIONS[permission] as readonly string[]).includes(role);
}

interface TaskOwnership {
  createdBy: { toString(): string };
  assigneeId?: { toString(): string } | null;
}

export function canModifyTask(
  task: TaskOwnership,
  userId: string,
  role: MemberRole,
): boolean {
  if (hasPermission(role, "task_update_any")) return true;
  if (task.createdBy.toString() === userId) return true;
  return task.assigneeId?.toString() === userId;
}
