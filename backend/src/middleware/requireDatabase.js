import { getDatabaseStatus } from "../config/database.js";

export function requireDatabase(req, res, next) {
  if (getDatabaseStatus() !== "connected") {
    return res.status(503).json({
      status: "error",
      code: "DATABASE_UNAVAILABLE",
      message: "The studio service is temporarily unavailable. Please try again in a moment.",
    });
  }

  return next();
}
