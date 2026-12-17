import { formatDhakaDate, formatDhakaTime } from "../utils/dateTime.js";

export function toPlantDto(row: any, now: number = Date.now()) {
  const lastWateredDate = new Date(row.last_watered).getTime();
  const daysSince = Math.floor((now - lastWateredDate) / (1000 * 60 * 60 * 24));
  const freq = row.watering_frequency || 7;

  let computedStatus = "healthy";
  if (daysSince >= freq + 2) computedStatus = "overdue";
  else if (daysSince >= freq - 1) computedStatus = "due-soon";

  return {
    id: row.id,
    userId: row.user_id,
    nickname: row.nickname,
    species: row.species,
    scientificName: row.scientific_name || row.species,
    status: computedStatus,
    image: row.image,
    wateringFrequency: row.watering_frequency,
    lastWatered: row.last_watered,
    notes: row.notes || "",
    sunlight: row.sunlight,
    soil: row.soil,
    temperature: row.temperature,
    humidity: row.humidity,
    fertilizer: row.fertilizer,
    createdAt: row.created_at,
  };
}

export function toListingDto(row: any) {
  return {
    id: row.id,
    sellerId: row.seller_id,
    plantName: row.plant_name,
    species: row.species,
    price: row.price,
    area: row.area,
    image: row.image,
    description: row.description,
    available: row.available,
    date: formatDhakaDate(row.created_at),
    createdAt: row.created_at,
    seller: {
      id: row.seller_id,
      name: row.seller_name,
      avatar: row.seller_avatar,
      rating: 4.9,
    },
  };
}

export function toConversationDto(row: any, msgs: any[], userId: string) {
  const isUserBuyer = row.buyer_id === userId;
  const otherName = isUserBuyer ? row.seller_name : row.buyer_name;
  const otherAvatar = isUserBuyer ? row.seller_avatar : row.buyer_avatar;
  const otherId = isUserBuyer ? row.seller_id : row.buyer_id;
  const lastMsg = msgs[msgs.length - 1];

  return {
    id: row.id,
    listingId: row.listing_id,
    listing: row.listing_name,
    listingImage: row.listing_image,
    listingPrice: row.listing_price,
    sellerId: row.seller_id,
    buyerId: row.buyer_id,
    otherParty: {
      id: otherId,
      name: otherName,
      avatar: otherAvatar,
    },
    lastMessage: lastMsg ? lastMsg.text : "Conversation opened",
    time: lastMsg ? formatDhakaTime(lastMsg.created_at) : "Recently",
    unread: 0,
    messages: msgs.map((m: any) => ({
      id: m.id,
      role: m.sender_id === userId ? "user" : "other",
      senderId: m.sender_id,
      text: m.text,
      time: formatDhakaTime(m.created_at),
      createdAt: m.created_at,
    })),
  };
}
