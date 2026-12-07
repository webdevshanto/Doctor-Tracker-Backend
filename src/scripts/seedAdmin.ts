// Creates the configured administrator once, hashing the password before storage.
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import env from "../config/env.js";
import connectDatabase from "../config/database.js";
import { User } from "../models/User.js";

const resetPassword = process.argv.includes("--reset-password");

async function seedAdmin(): Promise<void> {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env before seeding.");
  }
  if (env.ADMIN_PASSWORD.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
  }

  await connectDatabase({ bootstrapAdmin: false });
  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const existingAdmin = await User.findOne({ email });
  if (existingAdmin) {
    if (resetPassword) {
      const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
      await User.updateOne(
        { _id: existingAdmin._id },
        { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
      );
      console.log("Admin password reset from backend/.env.");
      return;
    }

    console.log("Admin account already exists; no changes made.");
    return;
  }

  if (resetPassword) {
    throw new Error("Admin account does not exist. Run the seed:admin command first.");
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  await User.create({ email, passwordHash });
  console.log("Admin account created.");
}

seedAdmin()
  .catch((error: unknown) => {
    console.error(
      "Unable to seed admin:",
      error instanceof Error ? { name: error.name, message: error.message } : "Unknown error",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
