// Defines patient payloads and filters, including validation for doctor references.
import mongoose from "mongoose";
import { z } from "zod";
import { dateOnlySchema, paginationSchema } from "./common.js";

const doctorIdSchema = z.string().refine(mongoose.isValidObjectId, "Invalid doctorId");

export const createPatientSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    age: z.number().int().min(0).max(120).optional(),
    phone: z.string().trim().min(5).max(30).optional(),
    email: z.string().trim().email().transform((value) => value.toLowerCase()).optional(),
    condition: z.string().trim().min(2).max(120),
    doctorId: doctorIdSchema,
  })
  .strict();

export const createPatientForDoctorSchema = createPatientSchema.omit({ doctorId: true });

export const updatePatientSchema = createPatientSchema
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const listPatientsQuerySchema = z
  .object({
    ...paginationSchema,
    search: z.string().trim().max(100).optional(),
    condition: z.string().trim().max(120).optional(),
    doctorId: doctorIdSchema.optional(),
    startDate: dateOnlySchema.optional(),
    endDate: dateOnlySchema.optional(),
  })
  .strict()
  .refine(
    ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate,
    "startDate must be before or equal to endDate",
  );
