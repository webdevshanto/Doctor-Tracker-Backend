// Validates request payloads and replaces them with their parsed, normalized values.
import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { ApiError } from "../utils/ApiError.js";

export function validateBody(schema: ZodType): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(new ApiError(400, "Request validation failed", result.error.flatten().fieldErrors));
      return;
    }

    request.body = result.data;
    next();
  };
}
