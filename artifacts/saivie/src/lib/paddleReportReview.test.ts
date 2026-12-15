import assert from "node:assert/strict";
import test from "node:test";
import { reportDrafts, reviewedPaddleResult, type PilotDraft, type PilotReport } from "./paddleReportReview";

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

test("extracts every supported row as an unconfirmed draft with page and source evidence", () => {
  const rows = reportDrafts([
    { nativeText: "Collected: 09-12-2026\nAge 30 years\nHaemoglobin L 11.7 g/dL 12 - 15\nGlucose 92 mg/dL", ocrText: "Haemoglobin 117 g/dL" },
    { nativeText: "", ocrText: "TSH <0.01 mIU/L\nNot a lab row" },
  ]);
  assert.deepEqual(rows.map((row) => [row.testName, row.value, row.date, row.page, row.source, row.confirmed]), [
    ["Haemoglobin", "11.7", "2026-12-09", 1, "PDF text", false],
    ["Glucose", "92", "2026-12-09", 1, "PDF text", false],
    ["Haemoglobin", "117", "", 1, "OCR text", false],
    ["TSH", "<0.01", "", 2, "OCR text", false],
  ]);
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
  assert.equal(rows[0].sourceLine, "Haemoglobin L 11.7 g/dL 12 - 15");
  assert.equal(rows[0].referenceRange, "12 - 15");
  assert.equal(rows[0].flag, "L");
  assert.throws(() => reviewedPaddleResult(report, rows[0]), /Confirm/);
  assert.throws(() => reviewedPaddleResult(report, { ...rows[3], confirmed: true, date: draft.date }), /exact numeric/);
});

test("saves reviewed ranges and flags without inferring them from a number", () => {
  const saved = reviewedPaddleResult(report, { ...draft, referenceRange: "12 - 15", flag: "L" });
  assert.equal(saved.results.referenceRange, "12 - 15");
  assert.equal(saved.results.flag, "L");
  assert.equal(reviewedPaddleResult(report, draft).results.flag, undefined);
  assert.deepEqual(reportDrafts([{ nativeText: "Patient ID 123 mg/dL\nHaemoglobin\n11.7\ng/dL", ocrText: null }]), []);
});
