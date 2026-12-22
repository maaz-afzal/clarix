"use server";

import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import Label from "@/models/Label";
import Task from "@/models/Task";
import { verifyPermission } from "@/lib/authorization";
import {
  createLabelSchema,
  updateLabelSchema,
  type CreateLabelInput,
  type UpdateLabelInput,
} from "@/lib/validations/label";
import { escapeRegExp } from "@/lib/utils";
import mongoose from "mongoose";
import { safeAction } from "@/lib/errors";

interface LabelActionResult {
  success: boolean;
  error?: string;
}

export async function createLabel(
  workspaceSlug: string,
  data: CreateLabelInput,
): Promise<LabelActionResult> {
  return safeAction(async () => {
    const { userId, membership } = await verifyPermission(
      workspaceSlug,
      "label_manage",
    );

    const result = createLabelSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    const { name, color } = result.data;

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const existing = await Label.findOne({
        workspaceId: workspaceObjectId,
        name: { $regex: `^${escapeRegExp(name)}$`, $options: "i" },
      });

      if (existing) {
        return {
          success: false,
          error: "A label with this name already exists",
        };
      }

      await Label.create({
        workspaceId: workspaceObjectId,
        name,
        color,
        createdBy: new mongoose.Types.ObjectId(userId),
      });

      revalidatePath(`/${workspaceSlug}/settings/labels`);

      return { success: true };
    } catch (error) {
      console.error("Label create error:", error);
      return { success: false, error: "Could not create label" };
    }
  });
}

export async function updateLabel(
  workspaceSlug: string,
  labelId: string,
  data: UpdateLabelInput,
): Promise<LabelActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "label_manage",
    );

    const result = updateLabelSchema.safeParse(data);
    if (!result.success) {
      return { success: false, error: result.error.issues[0].message };
    }

    if (!mongoose.isValidObjectId(labelId)) {
      return { success: false, error: "Label not found" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const label = await Label.findOne({
        _id: new mongoose.Types.ObjectId(labelId),
        workspaceId: workspaceObjectId,
      });

      if (!label) {
        return { success: false, error: "Label not found" };
      }

      if (result.data.name !== undefined) {
        const duplicate = await Label.findOne({
          workspaceId: workspaceObjectId,
          _id: { $ne: label._id },
          name: {
            $regex: `^${escapeRegExp(result.data.name)}$`,
            $options: "i",
          },
        });

        if (duplicate) {
          return {
            success: false,
            error: "A label with this name already exists",
          };
        }
      }

      await Label.findByIdAndUpdate(label._id, { $set: result.data });

      revalidatePath(`/${workspaceSlug}/settings/labels`);

      return { success: true };
    } catch (error) {
      console.error("Label update error:", error);
      return { success: false, error: "Could not update label" };
    }
  });
}

export async function deleteLabel(
  workspaceSlug: string,
  labelId: string,
): Promise<LabelActionResult> {
  return safeAction(async () => {
    const { membership } = await verifyPermission(
      workspaceSlug,
      "label_manage",
    );

    if (!mongoose.isValidObjectId(labelId)) {
      return { success: false, error: "Label not found" };
    }

    try {
      await connectDB();

      const workspaceObjectId = new mongoose.Types.ObjectId(
        membership.workspaceId,
      );

      const label = await Label.findOne({
        _id: new mongoose.Types.ObjectId(labelId),
        workspaceId: workspaceObjectId,
      });

      if (!label) {
        return { success: false, error: "Label not found" };
      }

      await Task.updateMany(
        { workspaceId: workspaceObjectId, labels: label._id },
        { $pull: { labels: label._id } },
      );

      await label.deleteOne();

      revalidatePath(`/${workspaceSlug}/settings/labels`);

      return { success: true };
    } catch (error) {
      console.error("Label delete error:", error);
      return { success: false, error: "Could not delete label" };
    }
  });
}
