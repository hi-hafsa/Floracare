import { queryOrNull } from "../../db/query.js";
import { DEFAULT_USER_ID } from "../config.js";
import { store } from "../fallbackStore.js";
import { toListingDto } from "../mappers.js";

export async function listListings(search?: any) {
  let query = `
    SELECT l.*, u.name as seller_name, u.avatar as seller_avatar 
    FROM listings l
    JOIN users u ON l.seller_id = u.id
    WHERE l.available = true
  `;
  const params: any[] = [];
  if (search) {
    params.push(`%${search}%`);
    query += ` AND (l.plant_name ILIKE $${params.length} OR l.species ILIKE $${params.length} OR l.area ILIKE $${params.length})`;
  }
  query += " ORDER BY l.created_at DESC";

  const result = await queryOrNull(query, params);
  if (result && result.rows.length > 0) {
    return result.rows.map((row) => toListingDto(row));
  }

  // Filter in-memory fallback
  let list = store.listings;
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter((l) => l.plantName.toLowerCase().includes(q) || l.species.toLowerCase().includes(q));
  }
  return list;
}

export async function createListing(input: any) {
  const {
    plantName,
    species,
    price,
    area,
    image,
    description,
    sellerId = DEFAULT_USER_ID,
  } = input;

  const id = "listing_" + Date.now();
  const result = await queryOrNull(
    `INSERT INTO listings (id, seller_id, plant_name, species, price, area, image, description, available, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, NOW())
     RETURNING *`,
    [
      id,
      sellerId,
      plantName || species,
      species,
      Number(price) || 25,
      area || "New York, NY",
      image || "https://images.unsplash.com/photo-1545241047-6083a3684587?w=600&h=600&fit=crop&auto=format",
      description || "Healthy plant ready for a new home.",
    ]
  );

  const sellerUser = store.users[sellerId] || store.user;
  const newListing = {
    id,
    sellerId,
    plantName: plantName || species,
    species,
    price: Number(price) || 25,
    area: area || "New York, NY",
    image: image || "https://images.unsplash.com/photo-1545241047-6083a3684587?w=600&h=600&fit=crop&auto=format",
    description: description || "Healthy plant ready for a new home.",
    available: true,
    createdAt: new Date().toISOString(),
    seller: {
      id: sellerId,
      name: sellerUser.name,
      avatar: sellerUser.avatar,
      rating: 5.0,
    },
  };
  store.listings.unshift(newListing);
  return result ? result.rows[0] : newListing;
}

export async function getListingDetail(id: string) {
  const result = await queryOrNull(
    `SELECT l.*, u.name as seller_name, u.avatar as seller_avatar 
     FROM listings l
     JOIN users u ON l.seller_id = u.id
     WHERE l.id = $1`,
    [id]
  );

  if (result && result.rows.length > 0) {
    return toListingDto(result.rows[0]);
  }

  return store.listings.find((l) => l.id === id) || store.listings[0];
}
