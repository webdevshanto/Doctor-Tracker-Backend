// Configures API middleware, health reporting, route mounting, and centralized error handling.
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Request, type Response } from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import doctorRoutes from "./routes/doctor.routes.js";
import patientRoutes from "./routes/patient.routes.js";
import env from "./config/env.js";
import connectDatabase from "./config/database.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.get("/api/health", async (_request: Request, response: Response) => {
  try {
    await connectDatabase();
  } catch (error) {
    console.error(
      "Database health check failed:",
      error instanceof Error ? { name: error.name, message: error.message } : "Unknown error",
    );
    response.status(503).json({
      status: "unavailable",
      database: "disconnected",
    });
    return;
  }

  response.json({
    status: "ok",
    database: "connected",
  });
});

app.use(async (_request, _response, next) => {
  try {
    await connectDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use((_request, response) => {
  response.status(404).json({ error: "Route not found" });
});
app.use(errorHandler);

export default app;
