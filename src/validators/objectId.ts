// Rejects invalid MongoDB identifiers at the request boundary with a client error.
import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";

export function parseObjectId(value: string | string[]): string {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value)) {
    throw new ApiError(400, "Invalid resource id");
  }
  return value;
}
