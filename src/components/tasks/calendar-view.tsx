"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Calendar, dateFnsLocalizer, type Event, type EventPropGetter } from "react-big-calendar";
import { format, getDay, parse, startOfWeek } from "date-fns";
import { enUS } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import "react-big-calendar/lib/css/react-big-calendar.css";
import type { TaskItem } from "@/lib/dal/task";
import EmptyState from "@/components/shared/empty-state";

interface TaskEvent extends Event {
  id: string;
  status: TaskItem["status"];
}

interface CalendarViewProps {
  tasks: TaskItem[];
  workspaceSlug: string;
  projectId: string;
}

const locales = { "en-US": enUS };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

const STATUS_COLORS: Record<TaskItem["status"], string> = {
  todo: "#94a3b8",
  "in-progress": "#3b82f6",
  "in-review": "#a855f7",
  done: "#22c55e",
};

export default function CalendarView({
  tasks,
  workspaceSlug,
  projectId,
}: CalendarViewProps) {
  const router = useRouter();

  const events = useMemo<TaskEvent[]>(() => {
    return tasks
      .filter((task) => Boolean(task.dueDate))
      .map((task) => {
        const date = new Date(task.dueDate as string);
        return {
          id: task._id,
          title: task.title,
          start: date,
          end: date,
          allDay: true,
          status: task.status,
        };
      });
  }, [tasks]);

  const handleSelectEvent = useCallback(
    (event: TaskEvent) => {
      router.push(`/${workspaceSlug}/projects/${projectId}/tasks/${event.id}`);
    },
    [router, workspaceSlug, projectId],
  );

  const eventPropGetter = useCallback<EventPropGetter<TaskEvent>>((event) => {
    const color = STATUS_COLORS[event.status];
    return {
      style: {
        backgroundColor: color,
        borderColor: color,
      },
    };
  }, []);

  if (tasks.length === 0) {
    return (
      <div className="p-6">
        <EmptyState
          icon={CalendarDays}
          title="No tasks yet"
          description="Add tasks with due dates to this project to see them on the calendar."
        />
      </div>
    );
  }

  const undatedCount = tasks.length - events.length;

  return (
    <div className="flex flex-col gap-3 p-6">
      <div
        className="rounded-lg border bg-card p-3"
        style={{ height: "75vh", minHeight: "560px" }}
      >
        <Calendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          titleAccessor="title"
          views={["month", "week", "agenda"]}
          defaultView="month"
          style={{ height: "100%" }}
          onSelectEvent={handleSelectEvent}
          eventPropGetter={eventPropGetter}
          popup
        />
      </div>

      {undatedCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {undatedCount} task{undatedCount === 1 ? "" : "s"} without a due
          date {undatedCount === 1 ? "isn't" : "aren't"} shown here.
        </p>
      )}
    </div>
  );
}
