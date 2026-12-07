// Validates dashboard date windows and prevents unbounded analytics queries.
import { z } from "zod";
import { dateOnlySchema } from "./common.js";

export const dashboardQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(365).optional(),
    startDate: dateOnlySchema.optional(),
    endDate: dateOnlySchema.optional(),
  })
  .strict()
  .superRefine((query, context) => {
    if (Boolean(query.startDate) !== Boolean(query.endDate)) {
      context.addIssue({
        code: "custom",
        message: "startDate and endDate must be provided together",
        path: ["startDate"],
      });
    }

    if (query.startDate && query.endDate && query.startDate > query.endDate) {
      context.addIssue({
        code: "custom",
        message: "startDate must be before or equal to endDate",
        path: ["endDate"],
      });
    }

    if ((query.startDate || query.endDate) && query.days !== undefined) {
      context.addIssue({
        code: "custom",
        message: "Use either days or a date range, not both",
        path: ["days"],
      });
    }

    if (query.startDate && query.endDate) {
      const start = new Date(`${query.startDate}T00:00:00.000Z`).getTime();
      const end = new Date(`${query.endDate}T00:00:00.000Z`).getTime();
      if (end - start > 364 * 24 * 60 * 60 * 1000) {
        context.addIssue({
          code: "custom",
          message: "Date range cannot exceed 365 days",
          path: ["endDate"],
        });
      }
    }
  });
