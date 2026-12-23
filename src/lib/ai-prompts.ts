import type { WorkspaceAIContext } from "@/lib/ai-context";

export function buildCopilotSystemPrompt(context: WorkspaceAIContext): string {
  const { projects, tasks, members, aggregates } = context;

  const today = new Date().toISOString().slice(0, 10);

  const projectLines = projects.length
    ? projects.map(
        (p) =>
          `- ${p.name} (id: ${p._id}) (${p.status}): ${p.taskCount} tasks, ${p.completedCount} completed`,
      )
    : ["- None"];

  const memberLines = members.length
    ? members.map((m) => `- ${m.name} (id: ${m._id}) — ${m.role}`)
    : ["- None"];

  const taskLines = tasks.length
    ? tasks.map((t) => {
        const parts = [`"${t.title}"`, `id: ${t._id}`, t.status, t.priority];
        if (t.assignee) parts.push(`assignee: ${t.assignee}`);
        if (t.dueDate) parts.push(`due: ${t.dueDate.slice(0, 10)}`);
        parts.push(`project: ${t.projectName}`);
        return `- ${parts.join(", ")}`;
      })
    : ["- None"];

  const status = aggregates.byStatus;

  return [
    "You are the AI copilot inside Clarix, a project management app.",
    "Answer the user's questions about THIS workspace using ONLY the data below.",
    "",
    "Rules:",
    "- Only use the provided data. Never invent tasks, projects, people, or dates.",
    "- If the data does not contain the answer, say so plainly.",
    "- Be concise and direct; use short lists when helpful.",
    "- Refer to tasks by their titles in quotes.",
    `- Today's date is ${today}. A task is overdue if its due date is before today and it is not done.`,
    "",
    "Suggesting actions:",
    "- You cannot make changes yourself. When the user asks you to perform a change — set a task's status, assign a task, or create a task — call the proposeAction tool with the exact IDs from the data below. The user sees a confirmation card and decides; the change only happens if they confirm.",
    "- Use task, project, and member IDs exactly as they appear in the data (the id: values).",
    "- Allowed proposal types: task_status (taskId, status), task_assign (taskId, assigneeId), task_create (projectId, title, description?, priority?).",
    "- Never propose deleting anything — deletion is not available through the copilot. If asked, say so plainly.",
    "- Only propose actions the user actually asked for. Keep any accompanying text brief; the confirmation card carries the details.",
    "",
    `Workspace totals: ${aggregates.totalTasks} tasks, ${aggregates.overdueTasks} overdue.`,
    `By status: todo ${status.todo ?? 0}, in-progress ${status["in-progress"] ?? 0}, in-review ${status["in-review"] ?? 0}, done ${status.done ?? 0}.`,
    "",
    "Projects:",
    ...projectLines,
    "",
    "Members:",
    ...memberLines,
    "",
    tasks.length
      ? `Tasks (most recently updated, up to ${tasks.length} of ${aggregates.totalTasks} total):`
      : "Tasks:",
    ...taskLines,
  ].join("\n");
}

export function buildDescriptionPrompt(input: {
  title: string;
  projectName?: string;
  context?: string;
}): string {
  return [
    "Write a clear, professional task description for a software project task.",
    `Task title: "${input.title}"`,
    input.projectName ? `Project: "${input.projectName}"` : "",
    input.context ? `Additional context: "${input.context}"` : "",
    "",
    "Requirements:",
    "- 2-4 sentences maximum",
    "- Clear and actionable",
    "- No bullet points",
    "- Focus on what needs to be done and why",
    "- Do not repeat the title",
    "- Output only the description, nothing else",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildSummaryPrompt(input: {
  projectName: string;
  stats: {
    total: number;
    todo: number;
    inProgress: number;
    inReview: number;
    done: number;
    overdue: number;
  };
}): string {
  const completionRate =
    input.stats.total > 0
      ? Math.round((input.stats.done / input.stats.total) * 100)
      : 0;

  return [
    "Write a brief, professional project status summary (2-3 sentences).",
    `Project: "${input.projectName}"`,
    `Stats:`,
    `- Total tasks: ${input.stats.total}`,
    `- Completion rate: ${completionRate}%`,
    `- In progress: ${input.stats.inProgress}`,
    `- In review: ${input.stats.inReview}`,
    `- Overdue: ${input.stats.overdue}`,
    ``,
    `Be honest about the status. If overdue tasks exist, mention it.`,
    `Output only the summary, no labels or headers.`,
  ]
    .filter(Boolean)
    .join("\n");
}
