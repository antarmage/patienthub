import assert from "node:assert/strict";
import test from "node:test";
import { formatConsultationDuration } from "./consultationDuration";

test("formats the elapsed time between consultation start and end", () => {
  assert.equal(
    formatConsultationDuration("2026-12-09T10:00:00.000Z", "2026-12-09T10:08:00.000Z"),
    "8 min",
  );
  assert.equal(
    formatConsultationDuration("2026-12-09T10:00:00.000Z", "2026-12-09T11:08:00.000Z"),
    "1h 8m",
  );
});

test("handles short, missing, invalid, and reversed consultation times", () => {
  assert.equal(
    formatConsultationDuration("2026-12-09T10:00:00.000Z", "2026-12-09T10:00:30.000Z"),
    "< 1 min",
  );
  assert.equal(formatConsultationDuration(null, "2026-12-09T10:08:00.000Z"), null);
  assert.equal(formatConsultationDuration("not-a-date", "2026-12-09T10:08:00.000Z"), null);
  assert.equal(
    formatConsultationDuration("2026-12-09T10:08:00.000Z", "2026-12-09T10:00:00.000Z"),
    null,
  );
});
