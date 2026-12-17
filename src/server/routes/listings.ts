import { Router } from "express";
import { createListing, getListingDetail, listListings } from "../services/listings.js";

export const listingsRouter = Router();

// 13. GET Listings
listingsRouter.get("/listings", async (req, res) => {
  const { search } = req.query;
  res.json(await listListings(search));
});

// 14. POST Create Listing
listingsRouter.post("/listings", async (req, res) => {
  res.status(201).json(await createListing(req.body));
});

// 15. GET Single Listing
listingsRouter.get("/listings/:id", async (req, res) => {
  res.json(await getListingDetail(req.params.id));
});
