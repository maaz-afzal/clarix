"use server";

import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import Task from "@/models/Task";
import Project from "@/models/Project";
import Label from "@/models/Label";
import Activity from "@/models/Activity";
import User from "@/models/User";
import { logActivity } from "@/lib/activity-log";
import {
  verifyPermission,
  verifyTaskAccess,
  verifyWorkspaceMember,
  canModifyTask,
  type MemberRole,
} from "@/lib/authorization";
import { ERROR_MESSAGES } from "@/lib/errors";
import {
  createTaskSchema,
  updateTaskSchema,
  bulkUpdateTasksSchema,
  bulkDeleteTasksSchema,
  type CreateTaskInput,
  type UpdateTaskInput,
  type BulkUpdateTasksInput,
  type BulkDeleteTasksInput,
} from "@/lib/validations/task";
import mongoose from "mongoose";
import { createNotification } from "@/lib/notifications";
import { safeAction } from "@/lib/errors";
import {
  findProjectInWorkspace,
  findTaskInWorkspace,
  validateAssignee,
} from "@/lib/resource-access";
import { deleteTasksWithRelated } from "@/lib/cascade";
import { scheduleProjectBroadcast } from "@/lib/pusher";
import { spawnNextRecurrence } from "@/lib/recurrence";

interface TaskActionResult {
  success: boolean;
  error?: string;
  taskId?: string;
}

const MAX_DEPENDENCIES = 20;

function revalidateProject(workspaceSlug: string, projectId: string) {
  revalidatePath(`/${workspaceSlug}/projects`);
  revalidatePath(`/${workspaceSlug}/projects/${projectId}`, "layout");
  revalidatePath(`/${workspaceSlug}/dashboard`);
  revalidatePath(`/${workspaceSlug}/my-tasks`);
  revalidatePath(`/${workspaceSlug}/activity`);
  revalidatePath(`/${workspaceSlug}/trash`);
}

export async function createTask(
  workspaceSlug: string,
  projectId: string,
  data: CreateTaskInput,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "task_create",
    );

    const result = createTaskSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const project = await findProjectInWorkspace(
      projectId,
      membership.workspaceId,
    );
    if (!project) throw new Error("NOT_FOUND");
    if (project.status === "archived") {
      return { success: false, error: "This project is archived" };
    }

    const assigneeError = await validateAssignee({
      userId,
      role: membership.role as MemberRole,
      workspaceId: membership.workspaceId,
      assigneeId: result.data.assigneeId,
    });
    if (assigneeError) return { success: false, error: assigneeError };

    try {
      await connectDB();

      const lastTask = await Task.findOne({
        projectId: new mongoose.Types.ObjectId(projectId),
        status: result.data.status,
        deletedAt: null,
      })
        .sort({ position: -1 })
        .lean();

      const position = lastTask ? lastTask.position + 1000 : 1000;

      const task = await Task.create({
        projectId: new mongoose.Types.ObjectId(projectId),
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        title: result.data.title,
        description: result.data.description,
        status: result.data.status,
        priority: result.data.priority,
        assigneeId: result.data.assigneeId
          ? new mongoose.Types.ObjectId(result.data.assigneeId)
          : undefined,
        dueDate: result.data.dueDate
          ? new Date(result.data.dueDate)
          : undefined,
        createdBy: new mongoose.Types.ObjectId(userId),
        position,
        completedAt: result.data.status === "done" ? new Date() : undefined,
      });

      await logActivity(
        membership.workspaceId,
        projectId,
        task._id.toString(),
        userId,
        "task_created",
        { taskTitle: task.title },
      );

      revalidateProject(workspaceSlug, projectId);
      scheduleProjectBroadcast(projectId);

      return { success: true, taskId: task._id.toString() };
    } catch (error) {
      console.error("Task create error:", error);
      return { success: false, error: "Task create cannot be completed" };
    }
  });
}

