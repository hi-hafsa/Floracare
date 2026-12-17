import { queryOrNull } from "../../db/query.js";
import { DEFAULT_USER_ID } from "../config.js";
import { store } from "../fallbackStore.js";

export async function saveDiagnosis(input: any) {
  const {
    plantId,
    issue,
    scientificIssue,
    confidence,
    description,
    organicTreatment,
    chemicalTreatment,
    imageUrl,
    userId = DEFAULT_USER_ID,
  } = input;

  const id = "diag_" + Date.now();
  const result = await queryOrNull(
    `INSERT INTO diagnoses (
      id, plant_id, user_id, issue, scientific_issue, confidence,
      description, organic_treatment, chemical_treatment, image_url, date
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
    RETURNING *`,
    [
      id,
      plantId || null,
      userId,
      issue,
      scientificIssue || "",
      confidence || "High Confidence Match",
      description,
      organicTreatment,
      chemicalTreatment,
      imageUrl || null,
    ]
  );

  const diagObj = {
    id,
    plantId,
    userId,
    issue,
    scientificIssue,
    confidence,
    description,
    organicTreatment,
    chemicalTreatment,
    imageUrl,
    date: new Date().toISOString(),
  };

  store.diagnoses.unshift(diagObj);

  if (plantId) {
    await queryOrNull(
      "INSERT INTO care_logs (id, plant_id, type, notes, logged_at) VALUES ($1, $2, $3, $4, NOW())",
      ["log_" + Date.now(), plantId, "diagnosis", `Diagnosed: ${issue}`]
    );
    store.careLogs.unshift({
      id: "log_" + Date.now(),
      plantId,
      type: "diagnosis",
      notes: `Diagnosed: ${issue}`,
      loggedAt: new Date().toISOString(),
    });
  }

  return result ? result.rows[0] : diagObj;
}
