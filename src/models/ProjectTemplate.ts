import mongoose, { Schema, Document, Model } from "mongoose";

export interface IProjectTemplateTask {
  title: string;
  description?: string;
  priority: "low" | "medium" | "high" | "urgent";
  position: number;
  dueDateOffsetDays?: number;
}

export interface IProjectTemplate extends Document {
  _id: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  color: string;
  tasks: IProjectTemplateTask[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectTemplateTaskSchema = new Schema<IProjectTemplateTask>(
  {
    title: {
      type: String,
      required: [true, "Task title is required"],
      trim: true,
      maxlength: [500, "Title cannot exceed 500 characters"],
    },
    description: {
      type: String,
      maxlength: [5000, "Description is too long"],
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    position: {
      type: Number,
      default: 0,
    },
    dueDateOffsetDays: {
      type: Number,
    },
  },
  { _id: false },
);

const ProjectTemplateSchema = new Schema<IProjectTemplate>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    name: {
      type: String,
      required: [true, "Template name is required"],
      trim: true,
      maxlength: [150, "Name cannot exceed 150 characters"],
    },
    description: {
      type: String,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
    },
    color: {
      type: String,
      default: "#6366f1",
      match: [/^#[0-9a-fA-F]{6}$/, "Valid hex color is required"],
    },
    tasks: {
      type: [ProjectTemplateTaskSchema],
      default: [],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

ProjectTemplateSchema.index({ workspaceId: 1, createdAt: -1 });

const ProjectTemplate: Model<IProjectTemplate> =
  mongoose.models.ProjectTemplate ||
  mongoose.model<IProjectTemplate>("ProjectTemplate", ProjectTemplateSchema);

export default ProjectTemplate;
