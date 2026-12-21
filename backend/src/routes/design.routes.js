import { Router } from "express";
import {
  createDesign,
  deleteDesign,
  getDesign,
  listDesigns,
  updateDesign,
} from "../controllers/design.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { verifyCsrfToken } from "../middleware/csrf.js";
import { requireDatabase } from "../middleware/requireDatabase.js";

const router = Router();

router.use(requireDatabase, requireAuth);

router.get("/", listDesigns);
router.post("/", verifyCsrfToken, createDesign);
router.get("/:id", getDesign);
router.patch("/:id", verifyCsrfToken, updateDesign);
router.delete("/:id", verifyCsrfToken, deleteDesign);

export default router;
