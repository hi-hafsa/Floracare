import { GoogleGenAI } from "@google/genai";

export const PORT = Number(process.env.PORT || 3000);
export const DEFAULT_USER_ID = "user_emma";

// Initialize Gemini Client if API key is present
const geminiApiKey = process.env.GEMINI_API_KEY;

export const ai: GoogleGenAI | null = geminiApiKey
  ? new GoogleGenAI({ apiKey: geminiApiKey })
  : null;
