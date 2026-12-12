import { exactLabNumber } from "./labReading";

export type PilotReport = { source: "document" | "patient-document"; id: number; name: string; date: string };
export type PilotDraft = { date: string; testName: string; value: string; unit: string; confirmed: boolean };

export function reviewedPaddleResult(report: PilotReport, draft: PilotDraft) {
  const { date, confirmed } = draft;
  const testName = draft.testName.trim();
  const rawValue = draft.value.trim();
  const unit = draft.unit.trim();
  const value = exactLabNumber(rawValue);
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (!confirmed) throw new Error("Confirm the result against the original report.");
  if (!Number.isSafeInteger(report.id) || report.id <= 0 || !["document", "patient-document"].includes(report.source)) {
    throw new Error("Select a valid report.");
  }
  if (!Number.isFinite(parsedDate) || new Date(parsedDate).toISOString().slice(0, 10) !== date || date.startsWith("0000-")) {
    throw new Error("Enter a valid report date.");
  }
  if (!testName || testName.length > 100 || value === null || rawValue.length > 50 || !unit || unit.length > 25) {
    throw new Error("Enter a test name, exact numeric value and unit.");
  }
  return {
    date, testName, value, unit,
    results: {
      rawValue, provider: "paddlejs-pilot", autoRead: true, reviewed: true,
      ...(report.source === "document" ? { sourceDocumentId: report.id } : { sourcePatientDocumentId: report.id }),
    },
  };
}
