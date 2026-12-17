import express from "express";
import { apiLogger } from "../middleware/apiLogger.js";
import { aiRouter } from "./routes/ai.js";
import { authRouter } from "./routes/auth.js";
import { conversationsRouter } from "./routes/conversations.js";
import { diagnosesRouter } from "./routes/diagnoses.js";
import { listingsRouter } from "./routes/listings.js";
import { plantsRouter } from "./routes/plants.js";
import { usersRouter } from "./routes/users.js";

export function createApp() {
  const app = express();

  app.use(express.json({ limit: "25mb" }));
  app.use(apiLogger);

  // API ROUTES
  app.use("/api", usersRouter);
  app.use("/api", authRouter);
  app.use("/api", plantsRouter);
  app.use("/api", aiRouter);
  app.use("/api", diagnosesRouter);
  app.use("/api", listingsRouter);
  app.use("/api", conversationsRouter);

  return app;
}
