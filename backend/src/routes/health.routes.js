import { Router } from "express";
import { getDatabaseStatus } from "../config/database.js";

const router = Router();

router.get("/", (req, res) => {
  const database = getDatabaseStatus();
  const isReady = database === "connected";

  res.status(isReady ? 200 : 503).json({
    status: isReady ? "ok" : "degraded",
    service: "spacecraft-api",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database,
  });
});

export default router;
