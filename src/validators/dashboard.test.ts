import assert from "node:assert/strict";
import test from "node:test";
import { dashboardQuerySchema } from "./dashboard.js";

test("accepts bounded dashboard date ranges", () => {
  const result = dashboardQuerySchema.safeParse({
    startDate: "2026-01-01",
    endDate: "2026-12-31",
  });

  assert.equal(result.success, true);
});

test("rejects incomplete, conflicting, and oversized dashboard ranges", () => {
  assert.equal(dashboardQuerySchema.safeParse({ startDate: "2026-01-01" }).success, false);
  assert.equal(
    dashboardQuerySchema.safeParse({
      days: "30",
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    }).success,
    false,
  );
  assert.equal(
    dashboardQuerySchema.safeParse({
      startDate: "2025-01-01",
      endDate: "2026-01-01",
    }).success,
    false,
  );
});
