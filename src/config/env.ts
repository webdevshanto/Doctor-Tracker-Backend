// Loads and validates environment settings once so invalid configuration fails at startup.
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const mongoUriSchema = z.string().refine((value) => {
  const separator = value.indexOf("://");
  if (separator === -1) return false;

  const scheme = value.slice(0, separator);
  if (scheme !== "mongodb" && scheme !== "mongodb+srv") return false;

  const authorityAndPath = value.slice(separator + 3);
  const pathStart = authorityAndPath.indexOf("/");
  if (pathStart === -1) return false;

  const databasePath = authorityAndPath.slice(pathStart + 1).split(/[?#]/, 1)[0];
  return databasePath.length > 0;
}, "MONGODB_URI must be a MongoDB URI with a database name");

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().url(),
  MONGODB_URI: mongoUriSchema,
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.enum(["15m", "1h", "1d", "7d"]).default("1d"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  ADMIN_EMAIL: z.string().trim().email().transform((value) => value.toLowerCase()),
  ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 characters"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment configuration:", result.error.flatten().fieldErrors);
  process.exit(1);
}

const env = result.data;

export default env;
