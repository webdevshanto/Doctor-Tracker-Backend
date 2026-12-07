// Handles doctor directory queries, profile changes, and doctor-specific patient listings.
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { Doctor } from "../models/Doctor.js";
import { Patient } from "../models/Patient.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { parseQuery } from "../utils/parseQuery.js";
import { escapeRegex } from "../validators/common.js";
import { parseObjectId } from "../validators/objectId.js";
import {
  createDoctorSchema,
  listDoctorPatientsQuerySchema,
  listDoctorsQuerySchema,
  updateDoctorSchema,
} from "../validators/doctor.js";

async function createTemporaryDoctorAccount(email: string) {
  const temporaryPassword = randomBytes(24).toString("base64url");
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  const user = await User.create({
    email,
    passwordHash,
    role: "doctor",
    mustChangePassword: true,
  });
  return { user, temporaryPassword };
}

async function sendDoctorPatients(
  doctorId: string,
  request: Request,
  response: Response,
): Promise<void> {
  const query = parseQuery(listDoctorPatientsQuerySchema, request.query);
  const filter: Record<string, unknown> = { doctorId };
  if (query.search) filter.$text = { $search: query.search };
  if (query.startDate || query.endDate) {
    filter.createdAt = {
      ...(query.startDate ? { $gte: new Date(`${query.startDate}T00:00:00.000Z`) } : {}),
      ...(query.endDate ? { $lte: new Date(`${query.endDate}T23:59:59.999Z`) } : {}),
    };
  }

  const [patients, total] = await Promise.all([
    Patient.find(filter)
      .select("-userId")
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Patient.countDocuments(filter),
  ]);

  response.json({
    data: patients,
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    },
  });
}

export async function listDoctors(request: Request, response: Response): Promise<void> {
  const query = parseQuery(listDoctorsQuerySchema, request.query);
  const filter: Record<string, unknown> = {};

  if (query.search) filter.$text = { $search: query.search };
  if (query.specialization) {
    filter.specialization = { $regex: escapeRegex(query.specialization), $options: "i" };
  }
  if (query.hospital) {
    filter.hospital = { $regex: escapeRegex(query.hospital), $options: "i" };
  }
  if (query.startDate || query.endDate) {
    filter.createdAt = {
      ...(query.startDate ? { $gte: new Date(`${query.startDate}T00:00:00.000Z`) } : {}),
      ...(query.endDate ? { $lte: new Date(`${query.endDate}T23:59:59.999Z`) } : {}),
    };
  }

  const [doctors, total] = await Promise.all([
    Doctor.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Doctor.countDocuments(filter),
  ]);

  response.json({
    data: doctors,
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    },
  });
}

export async function createDoctor(request: Request, response: Response): Promise<void> {
  const doctorData = createDoctorSchema.parse(request.body);
  const { user, temporaryPassword } = await createTemporaryDoctorAccount(doctorData.email);
  const doctor = await Doctor.create({ ...doctorData, userId: user._id }).catch(
    async (error: unknown) => {
      await User.deleteOne({ _id: user._id });
      throw error;
    },
  );
  const { userId: _userId, ...doctorResponse } = doctor.toObject();
  response.status(201).json({
    data: {
      ...doctorResponse,
      temporaryPassword,
    },
  });
}

export async function provisionDoctorAccount(
  request: Request,
  response: Response,
): Promise<void> {
  const doctorId = parseObjectId(request.params.id);
  const doctor = await Doctor.findById(doctorId).select("+userId");
  if (!doctor) throw new ApiError(404, "Doctor not found");
  if (doctor.userId) throw new ApiError(409, "Doctor account already exists");

  const { user, temporaryPassword } = await createTemporaryDoctorAccount(doctor.email);
  try {
    doctor.userId = user._id;
    await doctor.save();
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  response.status(201).json({
    data: {
      doctorId: doctor.id,
      email: user.email,
      temporaryPassword,
    },
  });
}

export async function resetDoctorAccountPassword(
  request: Request,
  response: Response,
): Promise<void> {
  const doctorId = parseObjectId(request.params.id);
  const doctor = await Doctor.findById(doctorId).select("+userId");
  if (!doctor) throw new ApiError(404, "Doctor not found");
  if (!doctor.userId) throw new ApiError(409, "Doctor account does not exist");

  const user = await User.findById(doctor.userId);
  if (!user || user.role !== "doctor") {
    throw new ApiError(409, "Doctor account is unavailable");
  }

  const temporaryPassword = randomBytes(24).toString("base64url");
  user.passwordHash = await bcrypt.hash(temporaryPassword, 12);
  user.mustChangePassword = true;
  user.tokenVersion += 1;
  await user.save();

  response.json({
    data: {
      doctorId: doctor.id,
      email: user.email,
      temporaryPassword,
    },
  });
}

export async function getDoctor(request: Request, response: Response): Promise<void> {
  const doctorId = parseObjectId(request.params.id);
  const doctor = await Doctor.findById(doctorId).lean();
  if (!doctor) throw new ApiError(404, "Doctor not found");
  response.json({ data: doctor });
}

export async function updateDoctor(request: Request, response: Response): Promise<void> {
  const doctorId = parseObjectId(request.params.id);
  const changes = updateDoctorSchema.parse(request.body);
  const doctor = await Doctor.findByIdAndUpdate(doctorId, changes, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!doctor) throw new ApiError(404, "Doctor not found");
  response.json({ data: doctor });
}

export async function deleteDoctor(request: Request, response: Response): Promise<void> {
  const doctorId = parseObjectId(request.params.id);
  const doctor = await Doctor.findById(doctorId).select("+userId");
  if (!doctor) throw new ApiError(404, "Doctor not found");

  // Preserve the doctor-patient relationship instead of orphaning patient records.
  const patientCount = await Patient.countDocuments({ doctorId });
  if (patientCount > 0) {
    throw new ApiError(409, "Cannot delete a doctor who still has patients");
  }

  await doctor.deleteOne();
  if (doctor.userId) {
    await User.deleteOne({ _id: doctor.userId });
  }
  response.status(204).end();
}

export async function listDoctorPatients(request: Request, response: Response): Promise<void> {
  const doctorId = parseObjectId(request.params.id);
  const doctorExists = await Doctor.exists({ _id: doctorId });
  if (!doctorExists) throw new ApiError(404, "Doctor not found");

  await sendDoctorPatients(doctorId, request, response);
}

export async function getOwnDoctorProfile(request: Request, response: Response): Promise<void> {
  const doctor = await Doctor.findOne({ userId: request.userId }).lean();
  if (!doctor) throw new ApiError(404, "Doctor profile not found");
  response.json({ data: doctor });
}

export async function listOwnDoctorPatients(
  request: Request,
  response: Response,
): Promise<void> {
  const doctor = await Doctor.findOne({ userId: request.userId }).select("_id").lean();
  if (!doctor) throw new ApiError(404, "Doctor profile not found");
  await sendDoctorPatients(doctor._id.toString(), request, response);
}
