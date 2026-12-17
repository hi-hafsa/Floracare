import { queryOrNull } from "../../db/query.js";
import { FALLBACK_USER } from "../../fallbackData.js";
import { DEFAULT_USER_ID } from "../config.js";
import { store } from "../fallbackStore.js";
import { toPlantDto } from "../mappers.js";

export async function listPlants(userId: string) {
  const result = await queryOrNull(
    "SELECT * FROM plants WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  );

  if (result && result.rows.length > 0) {
    const now = Date.now();
    return result.rows.map((row) => toPlantDto(row, now));
  }

  // Fallback in-memory plants — filter by userId so new users don't see Emma's plants
  const filtered = store.plants.filter((p) => p.userId === userId);
  // If user has no plants yet but is Emma, show fallback Emma plants; else show only theirs (or empty)
  if (filtered.length > 0) return filtered;
  if (userId === FALLBACK_USER.id || userId === DEFAULT_USER_ID) return store.plants.filter((p) => p.userId === FALLBACK_USER.id);
  return filtered;
}

export async function createPlant(input: any) {
  const {
    nickname,
    species,
    scientificName,
    wateringFrequency,
    image,
    notes,
    sunlight,
    soil,
    temperature,
    humidity,
    fertilizer,
    userId = DEFAULT_USER_ID,
  } = input;

  const id = "plant_" + Date.now();
  const defaultImage =
    image ||
    "https://images.unsplash.com/photo-1545241047-6083a3684587?w=800&h=800&fit=crop&auto=format";

  const result = await queryOrNull(
    `INSERT INTO plants (
      id, user_id, nickname, species, scientific_name, status, image,
      watering_frequency, last_watered, notes, sunlight, soil,
      temperature, humidity, fertilizer
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, $10, $11, $12, $13, $14)
    RETURNING *`,
    [
      id,
      userId,
      nickname || species,
      species,
      scientificName || species,
      "healthy",
      defaultImage,
      Number(wateringFrequency) || 7,
      notes || "",
      sunlight || "Bright indirect light",
      soil || "Well-draining potting mix",
      temperature || "65–85°F (18–29°C)",
      humidity || "Moderate (50%+)",
      fertilizer || "Monthly in spring & summer",
    ]
  );

  const newPlant = {
    id,
    userId,
    nickname: nickname || species,
    species,
    scientificName: scientificName || species,
    status: "healthy" as const,
    image: defaultImage,
    wateringFrequency: Number(wateringFrequency) || 7,
    lastWatered: new Date().toISOString(),
    notes: notes || "",
    sunlight: sunlight || "Bright indirect light",
    soil: soil || "Well-draining potting mix",
    temperature: temperature || "65–85°F (18–29°C)",
    humidity: humidity || "Moderate (50%+)",
    fertilizer: fertilizer || "Monthly in spring & summer",
    createdAt: new Date().toISOString(),
  };

  store.plants.unshift(newPlant);
  return result ? result.rows[0] : newPlant;
}

export async function getPlantDetail(id: string) {
  const plantRes = await queryOrNull("SELECT * FROM plants WHERE id = $1", [id]);

  if (plantRes && plantRes.rows.length > 0) {
    const row = plantRes.rows[0];
    const logsRes = await queryOrNull(
      "SELECT * FROM care_logs WHERE plant_id = $1 ORDER BY logged_at DESC",
      [id]
    );
    const diagnosesRes = await queryOrNull(
      "SELECT * FROM diagnoses WHERE plant_id = $1 ORDER BY date DESC",
      [id]
    );

    return {
      ...toPlantDto(row),
      careLogs: logsRes ? logsRes.rows : [],
      diagnoses: diagnosesRes ? diagnosesRes.rows : [],
    };
  }

  // Memory fallback
  const found = store.plants.find((p) => p.id === id) || store.plants[0];
  const logs = store.careLogs.filter((l) => l.plantId === id);
  const diags = store.diagnoses.filter((d) => d.plantId === id);

  return {
    ...found,
    careLogs: logs.length > 0 ? logs : [
      { id: "cl_1", plantId: id, type: "water", notes: "Regular watering", loggedAt: new Date(Date.now() - 2 * 86400000).toISOString() },
      { id: "cl_2", plantId: id, type: "water", notes: "Deep soak with filtered water", loggedAt: new Date(Date.now() - 9 * 86400000).toISOString() },
    ],
    diagnoses: diags,
  };
}

export async function logCare(id: string, input: any) {
  const { type = "water", notes = "Watered plant" } = input;
  const logId = "log_" + Date.now();

  await queryOrNull(
    "INSERT INTO care_logs (id, plant_id, type, notes, logged_at) VALUES ($1, $2, $3, $4, NOW())",
    [logId, id, type, notes]
  );

  if (type === "water") {
    await queryOrNull(
      "UPDATE plants SET last_watered = NOW(), status = 'healthy' WHERE id = $1",
      [id]
    );
  }

  // In-memory update
  const pIndex = store.plants.findIndex((p) => p.id === id);
  if (pIndex !== -1 && type === "water") {
    store.plants[pIndex].lastWatered = new Date().toISOString();
    store.plants[pIndex].status = "healthy";
  }
  store.careLogs.unshift({
    id: logId,
    plantId: id,
    type,
    notes,
    loggedAt: new Date().toISOString(),
  });

  return { success: true, logId, loggedAt: new Date().toISOString() };
}

export async function updatePlant(id: string, input: any) {
  const { nickname, notes, wateringFrequency } = input;

  await queryOrNull(
    "UPDATE plants SET nickname = COALESCE($1, nickname), notes = COALESCE($2, notes), watering_frequency = COALESCE($3, watering_frequency) WHERE id = $4",
    [nickname, notes, wateringFrequency ? Number(wateringFrequency) : null, id]
  );

  const p = store.plants.find((pl) => pl.id === id);
  if (p) {
    if (nickname) p.nickname = nickname;
    if (notes !== undefined) p.notes = notes;
    if (wateringFrequency) p.wateringFrequency = Number(wateringFrequency);
  }

  return { success: true };
}

export async function deletePlant(id: string) {
  await queryOrNull("DELETE FROM plants WHERE id = $1", [id]);
  store.plants = store.plants.filter((p) => p.id !== id);
  return { success: true };
}
