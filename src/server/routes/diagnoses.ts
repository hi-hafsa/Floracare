import { Router } from "express";
import { saveDiagnosis } from "../services/diagnoses.js";

export const diagnosesRouter = Router();

// 10. POST Save Diagnosis
diagnosesRouter.post("/diagnoses", async (req, res) => {
  res.status(201).json(await saveDiagnosis(req.body));
});
