import assert from "node:assert/strict";
import test from "node:test";
import {
  clearPcosArea,
  pcosAreas,
  pcosExaminationError,
  pcosExaminationObjective,
  pcosExaminationSummary,
  pcosVisitExamination,
  readPcosExamination,
  relevantPcosExamination,
  setPcosAreaStatus,
} from "./pcosExamination.ts";

test("PCOS examination starts blank and models six examination areas", () => {
  const exam = readPcosExamination(null);
  assert.ok(Object.values(exam).every((value) => value === ""));
  assert.deepEqual(pcosAreas.map(({ label }) => label), [
    "General & BMI", "Skin", "Thyroid", "Breasts", "Abdomen", "Pelvic",
  ]);
  assert.equal(pcosExaminationSummary(exam), "");
});

test("normal status records explicit normal findings and abnormal status clears them", () => {
  const skin = pcosAreas.find((area) => area.id === "skin")!;
  const normal = setPcosAreaStatus(readPcosExamination(null), skin, "Normal");
  assert.deepEqual([normal.acne, normal.excessHair, normal.darkPatches], ["None", "None", "Absent"]);
  assert.match(pcosExaminationSummary(normal), /Skin: Normal · Acne: None; Excess hair: None; Dark skin patches: Absent/);

  const abnormal = setPcosAreaStatus(normal, skin, "Abnormal");
  assert.deepEqual([abnormal.acne, abnormal.excessHair, abnormal.darkPatches], ["", "", ""]);
  assert.equal(abnormal.skinStatus, "Abnormal");
  assert.deepEqual(clearPcosArea(abnormal, skin), readPcosExamination(null));
});

test("not-examined areas clear findings, and general context is included only with a documented exam", () => {
  const pelvic = pcosAreas.find((area) => area.id === "pelvic")!;
  const exam = { ...readPcosExamination(null), pelvicFinding: "Tenderness", pelvicNotes: "Patient reports pain." };
  const notExamined = setPcosAreaStatus(exam, pelvic, "Not examined");
  assert.equal(notExamined.pelvicFinding, "");
  assert.equal(notExamined.pelvicNotes, "");
  assert.equal(pcosExaminationSummary(notExamined), "PCOS examination:\nPelvic: Not examined");

  const general = pcosAreas.find((area) => area.id === "general")!;
  const documented = setPcosAreaStatus(readPcosExamination(null), general, "Normal");
  assert.match(pcosExaminationSummary(documented, { bmi: "29.4", bloodPressure: "122/78" }), /BMI: 29\.4; Blood pressure: 122\/78/);
  assert.equal(relevantPcosExamination(notExamined).pelvicStatus, "Not examined");
});

test("waist input is validated and structured examination preserves existing visit data", () => {
  const blank = readPcosExamination(null);
  for (const waistCm of ["-1", "301", "abc"]) assert.ok(pcosExaminationError({ ...blank, waistCm }));
  assert.equal(pcosExaminationError({ ...blank, waistCm: "88.5" }), null);

  const skin = pcosAreas.find((area) => area.id === "skin")!;
  const exam = { ...setPcosAreaStatus(blank, skin, "Normal"), details: "Reviewed today." };
  const saved = pcosVisitExamination({ scans: [{ date: "2026-11-01" }] }, "Comfortable at rest.", exam, { bmi: "29.4" });
  assert.deepEqual(readPcosExamination(saved.pcos), exam);
  assert.deepEqual(saved.scans, [{ date: "2026-11-01" }]);
  assert.equal(saved.pcosNotes, "Comfortable at rest.");
  assert.ok(saved.findings.includes("Skin: Normal · Acne: None; Excess hair: None; Dark skin patches: Absent"));
  assert.ok(saved.findings.includes("Additional examination notes: Reviewed today."));
  assert.ok(pcosExaminationObjective("", exam).includes("PCOS examination:"));
});
