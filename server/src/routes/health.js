import { Router } from "express";
import { getDatabaseState } from "../config/database.js";

const router = Router();

router.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    service: "geovanta-api",
    status: "ok",
    database: getDatabaseState(),
    timestamp: new Date().toISOString()
  });
});

export default router;