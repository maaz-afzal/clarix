import mongoose, { Schema, Document, Model } from "mongoose";

export interface ILabel extends Document {
  _id: mongoose.Types.ObjectId;
  workspaceId: mongoose.Types.ObjectId;
  name: string;
  color: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const LabelSchema = new Schema<ILabel>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    name: {
      type: String,
      required: [true, "Label name is required"],
      trim: true,
      maxlength: [30, "Label name cannot exceed 30 characters"],
    },
    color: {
      type: String,
      required: true,
      match: [/^#[0-9a-fA-F]{6}$/, "Valid hex color is required"],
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

LabelSchema.index({ workspaceId: 1 });

const Label: Model<ILabel> =
  mongoose.models.Label || mongoose.model<ILabel>("Label", LabelSchema);

export default Label;