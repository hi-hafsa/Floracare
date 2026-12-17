import { Router } from "express";
import { DEFAULT_USER_ID } from "../config.js";
import { store } from "../fallbackStore.js";
import {
  addConversationStream,
  addUserStream,
  openSseStream,
  removeConversationStream,
  removeUserStream,
  type SseClient,
} from "../sse.js";
import { listConversations, openConversation, sendMessage } from "../services/conversations.js";

export const conversationsRouter = Router();

// 16. GET User Conversations
conversationsRouter.get("/conversations", async (req, res) => {
  const userId = (req.query.userId as string) || DEFAULT_USER_ID;
  res.json(await listConversations(userId));
});

// 17. GET User Realtime Stream (Server-Sent Events)
conversationsRouter.get("/conversations/events", (req, res) => {
  const userId = (req.query.userId as string) || DEFAULT_USER_ID;
  const client: SseClient = { userId, response: res };

  openSseStream(
    req,
    res,
    { userId },
    () => addUserStream(userId, client),
    () => removeUserStream(userId, client)
  );
});

// 18. GET Conversation Realtime Stream (Server-Sent Events)
conversationsRouter.get("/conversations/:id/events", (req, res) => {
  const { id } = req.params;
  const userId = (req.query.userId as string) || DEFAULT_USER_ID;
  const memoryConversation = store.conversations.find((conversation) => conversation.id === id);

  // Avoid a database round-trip before opening the stream. The message POST
  // route still validates the sender against the persisted participants.
  if (
    memoryConversation &&
    memoryConversation.buyerId !== userId &&
    memoryConversation.sellerId !== userId
  ) {
    return res.status(403).json({ error: "You are not a participant in this conversation" });
  }

  const client: SseClient = { userId, response: res };

  openSseStream(
    req,
    res,
    { conversationId: id },
    () => addConversationStream(id, client),
    () => removeConversationStream(id, client)
  );
});

// 18. POST Open Conversation
conversationsRouter.post("/conversations", async (req, res) => {
  const { listingId, buyerId = DEFAULT_USER_ID } = req.body;
  const { status, body } = await openConversation(listingId, buyerId);
  res.status(status).json(body);
});

// 19. POST Send Message in Conversation
conversationsRouter.post("/conversations/:id/messages", async (req, res) => {
  const { status, body } = await sendMessage(req.params.id, req.body);
  res.status(status).json(body);
});
