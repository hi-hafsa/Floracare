import { queryOrNull } from "../../db/query.js";
import { formatDhakaTime } from "../../utils/dateTime.js";
import { ai, DEFAULT_USER_ID } from "../config.js";
import { store } from "../fallbackStore.js";

export async function chatWithIvy(input: any) {
  const { message, history, userId = DEFAULT_USER_ID } = input;
  const userCreatedAt = new Date().toISOString();

  await queryOrNull(
    "INSERT INTO ivy_messages (id, user_id, role, text, created_at) VALUES ($1, $2, $3, $4, NOW())",
    ["ivy_u_" + Date.now(), userId, "user", message]
  );

  let replyText = "";
  if (ai) {
    try {
      const systemInstruction = `You are Flora, a compassionate, warm, and highly knowledgeable botanical advisor and houseplant expert.
You provide encouraging, practical, scientifically sound plant care advice.
Keep answers concise (2 to 4 short paragraphs or actionable bullet points) so they are effortless to read.`;

      const contents: any[] = [];
      if (Array.isArray(history)) {
        for (const item of history.slice(-6)) {
          contents.push({
            role: item.role === "ivy" ? "model" : "user",
            parts: [{ text: item.text }],
          });
        }
      }
      contents.push({ role: "user", parts: [{ text: message }] });

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents,
        config: { systemInstruction },
      });
      replyText = response.text || "I am happy to help you nurture your garden! Check your soil moisture 2 inches down.";
    } catch (e) {
      replyText = "Houseplants thrive with consistent light and proper drainage. Always avoid standing stagnant water!";
    }
  } else {
    replyText =
      "Great question! Based on what you're describing, common culprits include inconsistent moisture or fluctuating light. Check the soil 2 inches down: if dry, provide a deep soak; if moist, hold off and ensure good air circulation.";
  }

  const ivyMsgId = "ivy_r_" + Date.now();
  const replyCreatedAt = new Date().toISOString();
  await queryOrNull(
    "INSERT INTO ivy_messages (id, user_id, role, text, created_at) VALUES ($1, $2, $3, $4, NOW())",
    [ivyMsgId, userId, "ivy", replyText]
  );

  store.ivyMessages.push(
    {
      id: "u_" + Date.now(),
      role: "user",
      text: message,
      time: formatDhakaTime(userCreatedAt),
      createdAt: userCreatedAt,
      userId,
    },
    {
      id: ivyMsgId,
      role: "ivy",
      text: replyText,
      time: formatDhakaTime(replyCreatedAt),
      createdAt: replyCreatedAt,
      userId,
    }
  );

  return {
    reply: replyText,
    id: ivyMsgId,
    time: formatDhakaTime(replyCreatedAt),
    createdAt: replyCreatedAt,
  };
}

export async function getIvyHistory(userId: string) {
  const result = await queryOrNull(
    "SELECT * FROM ivy_messages WHERE user_id = $1 ORDER BY created_at ASC LIMIT 50",
    [userId]
  );
  if (result && result.rows.length > 0) {
    return result.rows.map((row) => ({
      id: row.id,
      role: row.role,
      text: row.text,
      time: formatDhakaTime(row.created_at),
      createdAt: row.created_at,
    }));
  }
  const filtered = store.ivyMessages.filter((m: any) => !m.userId || m.userId === userId);
  if (filtered.length > 0) return filtered;
  return filtered;
}
