import type { ITask } from "@/models/Task";

type TaskStatus = ITask["status"];
type TaskPriority = ITask["priority"];

export const TEMPLATE_IDS = [
  "sample",
  "software",
  "marketing",
  "student",
  "client",
  "blank",
] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface StarterTask {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignToCreator?: boolean;
  dueInDays?: number;
}

export interface StarterTemplate {
  label: string;
  summary: string;
  projectName: string;
  projectDescription: string;
  tasks: StarterTask[];
  welcomeComment?: string;
}

function task(
  status: TaskStatus,
  priority: TaskPriority,
  title: string,
  description: string,
  extra: Partial<StarterTask> = {},
): StarterTask {
  return { status, priority, title, description, ...extra };
}

export const STARTER_TEMPLATES: Record<TemplateId, StarterTemplate> = {
  sample: {
    label: "Explore Clarix",
    summary: "A guided tour of the main features",
    projectName: "Sample Project",
    projectDescription:
      "This is a sample project to help you try out Clarix's main features. Explore it freely, and delete it whenever you're ready (project menu, then Delete).",
    welcomeComment:
      "Welcome to Clarix! This is a sample comment. You can comment on any task, attach files, and mention teammates with @.",
    tasks: [
      task(
        "done",
        "low",
        "Read the welcome guide",
        "You're all set up! This task is already done, a small demo of how completed work looks.",
      ),
      task(
        "in-progress",
        "medium",
        "Explore the Kanban board",
        "Open this project's board view and drag tasks between columns. Status updates save instantly.",
      ),
      task(
        "todo",
        "high",
        "Create your first real project",
        'Head to the Projects page and create a project for your actual work. This task is assigned to you, so it also shows under "My Tasks" on your dashboard.',
        { assignToCreator: true },
      ),
      task(
        "todo",
        "medium",
        "Invite your teammates",
        "Go to Settings, then Members, and invite your team by email. They'll get an invitation link.",
      ),
      task(
        "todo",
        "low",
        "Try AI task tools",
        "While creating a task, try the AI description generator, task breakdown, and priority suggester.",
      ),
      task(
        "todo",
        "medium",
        "Check your dashboard",
        "Your dashboard shows progress, overdue work, and recent activity. This task has a due date, so it also appears on the calendar.",
        { dueInDays: 3 },
      ),
    ],
  },
  software: {
    label: "Software",
    summary: "Plan, build, review and release",
    projectName: "Product Launch",
    projectDescription: "Track the work from first plan to release.",
    tasks: [
      task(
        "done",
        "medium",
        "Agree on the first release",
        "Write down what is in and what waits.",
      ),
      task(
        "in-progress",
        "high",
        "Set up the repository",
        "Add the README, linting and CI.",
        { assignToCreator: true },
      ),
      task(
        "todo",
        "high",
        "Design the data model",
        "List the entities and how they relate.",
        { dueInDays: 3 },
      ),
      task(
        "todo",
        "medium",
        "Build the sign in flow",
        "Cover sign up, sign in and password reset.",
      ),
      task(
        "todo",
        "low",
        "Write release notes",
        "Explain the changes in plain words.",
        { dueInDays: 14 },
      ),
    ],
  },
  marketing: {
    label: "Marketing",
    summary: "Campaigns, content and deadlines",
    projectName: "Launch Campaign",
    projectDescription: "Plan and ship a campaign with your team.",
    tasks: [
      task(
        "done",
        "medium",
        "Define the audience",
        "Who is this for and what do they need?",
      ),
      task(
        "in-progress",
        "high",
        "Draft the key message",
        "One sentence the whole campaign repeats.",
        { assignToCreator: true },
      ),
      task(
        "todo",
        "high",
        "Plan the content calendar",
        "Choose channels and publishing dates.",
        { dueInDays: 4 },
      ),
      task(
        "todo",
        "medium",
        "Design social graphics",
        "Prepare sizes for each channel.",
      ),
      task(
        "todo",
        "low",
        "Review the results",
        "Compare the numbers with the goal.",
        { dueInDays: 21 },
      ),
    ],
  },
  student: {
    label: "Student project",
    summary: "Research, work and submission",
    projectName: "Semester Project",
    projectDescription: "Keep your group on track until submission day.",
    tasks: [
      task(
        "done",
        "medium",
        "Choose the topic",
        "Confirm it with your teacher.",
      ),
      task(
        "in-progress",
        "high",
        "Collect sources",
        "Note where each fact comes from.",
        { assignToCreator: true },
      ),
      task(
        "todo",
        "high",
        "Write the first draft",
        "Cover every required section.",
        { dueInDays: 7 },
      ),
      task(
        "todo",
        "medium",
        "Prepare the slides",
        "Keep one idea on each slide.",
      ),
      task(
        "todo",
        "high",
        "Final check and submit",
        "Check the format and file name.",
        { dueInDays: 14 },
      ),
    ],
  },
  client: {
    label: "Client work",
    summary: "Scope, delivery and feedback",
    projectName: "Client Project",
    projectDescription: "Manage one client job from brief to handover.",
    tasks: [
      task(
        "done",
        "medium",
        "Hold the kickoff call",
        "Record goals and contacts.",
      ),
      task(
        "in-progress",
        "high",
        "Confirm scope and timeline",
        "Get written approval before starting.",
        { assignToCreator: true },
      ),
      task(
        "todo",
        "high",
        "Deliver the first version",
        "Share it with clear notes.",
        { dueInDays: 7 },
      ),
      task(
        "todo",
        "medium",
        "Apply client feedback",
        "Group the changes before starting.",
      ),
      task(
        "todo",
        "low",
        "Hand over and close",
        "Send files, access details and the invoice.",
        { dueInDays: 21 },
      ),
    ],
  },
  blank: {
    label: "Start blank",
    summary: "An empty workspace, set up your way",
    projectName: "",
    projectDescription: "",
    tasks: [],
  },
};
