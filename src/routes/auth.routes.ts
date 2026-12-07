// Maps authentication endpoints and protects access to the current-user endpoint.
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  getCurrentUser,
  changeOwnPassword,
  login,
  logout,
  registerPatient,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import {
  changePasswordSchema,
  loginSchema,
  registerPatientSchema,
} from "../validators/auth.js";

const router = Router();
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_request, response) => {
    response.status(429).json({ error: "Too many login attempts; try again later." });
  },
});
const patientRegistrationRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_request, response) => {
    response.status(429).json({ error: "Too many sign-up attempts; try again later." });
  },
});

router.post("/login", loginRateLimit, validateBody(loginSchema), login);
router.patch(
  "/password",
  requireAuth,
  validateBody(changePasswordSchema),
  changeOwnPassword,
);
router.post(
  "/register",
  patientRegistrationRateLimit,
  validateBody(registerPatientSchema),
  registerPatient,
);
router.post("/logout", logout);
router.get("/me", requireAuth, getCurrentUser);

export default router;
