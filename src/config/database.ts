// Establishes the MongoDB connection and ensures the application indexes are present.
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { Doctor } from "../models/Doctor.js";
import { Patient } from "../models/Patient.js";
import { User } from "../models/User.js";
import env from "./env.js";

let connectionPromise: Promise<void> | undefined;
let adminBootstrapPromise: Promise<void> | undefined;
let indexesReady = false;
let adminBootstrapped = false;

async function ensureConfiguredAdmin(): Promise<void> {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = env;
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existingUser = await User.findOne({ email }).select("_id role");
  if (existingUser) {
    if (existingUser.role !== "admin") {
      throw new Error("ADMIN_EMAIL is already assigned to a non-admin account.");
    }
    console.log("Admin account already exists; no changes made.");
    return;
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  try {
    await User.create({ email, passwordHash, role: "admin" });
    console.log("Admin account created.");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      console.log("Admin account already exists; no changes made.");
      return;
    }
    throw error;
  }
}

async function ensureDatabaseReady(): Promise<void> {
  if (mongoose.connection.readyState === 1 && indexesReady) return;

  const pendingConnection =
    connectionPromise ??
    (connectionPromise = (async () => {
      if (mongoose.connection.readyState !== 1) {
        await mongoose.connect(env.MONGODB_URI);
      }
      if (!indexesReady) {
        await Promise.all([
          Doctor.createIndexes(),
          Patient.createIndexes(),
          User.createIndexes(),
        ]);
        await User.updateMany({ role: { $exists: false } }, { $set: { role: "admin" } });
        await User.updateMany(
          { mustChangePassword: { $exists: false } },
          { $set: { mustChangePassword: false } },
        );
        await User.updateMany(
          { tokenVersion: { $exists: false } },
          { $set: { tokenVersion: 0 } },
        );
        indexesReady = true;
      }
      console.log("Connected to MongoDB");
    })());

  try {
    await pendingConnection;
  } finally {
    if (connectionPromise === pendingConnection) {
      connectionPromise = undefined;
    }
  }
}

async function ensureAdminBootstrapped(): Promise<void> {
  if (adminBootstrapped) return;

  const pendingBootstrap =
    adminBootstrapPromise ??
    (adminBootstrapPromise = ensureConfiguredAdmin().then(() => {
      adminBootstrapped = true;
    }));

  try {
    await pendingBootstrap;
  } finally {
    if (adminBootstrapPromise === pendingBootstrap) {
      adminBootstrapPromise = undefined;
    }
  }
}

async function connectDatabase(options: { bootstrapAdmin?: boolean } = {}): Promise<void> {
  await ensureDatabaseReady();
  if (options.bootstrapAdmin !== false) {
    await ensureAdminBootstrapped();
  }
}

export default connectDatabase;
