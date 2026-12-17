import { Router } from "express";
import { DEFAULT_USER_ID } from "../config.js";
import { scanPlant } from "../services/ai.js";
import { chatWithIvy, getIvyHistory } from "../services/ivy.js";

export const aiRouter = Router();

// 9. AI Scan Endpoint
aiRouter.post("/ai/scan", async (req, res) => {
  res.json(await scanPlant(req.body));
});

// 11. AI Ivy Chat Advisor
aiRouter.post("/ivy/chat", async (req, res) => {
  res.json(await chatWithIvy(req.body));
});

// 12. GET Ivy History
aiRouter.get("/ivy/history", async (req, res) => {
  const userId = (req.query.userId as string) || DEFAULT_USER_ID;
  res.json(await getIvyHistory(userId));
});