export async function updateTask(
  workspaceSlug: string,
  taskId: string,
  data: UpdateTaskInput,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { task, userId, role } = await verifyTaskAccess(
      taskId,
      workspaceSlug,
      "update",
    );

    const result = updateTaskSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    if (result.data.assigneeId !== undefined) {
      const changed =
        (task.assigneeId?.toString() ?? "") !== result.data.assigneeId;
      if (changed) {
        const assigneeError = await validateAssignee({
          userId,
          role,
          workspaceId: task.workspaceId.toString(),
          assigneeId: result.data.assigneeId,
        });
        if (assigneeError) return { success: false, error: assigneeError };
      }
    }

    try {
      await connectDB();

      const updateData: Record<string, unknown> = {};

      if (result.data.title !== undefined) updateData.title = result.data.title;
      if (result.data.description !== undefined)
        updateData.description = result.data.description;
      if (result.data.status !== undefined) {
        updateData.status = result.data.status;
        if (result.data.status === "done") {
          if (task.status !== "done") updateData.completedAt = new Date();
        } else {
          updateData.completedAt = null;
        }
      }
      if (result.data.priority !== undefined)
        updateData.priority = result.data.priority;
      if (result.data.dueDate !== undefined) {
        const clearingDueDate = !result.data.dueDate;

        if (
          clearingDueDate &&
          task.recurrence &&
          result.data.recurrence === undefined
        ) {
          return {
            success: false,
            error:
              "Recurring tasks need a due date. Clear the recurrence first or set a new due date.",
          };
        }

        updateData.dueDate = result.data.dueDate
          ? new Date(result.data.dueDate)
          : null;
      }
      if (result.data.recurrence !== undefined) {
        if (result.data.recurrence === null) {
          updateData.recurrence = null;
        } else {
          const effectiveDueDate =
            result.data.dueDate !== undefined
              ? result.data.dueDate
              : task.dueDate;

          if (!effectiveDueDate) {
            return {
              success: false,
              error: "Recurring tasks need a due date",
            };
          }

          updateData.recurrence = { frequency: result.data.recurrence };
        }
      }
      if (result.data.labelIds !== undefined) {
        const uniqueLabelIds = [...new Set(result.data.labelIds)];

        if (uniqueLabelIds.length > 0) {
          const labelCount = await Label.countDocuments({
            _id: {
              $in: uniqueLabelIds.map((id) => new mongoose.Types.ObjectId(id)),
            },
            workspaceId: task.workspaceId,
          });

          if (labelCount !== uniqueLabelIds.length) {
            return {
              success: false,
              error: "One or more labels were not found",
            };
          }
        }

        updateData.labels = uniqueLabelIds.map(
          (id) => new mongoose.Types.ObjectId(id),
        );
      }
      if (result.data.assigneeId !== undefined) {
        updateData.assigneeId = result.data.assigneeId
          ? new mongoose.Types.ObjectId(result.data.assigneeId)
          : null;
      }

      await Task.findByIdAndUpdate(taskId, { $set: updateData });

      if (
        result.data.assigneeId &&
        task.assigneeId?.toString() !== result.data.assigneeId
      ) {
        const assigneeUser = await User.findById(result.data.assigneeId)
          .select("name")
          .lean();

        await logActivity(
          task.workspaceId.toString(),
          task.projectId.toString(),
          taskId,
          userId,
          "task_assigned",
          {
            taskTitle: task.title,
            assigneeName: assigneeUser?.name ?? "someone",
          },
        );
      }

      if (
        result.data.assigneeId &&
        task.assigneeId?.toString() !== result.data.assigneeId &&
        result.data.assigneeId !== userId
      ) {
        await createNotification({
          userId: result.data.assigneeId,
          workspaceId: task.workspaceId.toString(),
          type: "assignment",
          message: `You have been assigned a task: "${task.title}"`,
          link: `/${workspaceSlug}/projects/${task.projectId.toString()}/tasks/${taskId}`,
        });
      }

      if (result.data.status && result.data.status !== task.status) {
        await logActivity(
          task.workspaceId.toString(),
          task.projectId.toString(),
          taskId,
          userId,
          "task_status_changed",
          {
            taskTitle: task.title,
            from: task.status,
            to: result.data.status,
          },
        );

        if (result.data.status === "done" && task.recurrence) {
          await spawnNextRecurrence(taskId, userId);
        }
      }

      revalidateProject(workspaceSlug, task.projectId.toString());
      scheduleProjectBroadcast(task.projectId.toString());

      return { success: true };
    } catch (error) {
      console.error("Task update error:", error);
      return { success: false, error: "Task update cannot be completed" };
    }
  });
}

export async function updateTaskStatus(
  workspaceSlug: string,
  taskId: string,
  newStatus: string,
): Promise<TaskActionResult> {
  return updateTask(workspaceSlug, taskId, {
    status: newStatus as CreateTaskInput["status"],
  });
}

