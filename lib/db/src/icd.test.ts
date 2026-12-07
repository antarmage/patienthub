import assert from "node:assert/strict";
import test from "node:test";
import { diagnosisSelectionSchema } from "./icd.ts";

test("diagnosis selection accepts optional clinician-recorded certainty", () => {
  assert.equal(diagnosisSelectionSchema.safeParse([
    { code: "O99.0", primary: true },
  ]).success, true);
  assert.equal(diagnosisSelectionSchema.safeParse([
    { code: "O99.0", primary: true, certainty: "probable" },
  ]).success, true);
  assert.equal(diagnosisSelectionSchema.safeParse([
    { code: "O99.0", primary: true, certainty: "possible" },
  ]).success, false);
});
