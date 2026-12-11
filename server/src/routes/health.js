import { Router } from "express";
import { getDatabaseState } from "../config/database.js";

const router = Router();

router.get("/", (_req, res) => {
  const database = getDatabaseState();
  const healthy = database === "connected";

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: "geovanta-api",
    status: healthy ? "ok" : "degraded",
    database,
    timestamp: new Date().toISOString()
  });
});

export default router;
