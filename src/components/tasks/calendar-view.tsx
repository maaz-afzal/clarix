"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Calendar,
  dateFnsLocalizer,
  type Event,
  type EventPropGetter,
} from "react-big-calendar";
import withDragAndDrop, {
  type EventInteractionArgs,
} from "react-big-calendar/lib/addons/dragAndDrop";
import { format, getDay, parse, startOfWeek } from "date-fns";
import { enUS } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "react-big-calendar/lib/addons/dragAndDrop/styles.css";
import type { TaskItem } from "@/lib/dal/task";
import type { MemberRole } from "@/lib/permissions";
import { canModifyTask } from "@/lib/permissions";
import { updateTask } from "@/actions/task";
import { callAction } from "@/lib/call-action";
import EmptyState from "@/components/shared/empty-state";

interface TaskEvent extends Event {
  id: string;
  status: TaskItem["status"];
  createdBy: string;
  assigneeId?: string;
}

interface CalendarViewProps {
  tasks: TaskItem[];
  workspaceSlug: string;
  projectId: string;
  currentUserId: string;
  role: string;
}

const locales = { "en-US": enUS };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

const DnDCalendar = withDragAndDrop<TaskEvent>(Calendar);
const STATUS_COLORS: Record<TaskItem["status"], string> = {
  todo: "#94a3b8",
  "in-progress": "#3b82f6",
  "in-review": "#a855f7",
  done: "#22c55e",
};

export default function CalendarView({
  tasks: initialTasks,
  workspaceSlug,
  projectId,
  currentUserId,
  role,
}: CalendarViewProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [prevInitialTasks, setPrevInitialTasks] = useState(initialTasks);
  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }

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
          createdBy: task.createdBy,
          assigneeId: task.assigneeId,
        };
      });
  }, [tasks]);

  const handleSelectEvent = useCallback(
    (event: TaskEvent) => {
      router.push(`/${workspaceSlug}/projects/${projectId}/tasks/${event.id}`);
    },
    [router, workspaceSlug, projectId],
  );

  const canDragEvent = useCallback(
    (event: TaskEvent) =>
      canModifyTask(
        { createdBy: event.createdBy, assigneeId: event.assigneeId },
        currentUserId,
        role as MemberRole,
      ),
    [currentUserId, role],
  );

  const handleEventDrop = useCallback(
    ({ event, start }: EventInteractionArgs<TaskEvent>) => {
      if (!canDragEvent(event)) {
        toast.error("You don't have permission to reschedule this task");
        return;
      }

      const newDueDate = new Date(start);
      const previousTasks = tasks;
      setTasks((current) =>
        current.map((task) =>
          task._id === event.id
            ? { ...task, dueDate: newDueDate.toISOString() }
            : task,
        ),
      );

      callAction(() =>
        updateTask(workspaceSlug, event.id, {
          dueDate: newDueDate.toISOString(),
        }),
      ).then((result) => {
        if (!result.success) {
          setTasks(previousTasks);
          toast.error(result.error ?? "Failed to reschedule task");
        }
      });
    },
    [tasks, workspaceSlug, canDragEvent],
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
        <DnDCalendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          titleAccessor="title"
          views={["month", "week", "agenda"]}
          defaultView="month"
          style={{ height: "100%" }}
          onSelectEvent={handleSelectEvent}
          onEventDrop={handleEventDrop}
          draggableAccessor={canDragEvent}
          resizable={false}
          eventPropGetter={eventPropGetter}
          popup
        />
      </div>

      {undatedCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {undatedCount} task{undatedCount === 1 ? "" : "s"} without a due date{" "}
          {undatedCount === 1 ? "isn't" : "aren't"} shown here.
        </p>
      )}
    </div>
  );
}
