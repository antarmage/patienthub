import assert from "node:assert/strict";
import test from "node:test";
import { reasonCopilotQuestions, reasonCopilotSuggestions, toggleReasonCopilotQuestion } from "./reasonCopilot.ts";

test("suggests follow-up questions only for matching flagged results", () => {
  const suggestions = reasonCopilotSuggestions([
    { id: 1, testName: "Haemoglobin", status: "Low", value: "9.8 g/dL" },
    { id: 2, testName: "Fasting glucose", status: "High", value: "112 mg/dL" },
    { id: 3, testName: "TSH", status: "Normal", value: "2.1 mIU/L" },
  ], [], [], []);

  assert.deepEqual(suggestions.map(({ question }) => question), [
    "Ask: breathless or palpitations?",
    "Ask: thirst, passing urine more?",
  ]);
  assert.match(suggestions[0].context, /Haemoglobin 9\.8 g\/dL is flagged low/);
  assert.match(suggestions[1].context, /Fasting glucose 112 mg\/dL is flagged high/);
});

test("suggests medication review only when prior use is not in the active list", () => {
  const stoppedRecord = reasonCopilotSuggestions([], [
    { id: 7, name: "Folic acid", status: "discontinued" },
  ], [], []);
  assert.equal(stoppedRecord.length, 1);
  assert.match(stoppedRecord[0].context, /discontinued/);

  const priorPrescription = reasonCopilotSuggestions([], [], ["Folic acid 400 mcg"], []);
  assert.equal(priorPrescription.length, 1);
  assert.equal(priorPrescription[0].question, "Ask: is she still taking folic acid?");
  assert.match(priorPrescription[0].context, /previous visit prescription/);

  assert.deepEqual(reasonCopilotSuggestions([], [], ["Folic acid"], ["Folic acid"]), []);
});

test("does not invent suggestions without matching clinical context", () => {
  assert.deepEqual(reasonCopilotSuggestions([
    { id: 1, testName: "Hemoglobin", status: "Normal", value: "12 g/dL" },
    { id: 2, testName: "Glucose", status: "Normal", value: "90 mg/dL" },
  ], [], [], []), []);
});

test("adds and removes a selected question without changing the rest of the draft", () => {
  const existingNote = "Chief complaint: Headache";
  const withQuestion = toggleReasonCopilotQuestion(existingNote, "Ask about dizziness?");
  assert.equal(withQuestion, `${existingNote}\nQuestions to clarify: Ask about dizziness?`);
  assert.deepEqual(reasonCopilotQuestions(withQuestion), ["Ask about dizziness?"]);
  assert.equal(toggleReasonCopilotQuestion(withQuestion, "Ask about dizziness?"), existingNote);
});