export async function deleteTask(
  workspaceSlug: string,
  taskId: string,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { task } = await verifyTaskAccess(taskId, workspaceSlug, "delete");

    try {
      await connectDB();

      const deletedAt = new Date();

      await Task.updateOne(
        { _id: task._id, workspaceId: task.workspaceId },
        { $set: { deletedAt, deletedWithProject: null } },
      );

      revalidateProject(workspaceSlug, task.projectId.toString());
      scheduleProjectBroadcast(task.projectId.toString());
      return { success: true };
    } catch (error) {
      console.error("Task delete error:", error);
      return { success: false, error: "Failed to delete task" };
    }
  });
}

export async function restoreTask(
  workspaceSlug: string,
  taskId: string,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(workspaceSlug, "task_delete");

    if (!mongoose.isValidObjectId(taskId)) {
      return { success: false, error: "Task not found in Trash" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const task = await Task.findOne({
        _id: new mongoose.Types.ObjectId(taskId),
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      });

      if (!task) {
        return { success: false, error: "Task not found in Trash" };
      }

      const project = await Project.findOne({
        _id: task.projectId,
        workspaceId: workspaceObjectId,
      });

      if (!project) {
        return {
          success: false,
          error: "The task's project no longer exists",
        };
      }

      if (project.deletedAt) {
        await Project.updateOne(
          { _id: project._id, workspaceId: workspaceObjectId },
          { $set: { deletedAt: null, status: "active" } },
        );

        await Task.updateMany(
          {
            projectId: project._id,
            workspaceId: workspaceObjectId,
            deletedWithProject: project._id,
          },
          { $set: { deletedAt: null, deletedWithProject: null } },
        );
      }

      await Task.updateOne(
        { _id: task._id, workspaceId: workspaceObjectId },
        { $set: { deletedAt: null, deletedWithProject: null } },
      );

      revalidateProject(workspaceSlug, task.projectId.toString());
      scheduleProjectBroadcast(task.projectId.toString());
      return { success: true };
    } catch (error) {
      console.error("Task restore error:", error);
      return { success: false, error: "Failed to restore task" };
    }
  });
}

export async function permanentlyDeleteTask(
  workspaceSlug: string,
  taskId: string,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(workspaceSlug, "task_delete");

    if (!mongoose.isValidObjectId(taskId)) {
      return { success: false, error: "Task not found in Trash" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const task = await Task.findOne({
        _id: new mongoose.Types.ObjectId(taskId),
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      })
        .select("_id projectId workspaceId")
        .lean();

      if (!task) {
        return { success: false, error: "Task not found in Trash" };
      }

      await deleteTasksWithRelated({
        _id: task._id,
        workspaceId: workspaceObjectId,
      });

      revalidateProject(workspaceSlug, task.projectId.toString());
      scheduleProjectBroadcast(task.projectId.toString());
      return { success: true };
    } catch (error) {
      console.error("Task permanent delete error:", error);
      return { success: false, error: "Failed to permanently delete task" };
    }
  });
}

export async function updateTaskPositions(
  workspaceSlug: string,
  updates: { taskId: string; position: number; status: string }[],
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyWorkspaceMember(workspaceSlug);
    const role = membership.role as MemberRole;

    const validStatuses = ["todo", "in-progress", "in-review", "done"];
    const cleaned = updates.filter(
      (u) =>
        mongoose.isValidObjectId(u.taskId) &&
        validStatuses.includes(u.status) &&
        Number.isFinite(u.position),
    );

    if (cleaned.length === 0) return { success: true };

    try {
      await connectDB();

      const existing = await Task.find({
        _id: { $in: cleaned.map((u) => u.taskId) },
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        deletedAt: null,
      })
        .select("completedAt status createdBy assigneeId projectId recurrence")
        .lean();

      const byId = new Map(existing.map((t) => [t._id.toString(), t]));

      for (const u of cleaned) {
        const current = byId.get(u.taskId);
        if (!current) continue;
        if (
          u.status !== current.status &&
          !canModifyTask(current, userId, role)
        ) {
          return { success: false, error: ERROR_MESSAGES.FORBIDDEN };
        }
      }

      const ops = cleaned.flatMap((u) => {
        const current = byId.get(u.taskId);
        if (!current) return [];

        const $set: Record<string, unknown> = {
          position: u.position,
          status: u.status,
        };
        if (u.status === "done") {
          if (!current.completedAt) $set.completedAt = new Date();
        } else {
          $set.completedAt = null;
        }

        return [
          { updateOne: { filter: { _id: current._id }, update: { $set } } },
        ];
      });

      if (ops.length > 0) {
        await Task.bulkWrite(ops);

        const projectIds = new Set(
          cleaned
            .map((u) => byId.get(u.taskId)?.projectId?.toString())
            .filter((id): id is string => Boolean(id)),
        );
        for (const projectId of projectIds) {
          scheduleProjectBroadcast(projectId);
        }
        for (const u of cleaned) {
          const current = byId.get(u.taskId);
          if (
            current &&
            u.status === "done" &&
            current.status !== "done" &&
            current.recurrence
          ) {
            await spawnNextRecurrence(current._id.toString(), userId);
          }
        }
      }

      return { success: true };
    } catch (error) {
      console.error("Position update error:", error);
      return { success: false, error: "Could not save task positions" };
    }
  });
}

