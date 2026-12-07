// Defines validated doctor payloads and query filters used by directory endpoints.
import { z } from "zod";
import { dateOnlySchema, paginationSchema } from "./common.js";

export const createDoctorSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    specialization: z.string().trim().min(2).max(120),
    hospital: z.string().trim().min(2).max(160),
    phone: z.string().trim().min(5).max(30),
    email: z.string().trim().email().transform((value) => value.toLowerCase()),
  })
  .strict();

export const updateDoctorSchema = createDoctorSchema
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const listDoctorsQuerySchema = z
  .object({
    ...paginationSchema,
    search: z.string().trim().max(100).optional(),
    specialization: z.string().trim().max(120).optional(),
    hospital: z.string().trim().max(160).optional(),
    startDate: dateOnlySchema.optional(),
    endDate: dateOnlySchema.optional(),
  })
  .strict()
  .refine(
    ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate,
    "startDate must be before or equal to endDate",
  );

export const listDoctorPatientsQuerySchema = z
  .object({
    ...paginationSchema,
    search: z.string().trim().max(100).optional(),
    startDate: dateOnlySchema.optional(),
    endDate: dateOnlySchema.optional(),
  })
  .strict()
  .refine(
    ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate,
    "startDate must be before or equal to endDate",
  );
