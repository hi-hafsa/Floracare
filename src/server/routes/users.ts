import { Router } from "express";
import { DEFAULT_USER_ID } from "../config.js";
import { getUser } from "../services/users.js";

export const usersRouter = Router();

// 1. GET Current User Profile
usersRouter.get("/user", async (req, res) => {
  const userId = (req.query.userId as string) || DEFAULT_USER_ID;
  res.json(await getUser(userId));
});
