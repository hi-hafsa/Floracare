import { Router } from "express";
import { DEFAULT_USER_ID } from "../config.js";
import {
  createPlant,
  deletePlant,
  getPlantDetail,
  listPlants,
  logCare,
  updatePlant,
} from "../services/plants.js";

export const plantsRouter = Router();

// 3. GET Plants for user
plantsRouter.get("/plants", async (req, res) => {
  const userId = (req.query.userId as string) || DEFAULT_USER_ID;
  res.json(await listPlants(userId));
});

// 4. POST Create Plant
plantsRouter.post("/plants", async (req, res) => {
  res.status(201).json(await createPlant(req.body));
});

// 5. GET Single Plant with Care Logs & Diagnoses
plantsRouter.get("/plants/:id", async (req, res) => {
  res.json(await getPlantDetail(req.params.id));
});

// 6. POST Log Care / Water a Plant
plantsRouter.post("/plants/:id/care", async (req, res) => {
  res.json(await logCare(req.params.id, req.body));
});

// 7. PUT Update Plant
plantsRouter.put("/plants/:id", async (req, res) => {
  res.json(await updatePlant(req.params.id, req.body));
});

// 8. DELETE Plant
plantsRouter.delete("/plants/:id", async (req, res) => {
  res.json(await deletePlant(req.params.id));
});
