// Exposes dashboard analytics only to authenticated users.
import { Router } from "express";
import { getDashboard } from "../controllers/dashboard.controller.js";
import {
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from "../middleware/requireAuth.js";

const router = Router();

router.get(
  "/",
  requireAuth,
  requireRole("admin"),
  requirePasswordChanged,
  getDashboard,
);

export default router;
