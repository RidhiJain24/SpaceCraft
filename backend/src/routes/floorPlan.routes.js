import { Router } from "express";
import {
  createFloorPlan,
  deleteFloorPlan,
  estimateFloorPlan,
  getFloorPlan,
  inviteToFloorPlan,
  listFloorPlanCollaborators,
  listFloorPlans,
  removeFloorPlanCollaborator,
  revokeFloorPlanInvitation,
  transferFloorPlanOwnership,
  updateFloorPlan,
  updateFloorPlanCollaborator,
} from "../controllers/floorPlan.controller.js";
import {
  createFloorPlanVersion,
  deleteFloorPlanVersion,
  getFloorPlanVersionPreview,
  listFloorPlanVersions,
  restoreFloorPlanVersion,
} from "../controllers/version.controller.js";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { verifyCsrfToken } from "../middleware/csrf.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { createRateLimiter } from "../utils/rateLimit.js";

const router = Router();

const invitationLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: env.invitationRateLimitPerHour,
  keyPrefix: "collaboration-invite",
  keyGenerator: (req) => String(req.user?._id ?? req.ip ?? "anonymous"),
  code: "RATE_LIMITED",
  message: "Too many invitations sent. Please wait before sending more.",
});

const collaborationMutationLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 90,
  keyPrefix: "collaboration-mutation",
  keyGenerator: (req) => String(req.user?._id ?? req.ip ?? "anonymous"),
  code: "RATE_LIMITED",
  message: "Too many collaboration changes. Please slow down and try again.",
});

const versionMutationLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyPrefix: "version-mutation",
  keyGenerator: (req) => String(req.user?._id ?? req.ip ?? "anonymous"),
  code: "RATE_LIMITED",
  message: "Too many version actions. Please slow down and try again.",
});

router.use(requireDatabase, requireAuth);

router.get("/", listFloorPlans);
router.post("/", verifyCsrfToken, createFloorPlan);
router.post("/estimate", verifyCsrfToken, estimateFloorPlan);
router.get("/:id", getFloorPlan);
router.patch("/:id", verifyCsrfToken, updateFloorPlan);
router.delete("/:id", verifyCsrfToken, deleteFloorPlan);

// Version history: Owner/Editor create and restore; every member can list and
// preview. All mutating routes require CSRF and are rate limited per account.
router.get("/:id/versions", listFloorPlanVersions);
router.post(
  "/:id/versions",
  verifyCsrfToken,
  versionMutationLimiter,
  createFloorPlanVersion,
);
router.get("/:id/versions/:versionId", getFloorPlanVersionPreview);
router.post(
  "/:id/versions/:versionId/restore",
  verifyCsrfToken,
  versionMutationLimiter,
  restoreFloorPlanVersion,
);
router.delete(
  "/:id/versions/:versionId",
  verifyCsrfToken,
  versionMutationLimiter,
  deleteFloorPlanVersion,
);

router.get("/:id/collaborators", listFloorPlanCollaborators);
router.post(
  "/:id/collaborators/invite",
  verifyCsrfToken,
  invitationLimiter,
  inviteToFloorPlan,
);
router.delete(
  "/:id/collaborators/invitations/:invitationId",
  verifyCsrfToken,
  collaborationMutationLimiter,
  revokeFloorPlanInvitation,
);
router.post(
  "/:id/collaborators/transfer",
  verifyCsrfToken,
  collaborationMutationLimiter,
  transferFloorPlanOwnership,
);
router.patch(
  "/:id/collaborators/:userId",
  verifyCsrfToken,
  collaborationMutationLimiter,
  updateFloorPlanCollaborator,
);
router.delete(
  "/:id/collaborators/:userId",
  verifyCsrfToken,
  collaborationMutationLimiter,
  removeFloorPlanCollaborator,
);

export default router;
