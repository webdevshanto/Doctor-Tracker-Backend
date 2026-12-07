// Limits patient self-service updates to basic profile and contact fields.
import { z } from "zod";

export const updateOwnPatientProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    age: z.number().int().min(0).max(120).optional(),
    phone: z.string().trim().min(5).max(30).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");
