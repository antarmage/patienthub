import assert from "node:assert/strict";
import test from "node:test";
import {
  endometriosisAreas, endometriosisExaminationHint, endometriosisExaminationSummary, readEndometriosisExamination, setEndometriosisAreaStatus,
} from "./endometriosisExamination";

test("normal fills pelvic presets", () => {
  const bimanual = endometriosisAreas.find((a) => a.id === "bimanual")!;
  const exam = setEndometriosisAreaStatus(readEndometriosisExamination({}), bimanual, "Normal");
  assert.equal(exam.uterusMobility, "Mobile");
  assert.match(endometriosisExaminationSummary(exam), /Bimanual & pelvic tenderness: Normal/);
});

test("fixed uterus suggests deep disease and unexamined areas are omitted", () => {
  const exam = readEndometriosisExamination({ uterusMobility: "Fixed", scanStatus: "Not examined", cyst: "Cyst seen" });
  assert.match(endometriosisExaminationHint(exam), /deep disease/);
  assert.doesNotMatch(endometriosisExaminationSummary(exam), /Cyst/i);
});
