// Handles patient record queries and mutations while validating their doctor relationships.
import type { Request, Response } from "express";
import { Doctor } from "../models/Doctor.js";
import { Patient } from "../models/Patient.js";
import { ApiError } from "../utils/ApiError.js";
import { parseQuery } from "../utils/parseQuery.js";
import { escapeRegex } from "../validators/common.js";
import { parseObjectId } from "../validators/objectId.js";
import {
  createPatientForDoctorSchema,
  createPatientSchema,
  listPatientsQuerySchema,
  updatePatientSchema,
} from "../validators/patient.js";
import { updateOwnPatientProfileSchema } from "../validators/patientProfile.js";

async function ensureDoctorExists(doctorId: string): Promise<void> {
  if (!(await Doctor.exists({ _id: doctorId }))) {
    throw new ApiError(404, "Doctor not found");
  }
}

export async function listPatients(request: Request, response: Response): Promise<void> {
  const query = parseQuery(listPatientsQuerySchema, request.query);
  const filter: Record<string, unknown> = {};

  if (query.search) filter.$text = { $search: query.search };
  if (query.condition) {
    filter.condition = { $regex: escapeRegex(query.condition), $options: "i" };
  }
  if (query.doctorId) filter.doctorId = query.doctorId;
  if (query.startDate || query.endDate) {
    filter.createdAt = {
      ...(query.startDate ? { $gte: new Date(`${query.startDate}T00:00:00.000Z`) } : {}),
      ...(query.endDate ? { $lte: new Date(`${query.endDate}T23:59:59.999Z`) } : {}),
    };
  }

  const [patients, total] = await Promise.all([
    Patient.find(filter)
      .select("-userId")
      .populate("doctorId", "name specialization hospital")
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

export async function createPatient(request: Request, response: Response): Promise<void> {
  const patientData = createPatientSchema.parse(request.body);
  await ensureDoctorExists(patientData.doctorId);
  const patient = await Patient.create(patientData);
  response.status(201).json({ data: patient });
}

export async function createPatientForDoctor(request: Request, response: Response): Promise<void> {
  const doctorId = parseObjectId(request.params.doctorId);
  const patientData = createPatientForDoctorSchema.parse(request.body);
  await ensureDoctorExists(doctorId);
  const patient = await Patient.create({ ...patientData, doctorId });
  response.status(201).json({ data: patient });
}

export async function getPatient(request: Request, response: Response): Promise<void> {
  const patientId = parseObjectId(request.params.id);
  const patient = await Patient.findById(patientId)
    .select("-userId")
    .populate("doctorId", "name specialization hospital")
    .lean();
  if (!patient) throw new ApiError(404, "Patient not found");
  response.json({ data: patient });
}

export async function getOwnPatientProfile(request: Request, response: Response): Promise<void> {
  const patient = await Patient.findOne({ userId: request.userId })
    .select("-userId")
    .populate("doctorId", "name specialization hospital")
    .lean();
  if (!patient) throw new ApiError(404, "Patient profile not found");
  response.json({ data: patient });
}

export async function updateOwnPatientProfile(
  request: Request,
  response: Response,
): Promise<void> {
  const changes = updateOwnPatientProfileSchema.parse(request.body);
  const patient = await Patient.findOneAndUpdate(
    { userId: request.userId },
    changes,
    { returnDocument: "after", runValidators: true },
  )
    .select("-userId")
    .populate("doctorId", "name specialization hospital")
    .lean();
  if (!patient) throw new ApiError(404, "Patient profile not found");
  response.json({ data: patient });
}

export async function updatePatient(request: Request, response: Response): Promise<void> {
  const patientId = parseObjectId(request.params.id);
  const changes = updatePatientSchema.parse(request.body);
  if (changes.doctorId) await ensureDoctorExists(changes.doctorId);

  const patient = await Patient.findByIdAndUpdate(patientId, changes, {
    returnDocument: "after",
    runValidators: true,
  })
    .select("-userId")
    .populate("doctorId", "name specialization hospital");
  if (!patient) throw new ApiError(404, "Patient not found");
  response.json({ data: patient });
}

export async function deletePatient(request: Request, response: Response): Promise<void> {
  const patientId = parseObjectId(request.params.id);
  const patient = await Patient.findByIdAndDelete(patientId);
  if (!patient) throw new ApiError(404, "Patient not found");
  response.status(204).end();
}

export async function deletePatientForDoctor(
  request: Request,
  response: Response,
): Promise<void> {
  const doctorId = parseObjectId(request.params.id);
  const patientId = parseObjectId(request.params.patientId);
  const patient = await Patient.findOneAndDelete({ _id: patientId, doctorId });
  if (!patient) {
    throw new ApiError(404, "Patient not found for this doctor");
  }
  response.status(204).end();
}
