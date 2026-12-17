import {
  FALLBACK_USER,
  FALLBACK_PLANTS,
  FALLBACK_LISTINGS,
  FALLBACK_CONVERSATIONS,
} from "../fallbackData.js";

// In-memory runtime state for when local database isn't yet migrated or reachable
export const store = {
  user: { ...FALLBACK_USER },
  users: { [FALLBACK_USER.id]: { ...FALLBACK_USER } } as Record<string, any>,
  plants: [...FALLBACK_PLANTS],
  listings: [...FALLBACK_LISTINGS],
  conversations: [...FALLBACK_CONVERSATIONS],
  diagnoses: [] as any[],
  careLogs: [] as any[],
  ivyMessages: [] as any[], // {id, role, text, time, userId?} — filtered per user on fallback
};
