export function formatActivityMessage(
  action: string,
  metadata: Record<string, unknown>,
  projectName?: string,
): string {
  const project = projectName ? ` in ${projectName}` : "";

  const taskTitle =
    typeof metadata.taskTitle === "string" ? metadata.taskTitle : undefined;
  const task = taskTitle ? `"${taskTitle}"` : null;

  switch (action) {
    case "task_created":
      return `created task "${metadata.taskTitle ?? "Untitled"}"${project}`;
    case "task_status_changed":
      return task
        ? `changed ${task} status from ${metadata.from} to ${metadata.to}${project}`
        : `changed status from ${metadata.from} to ${metadata.to}${project}`;
    case "task_assigned":
      return task
        ? `assigned ${task} to ${metadata.assigneeName ?? "someone"}${project}`
        : `assigned a task${project}`;
    case "comment_added":
      return task ? `added a comment on ${task}${project}` : "added a comment";
    case "dependency_added":
      return `added dependency: ${metadata.dependencyTitle ?? "a task"}${project}`;
    case "dependency_removed":
      return `removed dependency: ${metadata.dependencyTitle ?? "a task"}${project}`;
    case "member_joined":
      return "joined the workspace";
    case "invitation_sent":
      return `invited ${metadata.email ?? "someone"}${metadata.role ? ` as ${metadata.role}` : ""}`;
    case "member_removed":
      return metadata.memberName
        ? `removed ${metadata.memberName} from the workspace`
        : "removed a member";
    case "member_role_changed":
      return metadata.memberName
        ? `changed ${metadata.memberName}'s role from ${metadata.from} to ${metadata.to}`
        : "changed a member's role";
    default:
      return `${action.replace(/_/g, " ")}${project}`;
  }
}
