import assert from "node:assert/strict";
import test from "node:test";
import {
  dischargeAreas, dischargeExaminationHint, dischargeExaminationSummary, readDischargeExamination, setDischargeAreaStatus,
} from "./dischargeExamination";

test("normal fills presets and abnormal choice switches the area", () => {
  const speculum = dischargeAreas.find((a) => a.id === "speculum")!;
  const exam = setDischargeAreaStatus(readDischargeExamination({}), speculum, "Normal");
  assert.equal(exam.discharge, "Normal, physiological");
  assert.match(dischargeExaminationSummary(exam), /Speculum: Normal · normal, physiological · healthy/);
});

test("hint follows discharge type and unexamined areas are omitted", () => {
  const exam = readDischargeExamination({ discharge: "Thick, curdy white", bimanualStatus: "Not examined", cmt: "Present" });
  assert.match(dischargeExaminationHint(exam), /yeast/);
  assert.doesNotMatch(dischargeExaminationSummary(exam), /Present/);
});
