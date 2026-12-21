import { Router } from "express";
import {
  acceptInvitation,
  declineInvitation,
  listMyInvitations,
} from "../controllers/invitation.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { verifyCsrfToken } from "../middleware/csrf.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { createRateLimiter } from "../utils/rateLimit.js";

const router = Router();

const responseLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyPrefix: "invitation-response",
  keyGenerator: (req) => String(req.user?._id ?? req.ip ?? "anonymous"),
  code: "RATE_LIMITED",
  message: "Too many invitation responses. Please wait a moment and try again.",
});

router.use(requireDatabase, requireAuth);

router.get("/", listMyInvitations);
router.post("/:id/accept", verifyCsrfToken, responseLimiter, acceptInvitation);
router.post("/:id/decline", verifyCsrfToken, responseLimiter, declineInvitation);

export default router;
