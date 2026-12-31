import mongoose, { Schema, Document, Model } from "mongoose";
import {
  DEFAULT_TRASH_RETENTION_DAYS,
  TRASH_RETENTION_VALUES,
  type TrashRetentionDays,
} from "@/lib/trash-retention";

export interface IWorkspace extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  color: string;
  logo?: string | null;
  ownerId: mongoose.Types.ObjectId;
  trashRetentionDays: TrashRetentionDays;
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceSchema = new Schema<IWorkspace>(
  {
    name: {
      type: String,
      required: [true, "Workspace name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[a-z0-9-]+$/,
        "Slug can only contain lowercase letters, numbers, and hyphens",
      ],
    },
    description: {
      type: String,
      maxlength: [500, "Description cannot exceed 500 characters"],
    },
    color: {
      type: String,
      default: "#6366f1",
      match: [/^#[0-9a-fA-F]{6}$/, "Valid hex color is required"],
    },
    logo: {
      type: String,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    trashRetentionDays: {
      type: Number,
      enum: [...TRASH_RETENTION_VALUES],
      default: DEFAULT_TRASH_RETENTION_DAYS,
    },
  },
  {
    timestamps: true,
  },
);

WorkspaceSchema.index({ ownerId: 1 });

const Workspace: Model<IWorkspace> =
  mongoose.models.Workspace ||
  mongoose.model<IWorkspace>("Workspace", WorkspaceSchema);

export default Workspace;
