import { queryOrNull } from "../../db/query.js";
import { formatDhakaTime } from "../../utils/dateTime.js";
import { DEFAULT_USER_ID } from "../config.js";
import { store } from "../fallbackStore.js";
import { toConversationDto } from "../mappers.js";
import { broadcastConversationEvent, broadcastUserEvent } from "../sse.js";

export async function getConversationParticipants(conversationId: string) {
  const result = await queryOrNull(
    "SELECT buyer_id, seller_id FROM conversations WHERE id = $1",
    [conversationId]
  );

  if (result && result.rows.length > 0) {
    return {
      buyerId: result.rows[0].buyer_id as string,
      sellerId: result.rows[0].seller_id as string,
    };
  }

  const memoryConversation = store.conversations.find((c) => c.id === conversationId);
  if (memoryConversation) {
    return {
      buyerId: memoryConversation.buyerId,
      sellerId: memoryConversation.sellerId,
    };
  }

  return null;
}

export async function listConversations(userId: string) {
  const convsRes = await queryOrNull(
    `SELECT c.*, 
            l.plant_name as listing_name, l.image as listing_image, l.price as listing_price,
            u_buyer.name as buyer_name, u_buyer.avatar as buyer_avatar,
            u_seller.name as seller_name, u_seller.avatar as seller_avatar
     FROM conversations c
     JOIN listings l ON c.listing_id = l.id
     JOIN users u_buyer ON c.buyer_id = u_buyer.id
     JOIN users u_seller ON c.seller_id = u_seller.id
     WHERE c.buyer_id = $1 OR c.seller_id = $1
     ORDER BY c.updated_at DESC`,
    [userId]
  );

  if (convsRes && convsRes.rows.length > 0) {
    const conversations = [];
    for (const row of convsRes.rows) {
      const msgsRes = await queryOrNull(
        "SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC",
        [row.id]
      );
      const msgs = (msgsRes ? msgsRes.rows : []).filter(
        (message: any) => !String(message.id).startsWith("m_reply_")
      );
      conversations.push(toConversationDto(row, msgs, userId));
    }
    return conversations;
  }

  // Filter fallback per user so new users don't see Emma's DMs
  const filteredConvs = store.conversations
    .filter((c) => c.buyerId === userId || c.sellerId === userId)
    .map((conversation) => ({
      ...conversation,
      messages: conversation.messages.filter((message) => !message.id.startsWith("m_reply_")),
    }));
  return filteredConvs;
}

