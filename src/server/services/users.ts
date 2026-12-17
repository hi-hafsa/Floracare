import { queryOrNull } from "../../db/query.js";
import { store } from "../fallbackStore.js";

export async function getUser(userId: string) {
  const result = await queryOrNull("SELECT * FROM users WHERE id = $1", [userId]);
  if (result && result.rows.length > 0) {
    const u = result.rows[0];
    store.users[u.id] = u;
    return u;
  }
  // Return fallback user — per-id map to avoid Emma overwrite
  if (store.users[userId]) return store.users[userId];
  return store.user;
}

export async function loginOrSignup(email: any, name: any, mode: string = "login") {
  if (!email || typeof email !== "string") {
    return { status: 400, body: { error: "Email is required" } };
  }

  const result = await queryOrNull("SELECT * FROM users WHERE email = $1", [email]);
  if (result && result.rows.length > 0) {
    const u = result.rows[0];
    store.users[u.id] = u;
    store.user = u;
    return { status: 200, body: u };
  }

  // A login must never create an account implicitly.
  if (mode === "login") {
    return { status: 404, body: { error: "No account found for this email. Please sign up first." } };
  }

  // Fallback in-memory — keep per-email map so refresh keeps name
  const existingFallback = Object.values(store.users).find((u: any) => u.email === email);
  if (existingFallback) {
    return { status: 200, body: existingFallback };
  }

  if (result) {
    const id = "user_" + Date.now();
    const insertResult = await queryOrNull(
      "INSERT INTO users (id, email, name, avatar, bio, location) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
      [
        id,
        email,
        name || email.split("@")[0],
        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&h=200&fit=crop&auto=format",
        "Plant lover & green thumb explorer",
        "New York, NY",
      ]
    );
    if (insertResult && insertResult.rows.length > 0) {
      const u = insertResult.rows[0];
      store.users[u.id] = u;
      store.user = u;
      return { status: 201, body: u };
    }
  }

  const newUser = {
    id: "user_" + Date.now(),
    email,
    name: name || email.split("@")[0],
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&h=200&fit=crop&auto=format",
    bio: "Urban gardener and green thumb explorer",
    location: "New York, NY",
  };
  store.user = newUser;
  store.users[newUser.id] = newUser;
  return { status: 201, body: newUser };
}
