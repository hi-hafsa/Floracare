import type { Request, Response } from "express";

export type SseClient = {
  userId: string;
  response: Response;
};

export type SseEvent = {
  type: string;
  conversationId: string;
  message?: any;
};

const conversationStreams = new Map<string, Set<SseClient>>();
const userStreams = new Map<string, Set<SseClient>>();

function writeEvent(clients: Set<SseClient>, event: SseEvent) {
  const payload = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  for (const client of clients) {
    if (client.response.writableEnded) {
      clients.delete(client);
      continue;
    }
    try {
      client.response.write(payload);
    } catch {
      clients.delete(client);
    }
  }
}

/**
 * Send a realtime event to every browser currently viewing a conversation.
 * REST remains the source of truth; this only pushes the new message immediately.
 */
export function broadcastConversationEvent(conversationId: string, event: SseEvent) {
  const clients = conversationStreams.get(conversationId);
  if (!clients) return;

  writeEvent(clients, event);

  if (clients.size === 0) conversationStreams.delete(conversationId);
}

export function broadcastUserEvent(userId: string, event: SseEvent) {
  const clients = userStreams.get(userId);
  if (!clients) return;

  writeEvent(clients, event);

  if (clients.size === 0) userStreams.delete(userId);
}

export function addUserStream(userId: string, client: SseClient) {
  const clients = userStreams.get(userId) || new Set<SseClient>();
  clients.add(client);
  userStreams.set(userId, clients);
}

export function removeUserStream(userId: string, client: SseClient) {
  const currentClients = userStreams.get(userId);
  currentClients?.delete(client);
  if (currentClients && currentClients.size === 0) userStreams.delete(userId);
}

export function addConversationStream(conversationId: string, client: SseClient) {
  const clients = conversationStreams.get(conversationId) || new Set<SseClient>();
  clients.add(client);
  conversationStreams.set(conversationId, clients);
}

export function removeConversationStream(conversationId: string, client: SseClient) {
  const currentClients = conversationStreams.get(conversationId);
  currentClients?.delete(client);
  if (currentClients && currentClients.size === 0) conversationStreams.delete(conversationId);
}

export function openSseStream(
  req: Request,
  res: Response,
  connectedData: Record<string, unknown>,
  register: () => void,
  cleanup: () => void
) {
  res.status(200);
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  res.socket?.setKeepAlive(true);
  res.socket?.setTimeout(0);

  register();

  // Tell EventSource how quickly to reconnect after a temporary disconnect.
  res.write("retry: 3000\n\n");
  res.write(`event: connected\ndata: ${JSON.stringify(connectedData)}\n\n`);

  // Proxies and load balancers may close idle streams; keep them alive.
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      try {
        res.write(`: keep-alive ${Date.now()}\n\n`);
      } catch {
        // The close handler below performs cleanup.
      }
    }
  }, 25_000);

  let cleanedUp = false;
  const runCleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    clearInterval(heartbeat);
    cleanup();
  };

  req.on("close", runCleanup);
  res.on("close", runCleanup);
}
