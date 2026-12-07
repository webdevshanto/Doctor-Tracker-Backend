// Parses untrusted query parameters and reports schema failures as client errors.
import type { ZodType } from "zod";
import { ApiError } from "./ApiError.js";

export function parseQuery<TSchema extends ZodType>(
  schema: TSchema,
  query: unknown,
): TSchema["_output"] {
  const result = schema.safeParse(query);
  if (!result.success) {
    throw new ApiError(400, "Invalid query parameters", result.error.flatten().fieldErrors);
  }
  return result.data;
}
