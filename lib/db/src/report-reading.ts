export type OcrResult = { testName: string; value: string; unit: string; referenceRange: string; status: string; flag: string };

// Only suggest rows containing a numeric value and an explicit, recognizable unit.
const KNOWN_PLAIN_UNITS = /^(?:fl|pg|g|mg|iu|u|mmol|ng|mm)$/i;
const ROW_PATTERN = /^\s*([A-Za-z][A-Za-z0-9 ()/.,%+-]{1,100}?)\s+(?:([HL])\s+)?([<>]?\s*\d+(?:\.\d+)?)\s+((?:10\^\d+\s*)?[A-Za-zµμ%/][A-Za-z0-9µμ/%^.*-]{0,24})(?:\s+(\d+(?:\.\d+)?\s*-\s*\d+(?:\.\d+)?|[<>]\s*\d+(?:\.\d+)?))?\s*$/;

export function extractReportRows(text: string): OcrResult[] {
  const rows: OcrResult[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(ROW_PATTERN);
    if (match && !/^(?:age|sex|gender|patient|date|report|sample|specimen|doctor|physician|address|phone|mobile|id)\b/i.test(match[1].trim())
        && (match[4].includes("/") || match[4].includes("%") || KNOWN_PLAIN_UNITS.test(match[4]))) {
      rows.push({ testName: match[1].trim(), value: match[3].replace(/\s+/g, ""), unit: match[4].trim(), referenceRange: match[5]?.replace(/\s+/g, " ").trim() || "", status: "", flag: match[2] || "" });
    }
  }
  return rows;
}

// Sample collection date, falling back to the reported date; dd-mm-yyyy or dd/mm/yyyy only.
export function extractReportDate(text: string): string {
  for (const label of ["collected", "reported"]) {
    const match = text.match(new RegExp(`${label}\\s*[:\\-]?\\s*(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{4})`, "i"));
    if (!match) continue;
    const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  return "";
}
