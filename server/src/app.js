import express from "express";
import cors from "cors";
import healthRouter from "./routes/health.js";

const app = express();

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
}));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({ name: "GeoVanta API", version: "0.1.0", docs: "API documentation will be added in a later phase." });
});

app.use("/api/v1/health", healthRouter);

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === "production" ? "Internal server error" : error.message
  });
});

export default app;