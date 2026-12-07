// Connects to MongoDB and prepares its indexes before the API accepts requests.
import app from "./app.js";
import connectDatabase from "./config/database.js";
import env from "./config/env.js";

async function startServer(): Promise<void> {
  await connectDatabase();

  app.listen(env.PORT, () => {
    console.log(`API server listening on port ${env.PORT}`);
  });
}

startServer().catch((error: unknown) => {
  console.error(
    "Unable to start API server:",
    error instanceof Error ? { name: error.name, message: error.message } : "Unknown error",
  );
  process.exit(1);
});
