import assert from "node:assert/strict";
import test from "node:test";
import {
  clearPostpartumArea,
  postpartumAreas,
  postpartumExaminationError,
  postpartumExaminationObjective,
  postpartumExaminationSummary,
  readPostpartumExamination,
  relevantPostpartumExamination,
  setPostpartumAreaStatus,
  postpartumVisitExamination,
} from "./postpartumExamination.ts";

test("postpartum examination starts blank and models all six postpartum areas", () => {
  const exam = readPostpartumExamination(null);
  assert.ok(Object.values(exam).every((value) => value === ""));
  assert.deepEqual(postpartumAreas.map(({ label }) => label), [
    "General", "Wound (LSCS)", "Breasts", "Uterus & lochia", "Legs", "Mood (EPDS)",
  ]);
  assert.equal(postpartumExaminationSummary(exam), "");
});

test("explicit area status summarizes only clinician-entered details and clear resets the area", () => {
  const blank = readPostpartumExamination(null);
  const wound = postpartumAreas.find((area) => area.id === "wound")!;
  const normal = setPostpartumAreaStatus(blank, wound, "Normal");
  assert.equal(normal.dressing, "");
  assert.equal(postpartumExaminationSummary(normal), "Postpartum assessment:\nWound (LSCS): Normal");

  const filled = { ...normal, dressing: "Dry & intact", tenderness: "Mild", infection: "None" };
  assert.match(postpartumExaminationSummary(filled), /Wound \(LSCS\): Normal · Dressing: Dry & intact; Tenderness: Mild; Signs of infection: None/);
  assert.deepEqual(clearPostpartumArea(filled, wound), blank);
});

test("not-examined areas clear and exclude findings from the visit summary", () => {
  const wound = postpartumAreas.find((area) => area.id === "wound")!;
  const exam = { ...readPostpartumExamination(null), dressing: "Ooze", woundNotes: "Review required" };
  const notExamined = setPostpartumAreaStatus(exam, wound, "Not examined");
  assert.equal(notExamined.dressing, "");
  assert.equal(notExamined.woundNotes, "");
  assert.equal(relevantPostpartumExamination(notExamined).woundStatus, "Not examined");
  assert.equal(postpartumExaminationSummary(notExamined), "Postpartum assessment:\nWound (LSCS): Not examined");
});

test("EPDS scores are validated and postpartum examination round-trips with existing visit data", () => {
  const blank = readPostpartumExamination(null);
  for (const score of ["-1", "31", "1.5", "abc"]) {
    assert.ok(postpartumExaminationError({ ...blank, epdsScore: score }));
  }
  assert.equal(postpartumExaminationError({ ...blank, epdsCompleted: "Completed", epdsScore: "0" }), null);
  assert.equal(relevantPostpartumExamination({ ...blank, epdsCompleted: "Not completed", epdsScore: "12" }).epdsScore, "");

  const exam = { ...blank, moodStatus: "Normal", epdsCompleted: "Completed", epdsScore: "8", details: "Reviewed with patient." };
  const saved = postpartumVisitExamination({ scans: [{ date: "2026-11-01" }] }, "Comfortable at rest.", exam);
  assert.deepEqual(readPostpartumExamination(saved.postpartum), exam);
  assert.deepEqual(saved.scans, [{ date: "2026-11-01" }]);
  assert.equal(saved.obstetricNotes, "Comfortable at rest.");
  assert.ok(postpartumExaminationObjective("", exam).includes("Mood (EPDS): Normal · EPDS: Completed; EPDS score: 8"));
  assert.ok(saved.findings.includes("Additional examination notes: Reviewed with patient."));
});
