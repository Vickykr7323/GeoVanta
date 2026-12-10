import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import healthRouter from "./routes/health.js";
import authRouter from "./routes/auth.js";
import projectsRouter from "./routes/projects.js";

const app = express();

const configuredClientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const clientOrigin = /^https?:\\/\\//i.test(configuredClientOrigin)
  ? configuredClientOrigin
  : `https://${configuredClientOrigin}`;

app.use(cors({
  origin: clientOrigin,
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/", (_req, res) => {
  res.json({ name: "GeoVanta API", version: "0.1.0", docs: "See docs/api/CORE_API.md for the current API guide." });
});

app.use("/api/v1/health", healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/projects", projectsRouter);

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  const status = error.name === "ValidationError" || error.name === "CastError" ? 400 : (error.status || 500);
  res.status(status).json({
    success: false,
    message: process.env.NODE_ENV === "production" ? "Request could not be completed" : error.message
  });
});

export default app;