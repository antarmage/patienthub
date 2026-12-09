import assert from "node:assert/strict";
import test from "node:test";
import {
  clearPerimenopauseArea,
  perimenopauseAreas,
  perimenopauseExaminationObjective,
  perimenopauseExaminationSummary,
  perimenopauseVisitExamination,
  readPerimenopauseExamination,
  relevantPerimenopauseExamination,
  setPerimenopauseAreaStatus,
} from "./perimenopauseExamination.ts";

test("perimenopause examination starts blank and models six areas", () => {
  const exam = readPerimenopauseExamination(null);
  assert.ok(Object.values(exam).every((value) => value === ""));
  assert.deepEqual(perimenopauseAreas.map(({ label }) => label), [
    "General & BP", "Thyroid", "Breasts", "Abdomen", "Pelvic", "Speculum & Pap",
  ]);
  assert.equal(perimenopauseExaminationSummary(exam), "");
});

test("normal findings are explicit and switching to abnormal clears normal selections", () => {
  const pelvic = perimenopauseAreas.find((area) => area.id === "pelvic")!;
  const normal = setPerimenopauseAreaStatus(readPerimenopauseExamination(null), pelvic, "Normal");
  assert.deepEqual([normal.uterusSize, normal.adnexa, normal.pelvicTenderness], ["Normal size", "Clear", "None"]);
  assert.match(perimenopauseExaminationSummary(normal), /Pelvic: Normal · Uterus: Normal size; Adnexa: Clear; Tenderness: None/);

  const abnormal = setPerimenopauseAreaStatus(normal, pelvic, "Abnormal");
  assert.deepEqual([abnormal.uterusSize, abnormal.adnexa, abnormal.pelvicTenderness], ["", "", ""]);
  assert.deepEqual(clearPerimenopauseArea(abnormal, pelvic), readPerimenopauseExamination(null));
});

test("not-examined areas clear findings without implying a Pap test", () => {
  const speculum = perimenopauseAreas.find((area) => area.id === "speculumPap")!;
  const exam = { ...readPerimenopauseExamination(null), speculumFinding: "No abnormality seen", papAction: "Sample collected today" };
  const notExamined = setPerimenopauseAreaStatus(exam, speculum, "Not examined");
  assert.equal(notExamined.speculumFinding, "");
  assert.equal(notExamined.papAction, "");
  assert.equal(perimenopauseExaminationSummary(notExamined, { lastPap: "2023" }),
    "Perimenopause examination:\nSpeculum & Pap: Not examined · Last Pap on record: 2023");
  assert.equal(relevantPerimenopauseExamination(notExamined).speculumPapStatus, "Not examined");
});

test("visit persistence includes recorded context and preserves unrelated examination data", () => {
  const blank = readPerimenopauseExamination(null);
  const general = perimenopauseAreas.find((area) => area.id === "general")!;
  const speculum = perimenopauseAreas.find((area) => area.id === "speculumPap")!;
  const exam = setPerimenopauseAreaStatus(
    setPerimenopauseAreaStatus(blank, general, "Normal"),
    speculum,
    "Normal",
  );
  const context = { bmi: "26.1", bloodPressure: "134/86", lastPap: "2023" };
  const saved = perimenopauseVisitExamination({ scans: [{ date: "2026-11-01" }] }, "Reviewed today.", exam, context);
  assert.deepEqual(readPerimenopauseExamination(saved.perimenopause), exam);
  assert.deepEqual(saved.scans, [{ date: "2026-11-01" }]);
  assert.equal(saved.perimenopauseNotes, "Reviewed today.");
  assert.ok(saved.findings.includes("General & BP: Normal · BP: 134/86; BMI: 26.1"));
  assert.ok(saved.findings.includes("Speculum & Pap: Normal · Speculum findings: No abnormality seen; Last Pap on record: 2023"));
  assert.ok(perimenopauseExaminationObjective("", exam, context).includes("Perimenopause examination:"));
});
