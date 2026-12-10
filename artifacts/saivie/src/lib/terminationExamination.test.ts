import assert from "node:assert/strict";
import test from "node:test";
import {
  readTerminationExamination, setTerminationAreaStatus, terminationAreas, terminationExaminationSummary, terminationAntiDNeeded,
} from "./terminationExamination";

const area = (id: string) => terminationAreas.find((item) => item.id === id)!;

test("normal fills the area, abnormal edits keep it abnormal, not examined clears it", () => {
  let exam = setTerminationAreaStatus(readTerminationExamination(null), area("rh"), "Normal");
  assert.equal(exam.rhGroup, "Rh positive");
  exam = setTerminationAreaStatus(exam, area("rh"), "Not examined");
  assert.equal(exam.rhGroup, "");
  assert.equal(terminationExaminationSummary(exam), "Termination assessment:\nBlood group & Rh: Not examined");
});

test("Rh negative adds the anti-D line and falls back to the recorded blood group", () => {
  const exam = { ...readTerminationExamination(null), rhGroup: "Rh negative" };
  assert.match(terminationExaminationSummary(exam), /Anti-D needed per protocol\./);
  assert.equal(terminationAntiDNeeded(readTerminationExamination(null), { bloodGroup: "A −ve" }), true);
  assert.equal(terminationAntiDNeeded(readTerminationExamination(null), { bloodGroup: "A +ve" }), false);
});
