import "dotenv/config";
import app from "./src/app.js";
import { connectDatabase } from "./src/config/database.js";

const port = Number(process.env.PORT) || 5000;

try {
  await connectDatabase();
  app.listen(port, () => {
    console.log(`GeoVanta API listening on http://localhost:${port}`);
  });
} catch (error) {
  console.error("API startup failed:", error.message);
  process.exit(1);
}