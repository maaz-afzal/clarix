  "use client";

  import { useState, useTransition, useCallback, useRef } from "react";
  import {
    DndContext,
    DragOverlay,
    PointerSensor,
    useSensor,
    useSensors,
    closestCorners,
    KeyboardSensor,
    type DragStartEvent,
    type DragEndEvent,
    type DragOverEvent,
  } from "@dnd-kit/core";
  import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
  import toast from "react-hot-toast";
  import { updateTaskPositions } from "@/actions/task";
  import { callAction } from "@/lib/call-action";
  import KanbanColumn from "./kanban-column";
  import TaskCard from "./task-card";
  import type { TaskItem } from "@/lib/dal/task";
  import type { MemberWithUser } from "@/lib/dal/members";
  import { cn } from "@/lib/utils";
  import { canModifyTask, type MemberRole } from "@/lib/permissions";
  import { useProjectRealtime } from "@/hooks/use-project-realtime";

  export type TaskStatus = "todo" | "in-progress" | "in-review" | "done";

  const COLUMNS: { id: TaskStatus; title: string }[] = [
    { id: "todo", title: "To Do" },
    { id: "in-progress", title: "In Progress" },
    { id: "in-review", title: "In Review" },
    { id: "done", title: "Done" },
  ];

  interface KanbanBoardProps {
    tasks: TaskItem[];
    members: MemberWithUser[];
    workspaceSlug: string;
    projectId: string;
    currentUserId: string;
    canManage: boolean;
    role: string;
  }

  export default function KanbanBoard({
    tasks: initialTasks,
    members,
    workspaceSlug,
    projectId,
    currentUserId,
    canManage,
    role,
  }: KanbanBoardProps) {
    const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
    const [prevInitialTasks, setPrevInitialTasks] = useState<TaskItem[]>(initialTasks);
    const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
    const [isPending, startTransition] = useTransition();

    const snapshotRef = useRef<TaskItem[]>(initialTasks);

    if (initialTasks !== prevInitialTasks) {
      setPrevInitialTasks(initialTasks);
      if (!activeTask) setTasks(initialTasks);
    }

    // Dusre members ke changes aane par `initialTasks` naye server data ke
    // sath re-render hota hai - upar wala reconciliation isko handle karta
    // hai (agar khud drag kar rahe ho to clobber nahi karta).
    useProjectRealtime(projectId);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

    

    const canDragTask = useCallback(
      (task: TaskItem) => canModifyTask(task, currentUserId, role as MemberRole),
      [currentUserId, role],
    );

    const getTasksByStatus = useCallback(
      (status: TaskStatus) => tasks.filter((t) => t.status === status),
      [tasks],
    );

    function handleDragStart(event: DragStartEvent) {
      snapshotRef.current = tasks;
      const task = tasks.find((t) => t._id === event.active.id);
      if (task) setActiveTask(task);
    }

    function handleDragOver(event: DragOverEvent) {
      const { active, over } = event;
      if (!over) return;

      const activeId = active.id as string;
      const overId = over.id as string;

      if (activeId === overId) return;

      const dragged = tasks.find((t) => t._id === activeId);
      if (!dragged) return;

      const overIsColumn = COLUMNS.some((c) => c.id === overId);
      const overTask = tasks.find((t) => t._id === overId);
      const targetStatus = overIsColumn
        ? (overId as TaskStatus)
        : overTask?.status;

      if (!targetStatus) return;
      if (dragged.status === targetStatus) return;

      setTasks((prev) =>
        prev.map((t) =>
          t._id === activeId ? { ...t, status: targetStatus } : t,
        ),
      );
    }

    function handleDragEnd(event: DragEndEvent) {
      const { active, over } = event;
      setActiveTask(null);

      if (!over) {
        setTasks(snapshotRef.current);
        return;
      }

      const activeId = active.id as string;
      const overId = over.id as string;

      const dragged = tasks.find((t) => t._id === activeId);
      if (!dragged) return;

      const overIsColumn = COLUMNS.some((c) => c.id === overId);
      const overTask = tasks.find((t) => t._id === overId);
      const targetStatus = overIsColumn
        ? (overId as TaskStatus)
        : (overTask?.status ?? dragged.status);

      const columnTasks = tasks
        .map((t) => (t._id === activeId ? { ...t, status: targetStatus } : t))
        .filter((t) => t.status === targetStatus)
        .sort((a, b) => a.position - b.position);

      const oldIndex = columnTasks.findIndex((t) => t._id === activeId);
      let newIndex = oldIndex;

      if (overIsColumn) {
        newIndex = columnTasks.length - 1;
      } else if (overTask && overId !== activeId) {
        const overIndex = columnTasks.findIndex((t) => t._id === overId);
        if (overIndex !== -1) newIndex = overIndex;
      }

      const reordered = arrayMove(columnTasks, oldIndex, newIndex);
      const prevTask = reordered[newIndex - 1];
      const nextTask = reordered[newIndex + 1];

      let newPosition: number;
      if (prevTask && nextTask) {
        newPosition = (prevTask.position + nextTask.position) / 2;
      } else if (nextTask) {
        newPosition = nextTask.position / 2;
      } else if (prevTask) {
        newPosition = prevTask.position + 1000;
      } else {
        newPosition = 1000;
      }

      setTasks((prev) =>
        prev.map((t) =>
          t._id === activeId
            ? { ...t, status: targetStatus, position: newPosition }
            : t,
        ),
      );

      startTransition(async () => {
        const result = await callAction(() =>
          updateTaskPositions(workspaceSlug, [
            { taskId: activeId, position: newPosition, status: targetStatus },
          ]),
        );

        if (!result.success) {
          toast.error(result.error ?? "Could not save task position");
          setTasks(snapshotRef.current);
        }
      });
    }

    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-col h-full">
          {/* Board header */}
          {/* Board header */}
          <div className="border-b px-6 py-3 flex items-center gap-4">
            {/* Stats */}
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {COLUMNS.map((col) => {
                const count = tasks.filter((t) => t.status === col.id).length;
                return (
                  <span
                    key={col.id}
                    className={cn(count > 0 && "text-foreground font-medium")}
                  >
                    {col.title}: {count}
                  </span>
                );
              })}
            </div>

            <div className="ml-auto text-xs text-muted-foreground">
              {isPending && "Saving..."}
            </div>
          </div>

          {/* Columns */}
          <div className="flex-1 overflow-x-auto p-4">
            <div className="flex gap-4 h-full min-w-max">
              {COLUMNS.map((column) => (
                <KanbanColumn
                  key={column.id}
                  column={column}
                  tasks={getTasksByStatus(column.id)}
                  workspaceSlug={workspaceSlug}
                  projectId={projectId}
                  members={members}
                  canManage={canManage}
                  canDragTask={canDragTask}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Floating drag preview */}
        <DragOverlay>
          {activeTask ? (
            <TaskCard
              task={activeTask}
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              isDragging
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    );
  }
