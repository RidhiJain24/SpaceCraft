import { Router } from "express";
import {
  createModel,
  deleteModel,
  getModel,
  getModelFile,
  listModels,
  updateModel,
} from "../controllers/model.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { verifyCsrfToken } from "../middleware/csrf.js";
import { uploadModelFile } from "../middleware/modelUpload.js";
import { requireDatabase } from "../middleware/requireDatabase.js";
import { createRateLimiter } from "../utils/rateLimit.js";

const router = Router();

const uploadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  keyPrefix: "model-upload",
  keyGenerator: (req) => String(req.user?._id ?? req.ip ?? "anonymous"),
  code: "RATE_LIMITED",
  message: "Too many model uploads. Please wait a moment and try again.",
});

router.use(requireDatabase, requireAuth);

router.get("/", listModels);
router.post("/", verifyCsrfToken, uploadLimiter, uploadModelFile, createModel);
router.get("/:id/file", getModelFile);
router.get("/:id", getModel);
router.patch("/:id", verifyCsrfToken, updateModel);
router.delete("/:id", verifyCsrfToken, deleteModel);

export default router;
