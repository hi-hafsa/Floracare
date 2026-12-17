import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import { startServer } from "./src/server/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

startServer(__dirname);
