import { Suspense } from "react";
import Link from "next/link";
import { requireWorkspaceMember } from "@/lib/authorization";
import {
  getDashboardStats,
  getProjectsProgress,
  getOverdueTasks,
  getRecentActivity,
  getMyTasks,
} from "@/lib/dal/dashboard";
import StatsCards from "@/components/dashboard/stats-cards";
import ProjectProgressList from "@/components/dashboard/project-progress";
import OverdueTasks from "@/components/dashboard/overdue-tasks";
import ActivityFeed from "@/components/dashboard/activity-feed";
import MyTasks from "@/components/dashboard/my-tasks";
import ProductTour from "@/components/tour/product-tour";
import { scheduleDueDateCheck } from "@/lib/reminders";
import { Skeleton } from "@/components/ui/skeleton";
import { Panel } from "@/components/dashboard/panel";
import {
  PRIMARY_ACTION,
  SECONDARY_ACTION,
} from "@/components/shared/error-state";
import { FolderKanban, ListTodo } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

async function DashboardStats({
  workspaceId,
  workspaceSlug,
}: {
  workspaceId: string;
  workspaceSlug: string;
}) {
  const stats = await getDashboardStats(workspaceId);
  return <StatsCards stats={stats} workspaceSlug={workspaceSlug} />;
}

async function DashboardProjects({
  workspaceId,
  workspaceSlug,
}: {
  workspaceId: string;
  workspaceSlug: string;
}) {
  const projects = await getProjectsProgress(workspaceId);
  return (
    <ProjectProgressList projects={projects} workspaceSlug={workspaceSlug} />
  );
}

async function DashboardOverdue({
  workspaceId,
  workspaceSlug,
}: {
  workspaceId: string;
  workspaceSlug: string;
}) {
  const tasks = await getOverdueTasks(workspaceId);
  return <OverdueTasks tasks={tasks} workspaceSlug={workspaceSlug} />;
}

async function DashboardActivity({ workspaceId }: { workspaceId: string }) {
  const activities = await getRecentActivity(workspaceId);
  return <ActivityFeed activities={activities} />;
}

async function DashboardMyTasks({
  workspaceId,
  userId,
  workspaceSlug,
}: {
  workspaceId: string;
  userId: string;
  workspaceSlug: string;
}) {
  const tasks = await getMyTasks(workspaceId, userId);
  return <MyTasks tasks={tasks} workspaceSlug={workspaceSlug} />;
}

function StatsSkeleton() {
  return <Skeleton className="h-32 w-full rounded-2xl" />;
}

function SectionSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11 w-full rounded-lg" />
      ))}
    </div>
  );
}

type Props = {
  params: Promise<{ workspaceSlug: string }>;
  searchParams: Promise<{ tour?: string }>;
};

export default async function DashboardPage({ params, searchParams }: Props) {
  const { workspaceSlug } = await params;
  const { tour } = await searchParams;
  const { user, membership } = await requireWorkspaceMember(workspaceSlug);
  const { workspaceId, workspaceName } = membership;
  const userId = user.id;

  scheduleDueDateCheck(workspaceId, workspaceSlug);

  const firstName = user.name?.split(" ")[0];
  const base = `/${workspaceSlug}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Here is what is happening in {workspaceName}.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`${base}/my-tasks`}
            className={`${SECONDARY_ACTION} gap-2`}
          >
            <ListTodo className="size-4" aria-hidden />
            My tasks
          </Link>
          <Link href={`${base}/projects`} className={`${PRIMARY_ACTION} gap-2`}>
            <FolderKanban className="size-4" aria-hidden />
            Projects
          </Link>
        </div>
      </div>

      <div data-tour="stats">
        <Suspense fallback={<StatsSkeleton />}>
          <DashboardStats
            workspaceId={workspaceId}
            workspaceSlug={workspaceSlug}
          />
        </Suspense>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Panel
            title="My tasks"
            href={`${base}/my-tasks`}
            data-tour="my-tasks"
          >
            <Suspense fallback={<SectionSkeleton rows={4} />}>
              <DashboardMyTasks
                workspaceId={workspaceId}
                userId={userId}
                workspaceSlug={workspaceSlug}
              />
            </Suspense>
          </Panel>

          <Panel title="Project progress" href={`${base}/projects`}>
            <Suspense fallback={<SectionSkeleton rows={3} />}>
              <DashboardProjects
                workspaceId={workspaceId}
                workspaceSlug={workspaceSlug}
              />
            </Suspense>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel title="Overdue">
            <Suspense fallback={<SectionSkeleton rows={3} />}>
              <DashboardOverdue
                workspaceId={workspaceId}
                workspaceSlug={workspaceSlug}
              />
            </Suspense>
          </Panel>

          <Panel
            title="Recent activity"
            href={`${base}/activity`}
            data-tour="activity"
          >
            <Suspense fallback={<SectionSkeleton rows={5} />}>
              <DashboardActivity workspaceId={workspaceId} />
            </Suspense>
          </Panel>
        </div>
      </div>

      <ProductTour forceStart={tour === "1"} />
    </div>
  );
}
