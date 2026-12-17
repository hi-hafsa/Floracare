import { Router } from "express";
import { loginOrSignup } from "../services/users.js";

export const authRouter = Router();

// 2. Auth: Sign In or Sign Up mock/real DB sync
authRouter.post("/auth/login", async (req, res) => {
  const { email, name, mode = "login" } = req.body;
  const { status, body } = await loginOrSignup(email, name, mode);
  res.status(status).json(body);
});
