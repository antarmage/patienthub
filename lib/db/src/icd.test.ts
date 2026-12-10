import assert from "node:assert/strict";
import test from "node:test";
import { diagnosisSelectionSchema, nextDiagnosisCertainty } from "./icd.ts";

test("diagnosis certainty cycles from suspected through confirmed", () => {
  assert.equal(nextDiagnosisCertainty(), "suspected");
  assert.equal(nextDiagnosisCertainty("suspected"), "probable");
  assert.equal(nextDiagnosisCertainty("probable"), "confirmed");
  assert.equal(nextDiagnosisCertainty("confirmed"), "suspected");
});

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
