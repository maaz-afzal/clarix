import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISavedFilter extends Document {
  _id: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  status?: "todo" | "in-progress" | "in-review" | "done";
  priority?: "low" | "medium" | "high" | "urgent";
  assigneeId?: mongoose.Types.ObjectId;
  labelId?: mongoose.Types.ObjectId;
  dueDate?: "overdue" | "today" | "next7" | "none";
  sortBy?: "manual" | "dueDate" | "priority" | "createdAt" | "title";
  sortOrder?: "asc" | "desc";
  createdAt: Date;
  updatedAt: Date;
}

const SavedFilterSchema = new Schema<ISavedFilter>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: [true, "View name is required"],
      trim: true,
      maxlength: [50, "View name cannot exceed 50 characters"],
    },
    status: {
      type: String,
      enum: ["todo", "in-progress", "in-review", "done"],
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
    },
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    labelId: {
      type: Schema.Types.ObjectId,
      ref: "Label",
    },
    dueDate: {
      type: String,
      enum: ["overdue", "today", "next7", "none"],
    },
    sortBy: {
      type: String,
      enum: ["manual", "dueDate", "priority", "createdAt", "title"],
    },
    sortOrder: {
      type: String,
      enum: ["asc", "desc"],
    },
  },
  {
    timestamps: true,
  },
);

SavedFilterSchema.index(
  { workspaceId: 1, userId: 1, name: 1 },
  { unique: true },
);

const SavedFilter: Model<ISavedFilter> =
  mongoose.models.SavedFilter ||
  mongoose.model<ISavedFilter>("SavedFilter", SavedFilterSchema);

export default SavedFilter;
