import { exactLabNumber } from "./labReading";
import { extractReportDate, extractReportRows } from "../../../../lib/db/src/report-reading";
import type { ReportPage } from "./paddlePdfText";

export type PilotReport = { source: "document" | "patient-document"; id: number; name: string; date: string };
export type PilotDraft = { date: string; testName: string; value: string; unit: string; confirmed: boolean; referenceRange?: string; flag?: string };
export type ReportDraft = PilotDraft & { id: string; page: number; source: "PDF text" | "OCR text"; sourceLine: string };

export function reportDrafts(pages: ReportPage[]): ReportDraft[] {
  const drafts: ReportDraft[] = [];
  for (const [pageIndex, page] of pages.entries()) {
    for (const [source, text] of [["PDF text", page.nativeText], ["OCR text", page.ocrText || ""]] as const) {
      const date = extractReportDate(text);
      for (const sourceLine of text.split(/\r?\n/)) {
        for (const row of extractReportRows(sourceLine)) {
          drafts.push({
            id: `draft-${drafts.length}`, page: pageIndex + 1, source, sourceLine,
            date, testName: row.testName, value: row.value, unit: row.unit,
            referenceRange: row.referenceRange, flag: row.flag, confirmed: false,
          });
        }
      }
    }
  }
  return drafts;
}

export function reviewedPaddleResult(report: PilotReport, draft: PilotDraft) {
  const { date, confirmed } = draft;
  const testName = draft.testName.trim();
  const rawValue = draft.value.trim();
  const unit = draft.unit.trim();
  const referenceRange = draft.referenceRange?.trim() || "";
  const flag = draft.flag?.trim() || "";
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
  if (referenceRange.length > 100 || flag.length > 50) throw new Error("Check the reference range and recorded flag.");
  return {
    date, testName, value, unit,
    results: {
      rawValue, provider: "paddlejs-pilot", autoRead: true, reviewed: true,
      ...(referenceRange ? { referenceRange } : {}),
      ...(flag ? { flag } : {}),
      ...(report.source === "document" ? { sourceDocumentId: report.id } : { sourcePatientDocumentId: report.id }),
    },
  };
}
