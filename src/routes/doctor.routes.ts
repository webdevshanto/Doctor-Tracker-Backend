// Registers authenticated doctor and doctor-patient routes with payload validation.
import { Router } from "express";
import {
  createDoctor,
  deleteDoctor,
  getDoctor,
  getOwnDoctorProfile,
  listDoctorPatients,
  listOwnDoctorPatients,
  listDoctors,
  provisionDoctorAccount,
  resetDoctorAccountPassword,
  updateDoctor,
} from "../controllers/doctor.controller.js";
import {
  createPatientForDoctor,
  deletePatientForDoctor,
} from "../controllers/patient.controller.js";
import {
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from "../middleware/requireAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import { createDoctorSchema, updateDoctorSchema } from "../validators/doctor.js";
import { createPatientForDoctorSchema } from "../validators/patient.js";

const router = Router();

router.use(requireAuth);
router.get(
  "/me",
  requireRole("doctor"),
  requirePasswordChanged,
  getOwnDoctorProfile,
);
router.get(
  "/me/patients",
  requireRole("doctor"),
  requirePasswordChanged,
  listOwnDoctorPatients,
);
router.use(requireRole("admin"), requirePasswordChanged);
router.route("/").get(listDoctors).post(validateBody(createDoctorSchema), createDoctor);
router.post("/:id/account", provisionDoctorAccount);
router.post("/:id/account/reset", resetDoctorAccountPassword);
router.post(
  "/:doctorId/patients",
  validateBody(createPatientForDoctorSchema),
  createPatientForDoctor,
);
router.get("/:id/patients", listDoctorPatients);
router.delete("/:id/patients/:patientId", deletePatientForDoctor);
router
  .route("/:id")
  .get(getDoctor)
  .patch(validateBody(updateDoctorSchema), updateDoctor)
  .delete(deleteDoctor);

export default router;
