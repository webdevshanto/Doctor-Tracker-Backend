// Defines administrator accounts and keeps password hashes out of default query results.
import mongoose, { Schema } from "mongoose";

export const userRoles = ["admin", "doctor", "patient"] as const;
export type UserRole = (typeof userRoles)[number];

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },
    role: {
      type: String,
      enum: userRoles,
      default: "admin",
      required: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
      required: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      required: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  { timestamps: true },
);

export const User = mongoose.model("User", userSchema);
