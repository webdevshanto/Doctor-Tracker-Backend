// Registers authenticated patient record routes and validates mutation payloads.
import { Router } from "express";
import {
  createPatient,
  deletePatient,
  getPatient,
  getOwnPatientProfile,
  listPatients,
  updatePatient,
  updateOwnPatientProfile,
} from "../controllers/patient.controller.js";
import {
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from "../middleware/requireAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import { createPatientSchema, updatePatientSchema } from "../validators/patient.js";
import { updateOwnPatientProfileSchema } from "../validators/patientProfile.js";

const router = Router();

router.use(requireAuth);
router
  .route("/me")
  .get(requireRole("patient"), requirePasswordChanged, getOwnPatientProfile)
  .patch(
    requireRole("patient"),
    requirePasswordChanged,
    validateBody(updateOwnPatientProfileSchema),
    updateOwnPatientProfile,
  );
router.use(requireRole("admin"), requirePasswordChanged);
router.route("/").get(listPatients).post(validateBody(createPatientSchema), createPatient);
router
  .route("/:id")
  .get(getPatient)
  .patch(validateBody(updatePatientSchema), updatePatient)
  .delete(deletePatient);

export default router;
