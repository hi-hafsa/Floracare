import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { createApp } from "./app.js";
import { PORT } from "./config.js";

export async function startServer(rootDir: string) {
  const app = createApp();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(rootDir, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve(rootDir, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on port ${PORT}`);
  });
}
