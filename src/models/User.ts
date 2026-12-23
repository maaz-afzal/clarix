import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  image?: string;
  password?: string;
  emailVerified?: Date;
  emailNotifications?: {
    assignment?: boolean;
    comment?: boolean;
    mention?: boolean;
    invitation?: boolean;
    due_date?: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    image: {
      type: String,
    },
    password: {
      type: String,
      select: false,
    },
    emailVerified: {
      type: Date,
    },
    emailNotifications: {
      assignment: { type: Boolean, default: true },
      comment: { type: Boolean, default: true },
      mention: { type: Boolean, default: true },
      invitation: { type: Boolean, default: true },
      due_date: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  },
);

const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);

export default User;
