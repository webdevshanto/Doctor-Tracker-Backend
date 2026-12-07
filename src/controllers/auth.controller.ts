// Implements login, logout, and current-user endpoints using the signed session cookie.
import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import env from "../config/env.js";
import { Patient } from "../models/Patient.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import {
  changePasswordSchema,
  loginSchema,
  registerPatientSchema,
} from "../validators/auth.js";

const accessCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  // Cross-site frontend/API deployments need SameSite=None; production cookies are Secure.
  sameSite: env.NODE_ENV === "production" ? ("none" as const) : ("lax" as const),
  path: "/",
};

export async function login(request: Request, response: Response): Promise<void> {
  const { email, password } = loginSchema.parse(request.body);
  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, "Email or password is incorrect");
  }

  const token = jwt.sign(
    {
      sub: user.id,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      tokenVersion: user.tokenVersion,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
    },
  );

  response.cookie("accessToken", token, accessCookieOptions);
  response.json({
    data: {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    },
  });
}

export async function changeOwnPassword(request: Request, response: Response): Promise<void> {
  const { currentPassword, newPassword } = changePasswordSchema.parse(request.body);
  const user = await User.findById(request.userId).select("+passwordHash");
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(401, "Current password is incorrect");
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.mustChangePassword = false;
  user.tokenVersion += 1;
  await user.save();

  const token = jwt.sign(
    { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN },
  );
  response.cookie("accessToken", token, accessCookieOptions);
  response.json({
    data: {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        mustChangePassword: false,
      },
    },
  });
}

export async function registerPatient(request: Request, response: Response): Promise<void> {
  const { name, email, password, age, phone } = registerPatientSchema.parse(request.body);
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email, passwordHash, role: "patient" });

  const patient = await Patient.create({
    userId: user._id,
    name,
    email,
    ...(age !== undefined ? { age } : {}),
    ...(phone !== undefined ? { phone } : {}),
  }).catch(async (error: unknown) => {
    await User.deleteOne({ _id: user._id });
    throw error;
  });

  response.status(201).json({
    data: {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        mustChangePassword: false,
      },
      patient: {
        id: patient.id,
        doctorId: patient.doctorId ?? null,
      },
    },
  });
}

export function logout(_request: Request, response: Response): void {
  response.clearCookie("accessToken", accessCookieOptions);
  response.status(204).end();
}

export async function getCurrentUser(request: Request, response: Response): Promise<void> {
  const user = await User.findById(request.userId).select(
    "email role mustChangePassword",
  );
  if (!user) {
    throw new ApiError(401, "Authentication required");
  }

  response.json({
    data: {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    },
  });
}
