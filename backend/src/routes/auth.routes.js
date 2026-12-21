import { Router } from "express";
import {
  getMe,
  login,
  logout,
  register,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { verifyCsrfToken, issueCsrfToken } from "../middleware/csrf.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { createRateLimiter } from "../utils/rateLimit.js";

const router = Router();

function clientAddress(req) {
  return String(req.ip ?? req.socket?.remoteAddress ?? "unknown");
}

function normalizedEmail(req) {
  return typeof req.body?.email === "string"
    ? req.body.email.trim().toLowerCase().slice(0, 254)
    : "";
}

// Throttle credential stuffing and bcrypt CPU abuse on the unauthenticated
// auth endpoints. These are per-process in-memory buckets; see README for
// deployment guidance when running more than one API instance.
const loginAccountLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: "auth-login-account",
  keyGenerator: (req) => `${clientAddress(req)}:${normalizedEmail(req)}`,
  code: "RATE_LIMITED",
  message: "Too many sign-in attempts. Please wait a few minutes before trying again.",
});

const loginNetworkLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 100,
  keyPrefix: "auth-login-network",
  keyGenerator: clientAddress,
  code: "RATE_LIMITED",
  message: "Too many sign-in attempts from this network. Please wait a few minutes and try again.",
});

const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 100,
  keyPrefix: "auth-register-network",
  keyGenerator: clientAddress,
  code: "RATE_LIMITED",
  message: "Too many accounts were created from this network. Please wait before trying again.",
});

router.get("/csrf", issueCsrfToken);
router.post(
  "/register",
  verifyCsrfToken,
  requireDatabase,
  registerLimiter,
  register,
);
router.post(
  "/login",
  verifyCsrfToken,
  requireDatabase,
  loginAccountLimiter,
  loginNetworkLimiter,
  login,
);
router.get("/me", requireDatabase, requireAuth, getMe);
router.post("/logout", verifyCsrfToken, logout);

export default router;
