import assert from "node:assert/strict";
import test from "node:test";
import { examinationCopilotPrompts, planCopilotSuggestions } from "./consultationCopilot.ts";
import { readObstetricExamination } from "./obstetricExamination.ts";

test("examination prompts use chart cues and never fill findings", () => {
  const exam = readObstetricExamination(null);
  const prompts = examinationCopilotPrompts([
    { id: 1, testName: "Haemoglobin", status: "Low", value: "9.8 g/dL" },
  ], exam, { pregnancy: true, weeks: 33, days: 3, complaint: "Tiredness for 2 weeks", bloodPressure: "118/76" });

  assert.deepEqual(prompts.map(({ area }) => area), ["general", "fetal", "vitals"]);
  assert.equal(prompts[0].title, "Check pallor and pedal oedema");
  assert.match(prompts[0].context, /Haemoglobin · 9\.8 g\/dL · Low · Tiredness for 2 weeks/);
  assert.equal(prompts[1].title, "Ask about fetal movements today");
  assert.equal(prompts[1].context, "At 33w 3d");
  assert.equal(prompts[2].title, "Record BP again if above 130/85");
  assert.match(prompts[2].context, /Today 118\/76 · no action/);
  assert.equal(exam.pallor, "");
  assert.equal(exam.edema, "");
  assert.equal(exam.fetalMovements, "");
});

test("examination prompts respect completed or explicitly unexamined areas", () => {
  const exam = {
    ...readObstetricExamination(null),
    pallor: "No",
    edema: "No",
    generalStatus: "Normal",
    fetalStatus: "Not examined",
  };
  assert.deepEqual(examinationCopilotPrompts([
    { id: 1, testName: "Haemoglobin", status: "Low" },
  ], exam, { pregnancy: true }), []);
});

test("plan suggestions match reference actions while staying clinician-approved", () => {
  const labs = [
    { id: 1, testName: "Haemoglobin", status: "Low", value: "9.8 g/dL" },
    { id: 2, testName: "Fasting glucose", status: "High", value: "112 mg/dL" },
  ];
  const suggestions = planCopilotSuggestions(
    labs,
    ["CBC (Complete Blood Count)", "OGTT (75g Glucose Tolerance Test)"],
    [],
    "",
  );

  assert.deepEqual(suggestions.map(({ title }) => title), [
    "Repeat Hb in 4 weeks",
    "Order OGTT 75 g",
  ]);
  assert.equal(suggestions[0].kind, "follow-up");
  assert.equal(suggestions[1].kind, "test");
  assert.match(suggestions[1].context, /Fasting glucose 112 mg\/dL high/);
});

test("plan suggestions show accepted actions without duplicating plan changes", () => {
  const suggestions = planCopilotSuggestions(
    [
      { id: 1, testName: "Hemoglobin", status: "Low", value: "9.8 g/dL" },
      { id: 2, testName: "Fasting glucose", status: "High", value: "112 mg/dL" },
    ],
    ["OGTT (75g Glucose Tolerance Test)"],
    ["ogtt (75g glucose tolerance test)"],
    "Repeat Hb in 4 weeks",
  );
  assert.equal(suggestions[0].kind, "follow-up");
  assert.equal(suggestions[0].added, true);
  assert.equal(suggestions[1].kind, "test");
  assert.equal(suggestions[1].added, true);
});