export async function addTaskDependency(
  workspaceSlug: string,
  taskId: string,
  dependencyId: string,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { task, userId } = await verifyTaskAccess(
      taskId,
      workspaceSlug,
      "update",
    );

    if (!mongoose.isValidObjectId(dependencyId)) {
      return { success: false, error: "Invalid dependency" };
    }

    if (dependencyId === taskId) {
      return { success: false, error: "A task cannot depend on itself" };
    }

    const existing = (task.blockedBy ?? []).map((id) => id.toString());

    if (existing.includes(dependencyId)) {
      return { success: false, error: "This dependency already exists" };
    }

    if (existing.length >= MAX_DEPENDENCIES) {
      return {
        success: false,
        error: `A task can have at most ${MAX_DEPENDENCIES} dependencies`,
      };
    }

    try {
      await connectDB();

      const dependency = await findTaskInWorkspace(
        dependencyId,
        task.workspaceId.toString(),
      );

      if (
        !dependency ||
        dependency.projectId.toString() !== task.projectId.toString()
      ) {
        return {
          success: false,
          error: "Dependency must be a task in the same project",
        };
      }

      const projectTasks = await Task.find({
        projectId: task.projectId,
        deletedAt: null,
      })
        .select("blockedBy")
        .lean();

      const blockedByMap = new Map(
        projectTasks.map((t) => [
          t._id.toString(),
          (t.blockedBy ?? []).map((id) => id.toString()),
        ]),
      );

      const visited = new Set<string>();
      const queue = [dependencyId];

      while (queue.length > 0) {
        const current = queue.shift()!;
        if (current === taskId) {
          return {
            success: false,
            error: "This would create a circular dependency",
          };
        }
        for (const dep of blockedByMap.get(current) ?? []) {
          if (!visited.has(dep)) {
            visited.add(dep);
            queue.push(dep);
          }
        }
      }

      await Task.findByIdAndUpdate(taskId, {
        $addToSet: { blockedBy: dependencyId },
      });

      await logActivity(
        task.workspaceId.toString(),
        task.projectId.toString(),
        taskId,
        userId,
        "dependency_added",
        { dependencyTitle: dependency.title },
      );

      revalidateProject(workspaceSlug, task.projectId.toString());
      scheduleProjectBroadcast(task.projectId.toString());

      return { success: true };
    } catch (error) {
      console.error("Task dependency add error:", error);
      return { success: false, error: "Could not add dependency" };
    }
  });
}

export async function removeTaskDependency(
  workspaceSlug: string,
  taskId: string,
  dependencyId: string,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { task, userId } = await verifyTaskAccess(
      taskId,
      workspaceSlug,
      "update",
    );

    if (!mongoose.isValidObjectId(dependencyId)) {
      return { success: false, error: "Invalid dependency" };
    }

    const existing = (task.blockedBy ?? []).map((id) => id.toString());

    if (!existing.includes(dependencyId)) {
      return { success: false, error: "This dependency does not exist" };
    }

    try {
      await connectDB();

      const dependency = await Task.findById(dependencyId)
        .select("title")
        .lean();

      await Task.findByIdAndUpdate(taskId, {
        $pull: { blockedBy: dependencyId },
      });

      await logActivity(
        task.workspaceId.toString(),
        task.projectId.toString(),
        taskId,
        userId,
        "dependency_removed",
        { dependencyTitle: dependency?.title },
      );

      revalidateProject(workspaceSlug, task.projectId.toString());
      scheduleProjectBroadcast(task.projectId.toString());

      return { success: true };
    } catch (error) {
      console.error("Task dependency remove error:", error);
      return { success: false, error: "Could not remove dependency" };
    }
  });
}

