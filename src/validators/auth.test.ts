import assert from "node:assert/strict";
import test from "node:test";
import { changePasswordSchema, registerPatientSchema } from "./auth.js";
import { updateOwnPatientProfileSchema } from "./patientProfile.js";

test("patient signup does not require or accept a doctor ID", () => {
  const signup = {
    name: "Patient Example",
    email: "PATIENT@example.com",
    password: "a-strong-password",
    phone: "+15551234567",
  };

  const result = registerPatientSchema.safeParse(signup);
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.email, "patient@example.com");
    assert.equal("doctorId" in result.data, false);
  }

  assert.equal(
    registerPatientSchema.safeParse({ ...signup, doctorId: "507f1f77bcf86cd799439011" })
      .success,
    false,
  );
});

test("patient self-service cannot change doctor assignment or medical condition", () => {
  assert.equal(updateOwnPatientProfileSchema.safeParse({ phone: "+15551234567" }).success, true);
  assert.equal(
    updateOwnPatientProfileSchema.safeParse({ doctorId: "507f1f77bcf86cd799439011" })
      .success,
    false,
  );
  assert.equal(
    updateOwnPatientProfileSchema.safeParse({ condition: "Hypertension" }).success,
    false,
  );
});

test("temporary password changes require a different sufficiently long password", () => {
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: "temporary-password",
      newPassword: "new-strong-password",
    }).success,
    true,
  );
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: "same-password",
      newPassword: "same-password",
    }).success,
    false,
  );
});
