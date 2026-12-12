import assert from "node:assert/strict";
import test from "node:test";
import { reviewedPaddleResult, type PilotDraft, type PilotReport } from "./paddleReportReview";

const report: PilotReport = { source: "document", id: 8, name: "Synthetic", date: "" };
const draft: PilotDraft = { date: "2026-01-02", testName: "Haemoglobin", value: "11.7", unit: "g/dL", confirmed: true };

test("requires explicit review and preserves the exact value and source", () => {
  assert.throws(() => reviewedPaddleResult(report, { ...draft, confirmed: false }), /Confirm/);
  assert.deepEqual(reviewedPaddleResult(report, draft), {
    date: "2026-01-02", testName: "Haemoglobin", value: 11.7, unit: "g/dL",
    results: { rawValue: "11.7", provider: "paddlejs-pilot", autoRead: true, reviewed: true, sourceDocumentId: 8 },
  });
  assert.equal(reviewedPaddleResult({ ...report, source: "patient-document" }, draft).results.sourcePatientDocumentId, 8);
});

test("rejects ambiguous values, invalid dates and missing source data", () => {
  assert.throws(() => reviewedPaddleResult(report, { ...draft, value: "<11.7" }), /exact numeric/);
  assert.throws(() => reviewedPaddleResult(report, { ...draft, date: "2026-02-31" }), /valid report date/);
  assert.throws(() => reviewedPaddleResult({ ...report, id: 0 }, draft), /valid report/);
});