export async function bulkUpdateTasks(
  workspaceSlug: string,
  data: BulkUpdateTasksInput,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyWorkspaceMember(workspaceSlug);
    const role = membership.role as MemberRole;

    const result = bulkUpdateTasksSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const { taskIds, status, priority, assigneeId } = result.data;
    const uniqueIds = [...new Set(taskIds)];

    if (assigneeId !== undefined) {
      const assigneeError = await validateAssignee({
        userId,
        role,
        workspaceId: membership.workspaceId,
        assigneeId: assigneeId || undefined,
      });
      if (assigneeError) return { success: false, error: assigneeError };
    }

    try {
      await connectDB();

      const tasks = await Task.find({
        _id: { $in: uniqueIds },
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        deletedAt: null,
      })
        .select(
          "title status completedAt assigneeId projectId workspaceId createdBy recurrence",
        )
        .lean();

      if (tasks.length !== uniqueIds.length) {
        return { success: false, error: "One or more tasks were not found" };
      }

      for (const task of tasks) {
        if (!canModifyTask(task, userId, role)) {
          return { success: false, error: ERROR_MESSAGES.FORBIDDEN };
        }
      }

      const baseUpdate: Record<string, unknown> = {};
      if (status !== undefined) baseUpdate.status = status;
      if (priority !== undefined) baseUpdate.priority = priority;
      if (assigneeId !== undefined) {
        baseUpdate.assigneeId = assigneeId
          ? new mongoose.Types.ObjectId(assigneeId)
          : null;
      }

      const ops = tasks.map((task) => {
        const $set: Record<string, unknown> = { ...baseUpdate };
        if (status !== undefined) {
          if (status === "done") {
            if (!task.completedAt) $set.completedAt = new Date();
          } else {
            $set.completedAt = null;
          }
        }
        return { updateOne: { filter: { _id: task._id }, update: { $set } } };
      });

      await Task.bulkWrite(ops);

      if (status !== undefined) {
        const activities = tasks
          .filter((task) => task.status !== status)
          .map((task) => ({
            workspaceId: task.workspaceId,
            projectId: task.projectId,
            taskId: task._id,
            userId: new mongoose.Types.ObjectId(userId),
            action: "task_status_changed",
            metadata: {
              taskTitle: task.title,
              from: task.status,
              to: status,
            },
          }));

        if (activities.length > 0) {
          try {
            await Activity.insertMany(activities);
          } catch {}
        }
      }

      if (assigneeId && assigneeId !== userId) {
        for (const task of tasks) {
          if (task.assigneeId?.toString() === assigneeId) continue;
          await createNotification({
            userId: assigneeId,
            workspaceId: membership.workspaceId,
            type: "assignment",
            message: `You have been assigned a task: "${task.title}"`,
            link: `/${workspaceSlug}/projects/${task.projectId.toString()}/tasks/${task._id.toString()}`,
          });
        }
      }

      if (status === "done") {
        for (const task of tasks) {
          if (task.status !== "done" && task.recurrence) {
            await spawnNextRecurrence(task._id.toString(), userId);
          }
        }
      }

      const projectIds = new Set(tasks.map((t) => t.projectId.toString()));
      for (const projectId of projectIds) {
        revalidateProject(workspaceSlug, projectId);
        scheduleProjectBroadcast(projectId);
      }

      return { success: true };
    } catch (error) {
      console.error("Bulk task update error:", error);
      return { success: false, error: "Could not update tasks" };
    }
  });
}

export async function bulkDeleteTasks(
  workspaceSlug: string,
  data: BulkDeleteTasksInput,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(workspaceSlug, "task_delete");

    const result = bulkDeleteTasksSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const uniqueIds = [...new Set(result.data.taskIds)];

    try {
      await connectDB();

      const tasks = await Task.find({
        _id: { $in: uniqueIds },
        workspaceId: new mongoose.Types.ObjectId(membership.workspaceId),
        deletedAt: null,
      })
        .select("_id projectId")
        .lean();

      if (tasks.length !== uniqueIds.length) {
        return { success: false, error: "One or more tasks were not found" };
      }

      const taskIds = tasks.map((t) => t._id);
      const deletedAt = new Date();

      await Task.updateMany(
        { _id: { $in: taskIds }, workspaceId: membership.workspaceId },
        { $set: { deletedAt, deletedWithProject: null } },
      );

      const projectIds = new Set(tasks.map((t) => t.projectId.toString()));
      for (const projectId of projectIds) {
        revalidateProject(workspaceSlug, projectId);
        scheduleProjectBroadcast(projectId);
      }

      return { success: true };
    } catch (error) {
      console.error("Bulk task delete error:", error);
      return { success: false, error: "Could not delete tasks" };
    }
  });
}