export async function openConversation(listingId: string, buyerId: string = DEFAULT_USER_ID) {
  // Try DB for full listing+seller, fallback to memory
  let sellerId: string | null = null;
  let listing: any = null;
  const full = await queryOrNull(
    `SELECT l.*, u.name as seller_name, u.avatar as seller_avatar
     FROM listings l JOIN users u ON l.seller_id = u.id
     WHERE l.id = $1`,
    [listingId]
  );
  if (full && full.rows.length > 0) {
    const row = full.rows[0];
    sellerId = row.seller_id;
    listing = {
      plantName: row.plant_name,
      image: row.image,
      price: row.price,
      seller: { id: row.seller_id, name: row.seller_name, avatar: row.seller_avatar },
      sellerId: row.seller_id,
    };
  } else {
    // Fallback simple seller_id lookup then memory listing
    const listingDb = await queryOrNull("SELECT seller_id FROM listings WHERE id = $1", [listingId]);
    if (listingDb && listingDb.rows.length > 0) sellerId = listingDb.rows[0].seller_id;
    const mem = store.listings.find((l) => l.id === listingId) || store.listings[0];
    if (!sellerId) sellerId = mem.sellerId;
    // If DB seller exists but listing not fully joined, fetch seller user
    let sellerName = mem.seller.name;
    let sellerAvatar = mem.seller.avatar;
    if (sellerId) {
      const sellerRes = await queryOrNull("SELECT name, avatar FROM users WHERE id = $1", [sellerId]);
      if (sellerRes && sellerRes.rows.length > 0) {
        sellerName = sellerRes.rows[0].name;
        sellerAvatar = sellerRes.rows[0].avatar;
      } else if (store.users[sellerId]) {
        sellerName = store.users[sellerId].name;
        sellerAvatar = store.users[sellerId].avatar;
      }
    }
    listing = {
      plantName: mem.plantName,
      image: mem.image,
      price: mem.price,
      seller: { id: sellerId!, name: sellerName, avatar: sellerAvatar },
      sellerId: sellerId!,
    };
  }
  // Prevent buyer == seller
  if (buyerId === sellerId) {
    return { status: 400, body: { error: "Cannot message own listing" } };
  }

  const convId = "conv_" + Date.now();
  await queryOrNull(
    "INSERT INTO conversations (id, listing_id, buyer_id, seller_id, updated_at, created_at) VALUES ($1, $2, $3, $4, NOW(), NOW())",
    [convId, listingId, buyerId, sellerId]
  );

  const greetingText = `Hi! I'm interested in your ${listing.plantName}. Is it still available?`;
  const greetingId = "m_" + Date.now();
  const greetingCreatedAt = new Date().toISOString();
  await queryOrNull(
    "INSERT INTO messages (id, conversation_id, sender_id, text, created_at) VALUES ($1, $2, $3, $4, NOW())",
    [greetingId, convId, buyerId, greetingText]
  );

  const newConv = {
    id: convId,
    listingId,
    listing: listing.plantName,
    listingImage: listing.image,
    listingPrice: listing.price,
    sellerId: sellerId!,
    buyerId,
    otherParty: {
      id: sellerId!,
      name: listing.seller.name,
      avatar: listing.seller.avatar,
    },
    lastMessage: greetingText,
    time: formatDhakaTime(greetingCreatedAt),
    unread: 0,
    messages: [
      {
        id: greetingId,
        role: "user" as const,
        senderId: buyerId,
        text: greetingText,
        time: formatDhakaTime(greetingCreatedAt),
        createdAt: greetingCreatedAt,
      },
    ],
  };

  store.conversations.unshift(newConv);
  return { status: 201, body: newConv };
}

export async function sendMessage(id: string, input: any) {
  const { text, senderId = DEFAULT_USER_ID } = input;
  const messageText = String(text || "").trim();

  if (!messageText) {
    return { status: 400, body: { error: "Message text is required" } };
  }

  const participants = await getConversationParticipants(id);
  if (
    participants &&
    senderId !== participants.buyerId &&
    senderId !== participants.sellerId
  ) {
    return { status: 403, body: { error: "You are not a participant in this conversation" } };
  }

  const msgId = "m_" + Date.now();
  const createdAt = new Date().toISOString();
  const messageTime = formatDhakaTime(createdAt);
  const message = {
    id: msgId,
    senderId,
    text: messageText,
    time: messageTime,
    createdAt,
  };

  await queryOrNull(
    "INSERT INTO messages (id, conversation_id, sender_id, text, created_at) VALUES ($1, $2, $3, $4, NOW())",
    [msgId, id, senderId, messageText]
  );
  await queryOrNull(
    "UPDATE conversations SET updated_at = NOW() WHERE id = $1",
    [id]
  );

  const memoryConversation = store.conversations.find((c) => c.id === id);
  if (memoryConversation) {
    memoryConversation.lastMessage = messageText;
    memoryConversation.time = messageTime;
    memoryConversation.messages.push({
      ...message,
      role: "user" as const,
    });
  }

  // Push the persisted message to every open chat and messages list immediately.
  const realtimeEvent = {
    type: "message",
    conversationId: id,
    message,
  };
  broadcastConversationEvent(id, realtimeEvent);
  const buyerIdForBroadcast = participants?.buyerId || memoryConversation?.buyerId;
  const sellerIdForBroadcast = participants?.sellerId || memoryConversation?.sellerId;
  if (buyerIdForBroadcast) broadcastUserEvent(buyerIdForBroadcast, realtimeEvent);
  if (sellerIdForBroadcast) broadcastUserEvent(sellerIdForBroadcast, realtimeEvent);

  // Incoming messages are now delivered only through the realtime stream.
  // No simulated automatic reply is generated.

  return {
    status: 200,
    body: {
      id: msgId,
      conversationId: id,
      senderId,
      text: messageText,
      time: messageTime,
      createdAt,
    },
  };
}
