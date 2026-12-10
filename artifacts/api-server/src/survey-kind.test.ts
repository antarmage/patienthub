import assert from "node:assert/strict";
import { it } from "node:test";
import { isSurveyOptional, readLabPrescription, sanitizeLabSurvey, surveyKindFor } from "./survey-kind";

it("makes explicit follow-ups optional only within 15 days of a completed consultation", () => {
  const appointment = { id: 2, patientId: 7, date: "2026-12-16", reason: "Follow-up\nReview reports" };
  const previous = { id: 1, patientId: 7, date: "2026-12-01", status: "completed", type: "Consultation" };
  assert.equal(isSurveyOptional(appointment, [previous]), true);
  assert.equal(isSurveyOptional({ ...appointment, date: "2026-12-17" }, [previous]), false);
  assert.equal(isSurveyOptional({ ...appointment, reason: "New concern" }, [previous]), false);
  assert.equal(isSurveyOptional({ ...appointment, reason: "Report review" }, [previous]), true);
  assert.equal(isSurveyOptional({ ...appointment, surveyType: "lab" }, [previous]), false);
  assert.equal(isSurveyOptional(appointment, [{ ...previous, status: "cancelled" }]), false);
  assert.equal(isSurveyOptional(appointment, [{ ...previous, type: "Lab test" }]), false);
  assert.equal(isSurveyOptional(appointment, [{ ...previous, type: "Procedure" }]), false);
  assert.equal(isSurveyOptional(appointment, [{ ...previous, patientId: 8 }]), false);
  assert.equal(isSurveyOptional(appointment, [{ ...previous, date: "2026-02-30" }]), false);
  assert.equal(isSurveyOptional({ ...appointment, date: "2026-12-01" }, [previous]), true);
  assert.equal(isSurveyOptional({ ...appointment, date: "2026-11-30" }, [previous]), false);
  assert.equal(isSurveyOptional({ ...appointment, date: "2026-12-01", completedAt: "2026-12-01T10:00:00Z" }, [
    { ...previous, completedAt: "2026-12-01T11:00:00Z" },
  ]), false);
});

it("detects lab-only bookings and honours staff overrides", () => {
  assert.equal(surveyKindFor({ type: "Lab Test" }), "lab");
  assert.equal(surveyKindFor({ type: "Blood Test / Lab Work" }), "lab");
  assert.equal(surveyKindFor({ visitType: "Pathology sample collection" }), "lab");
  assert.equal(surveyKindFor({ type: "Consultation", reason: "lab report review" }), "consultation");
  assert.equal(surveyKindFor({ type: "USG" }), "consultation");
  assert.equal(surveyKindFor({ type: "Lab Test", surveyType: "consultation" }), "consultation");
  assert.equal(surveyKindFor({ type: "Follow-up", surveyType: "lab" }), "lab");
  assert.equal(surveyKindFor({ type: "Lab Test", surveyType: "bogus" }), "lab");
});

it("keeps only known lab survey fields and trims them", () => {
  const out = sanitizeLabSurvey({ tests: " TSH, CBC ", lastPeriod: "not a date", medicines: ["Thyroid", 5, " Biotin "], extra: "x" });
  assert.deepEqual(out, { tests: "TSH, CBC", medicines: ["Thyroid", "Biotin"] });
  assert.deepEqual(sanitizeLabSurvey(null), {});
  assert.deepEqual(sanitizeLabSurvey({ lastPeriod: "Don't remember" }), { lastPeriod: "Don't remember" });
  assert.deepEqual(sanitizeLabSurvey({ lastPeriod: "2026-10-12" }), { lastPeriod: "2026-10-12" });
});

it("accepts small images/PDFs and rejects other uploads", () => {
  assert.equal(readLabPrescription(undefined), null);
  assert.deepEqual(readLabPrescription({ fileData: "data:image/png;base64,aGVsbG8=", mimeType: "image/png", fileName: "rx<1>.png" }), { base64: "aGVsbG8=", mimeType: "image/png", fileName: "rx_1_.png" });
  assert.ok("error" in (readLabPrescription({ fileData: "aGVsbG8=", mimeType: "text/html" }) as object));
  assert.ok("error" in (readLabPrescription({ fileData: "A".repeat(12 * 1024 * 1024), mimeType: "image/jpeg" }) as object));
});

it("uses decoded file size at the exact 8 MB limit, including base64 padding", () => {
  const fileData = Buffer.alloc(8 * 1024 * 1024).toString("base64");
  const accepted = readLabPrescription({ fileData, mimeType: "application/pdf" });
  assert.ok(accepted && !("error" in accepted));
  const oversized = readLabPrescription({ fileData: Buffer.alloc(8 * 1024 * 1024 + 1).toString("base64"), mimeType: "application/pdf" });
  assert.ok(oversized && "error" in oversized);
});
