// Authenticates protected requests using the browser cookie or an API Bearer token.
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import env from "../config/env.js";
import { userRoles, type UserRole, User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userRole?: UserRole;
      mustChangePassword?: boolean;
    }
  }
}

function isUserRole(value: unknown): value is UserRole {
  return userRoles.some((role) => role === value);
}

export const requireAuth: RequestHandler = async (request, _response, next) => {
  // Use the browser session cookie first, with Bearer tokens available to API clients.
  const cookieToken = request.cookies?.accessToken;
  const authorization = request.headers.authorization;
  const bearerToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : undefined;
  const token = cookieToken || bearerToken;

  if (!token) {
    next(new ApiError(401, "Authentication required"));
    return;
  }

  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    next(new ApiError(401, "Invalid or expired token"));
    return;
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    typeof payload.tokenVersion !== "number"
  ) {
    next(new ApiError(401, "Invalid authentication token"));
    return;
  }

  try {
    const user = await User.findById(payload.sub).select(
      "role mustChangePassword tokenVersion",
    );
    if (
      !user ||
      !isUserRole(user.role) ||
      payload.tokenVersion !== user.tokenVersion
    ) {
      next(new ApiError(401, "Authentication required"));
      return;
    }

    request.userId = user.id;
    request.userRole = user.role;
    request.mustChangePassword = user.mustChangePassword;
    next();
  } catch (error) {
    next(error);
  }
};

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.userRole) {
      next(new ApiError(401, "Authentication required"));
      return;
    }
    if (!allowedRoles.includes(request.userRole)) {
      next(new ApiError(403, "Insufficient permissions"));
      return;
    }
    next();
  };
}

export const requirePasswordChanged: RequestHandler = (request, _response, next) => {
  if (request.mustChangePassword) {
    next(new ApiError(403, "Change your temporary password before continuing"));
    return;
  }
  next();
};