async function restoreTasksInternal(
  workspaceSlug: string,
  taskIds: string[],
): Promise<TaskActionResult> {
  const { membership } = await verifyPermission(workspaceSlug, "task_delete");

  const uniqueIds = [...new Set(taskIds)];

  try {
    await connectDB();

    const workspaceObjectId = new mongoose.Types.ObjectId(
      membership.workspaceId,
    );

    const tasks = await Task.find({
      _id: { $in: uniqueIds },
      workspaceId: workspaceObjectId,
      deletedAt: { $ne: null },
    })
      .select("_id projectId")
      .lean();

    if (tasks.length !== uniqueIds.length) {
      return {
        success: false,
        error: "One or more tasks were not found in Trash",
      };
    }

    const projectIds = [...new Set(tasks.map((t) => t.projectId.toString()))];

    const projects = await Project.find({
      _id: { $in: projectIds },
      workspaceId: workspaceObjectId,
    })
      .select("_id deletedAt")
      .lean();

    if (projects.length !== projectIds.length) {
      return {
        success: false,
        error: "One or more projects no longer exist",
      };
    }

    const deletedProjectIds = projects
      .filter((p) => p.deletedAt)
      .map((p) => p._id);

    if (deletedProjectIds.length > 0) {
      await Project.updateMany(
        { _id: { $in: deletedProjectIds }, workspaceId: workspaceObjectId },
        { $set: { deletedAt: null, status: "active" } },
      );

      await Task.updateMany(
        {
          projectId: { $in: deletedProjectIds },
          workspaceId: workspaceObjectId,
          deletedWithProject: { $in: deletedProjectIds },
        },
        { $set: { deletedAt: null, deletedWithProject: null } },
      );
    }

    await Task.updateMany(
      { _id: { $in: uniqueIds }, workspaceId: workspaceObjectId },
      { $set: { deletedAt: null, deletedWithProject: null } },
    );

    for (const projectId of projectIds) {
      revalidateProject(workspaceSlug, projectId);
      scheduleProjectBroadcast(projectId);
    }

    return { success: true };
  } catch (error) {
    console.error("Task restore error:", error);
    return { success: false, error: "Could not restore tasks" };
  }
}

export async function bulkRestoreTasks(
  workspaceSlug: string,
  data: BulkDeleteTasksInput,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const result = bulkDeleteTasksSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    return restoreTasksInternal(workspaceSlug, result.data.taskIds);
  });
}

export async function restoreTasks(
  workspaceSlug: string,
  data: BulkDeleteTasksInput,
): Promise<TaskActionResult> {
  return bulkRestoreTasks(workspaceSlug, data);
}

export async function permanentlyDeleteTasks(
  workspaceSlug: string,
  data: BulkDeleteTasksInput,
): Promise<TaskActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(workspaceSlug, "task_delete");

    const result = bulkDeleteTasksSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const uniqueIds = [...new Set(result.data.taskIds)];

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const tasks = await Task.find({
        _id: { $in: uniqueIds },
        workspaceId: workspaceObjectId,
        deletedAt: { $ne: null },
      })
        .select("_id projectId")
        .lean();

      if (tasks.length !== uniqueIds.length) {
        return {
          success: false,
          error: "One or more tasks were not found in Trash",
        };
      }

      await deleteTasksWithRelated({
        _id: { $in: tasks.map((t) => t._id) },
        workspaceId: workspaceObjectId,
      });

      const projectIds = new Set(tasks.map((t) => t.projectId.toString()));
      for (const projectId of projectIds) {
        revalidateProject(workspaceSlug, projectId);
        scheduleProjectBroadcast(projectId);
      }

      return { success: true };
    } catch (error) {
      console.error("Bulk permanent task delete error:", error);
      return { success: false, error: "Could not permanently delete tasks" };
    }
  });
}
