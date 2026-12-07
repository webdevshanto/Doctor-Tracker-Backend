// Builds dashboard totals and date-based patient and doctor analytics from MongoDB.
import type { Request, Response } from "express";
import { Doctor } from "../models/Doctor.js";
import { Patient } from "../models/Patient.js";
import { parseQuery } from "../utils/parseQuery.js";
import { dashboardQuerySchema } from "../validators/dashboard.js";

export async function getDashboard(request: Request, response: Response): Promise<void> {
  const query = parseQuery(dashboardQuerySchema, request.query);
  const days = query.days ?? 30;
  const end = query.endDate
    ? new Date(`${query.endDate}T23:59:59.999Z`)
    : new Date();
  const start = query.startDate
    ? new Date(`${query.startDate}T00:00:00.000Z`)
    : new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() - days + 1));
  const dateFilter = { $gte: start, $lte: end };

  const [totalDoctors, totalPatients, patientsPerDoctor, patientsByDate, doctorsByDate] =
    await Promise.all([
      Doctor.countDocuments(),
      Patient.countDocuments(),
      Doctor.aggregate([
        // Count related patients in MongoDB without loading their documents into the API.
        {
          $lookup: {
            from: Patient.collection.name,
            let: { doctorId: "$_id" },
            pipeline: [
              { $match: { $expr: { $eq: ["$doctorId", "$$doctorId"] } } },
              { $count: "count" },
            ],
            as: "patientStats",
          },
        },
        {
          $project: {
            _id: 0,
            doctorId: "$_id",
            doctorName: "$name",
            patientCount: { $ifNull: [{ $arrayElemAt: ["$patientStats.count", 0] }, 0] },
          },
        },
        { $sort: { patientCount: -1, doctorName: 1 } },
      ]),
      Patient.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: dateFilter } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "UTC",
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Doctor.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: dateFilter } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "UTC",
              },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

  const patientCounts = new Map<string, number>();
  const doctorCounts = new Map<string, number>();
  for (const { _id, count } of patientsByDate) patientCounts.set(_id, count);
  for (const { _id, count } of doctorsByDate) doctorCounts.set(_id, count);
  const dailyStats: Array<{ date: string; doctorCount: number; patientCount: number }> = [];
  const currentDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  while (currentDay <= lastDay) {
    const date = currentDay.toISOString().slice(0, 10);
    dailyStats.push({
      date,
      doctorCount: doctorCounts.get(date) ?? 0,
      patientCount: patientCounts.get(date) ?? 0,
    });
    currentDay.setUTCDate(currentDay.getUTCDate() + 1);
  }

  response.json({
    data: {
      totalDoctors,
      totalPatients,
      patientsPerDoctor,
      patientsByDate: dailyStats.map(({ date, patientCount }) => ({
        date,
        count: patientCount,
      })),
      dailyStats,
      dateRange: {
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
      },
    },
  });
}
