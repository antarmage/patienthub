import { historyRecord, historyText } from "./receptionPatientHistory";

export const commonHistoryFields = [
  { key: "medical", label: "Medical conditions", reportedKey: "conditions" },
  { key: "surgical", label: "Past surgeries", reportedKey: "surgeries" },
  { key: "drug", label: "Medication history", reportedKey: "medications" },
  { key: "allergies", label: "Allergies", reportedKey: "allergies" },
  { key: "family", label: "Family history", reportedKey: "familyHistory" },
] as const;

export type CommonHistoryKey = typeof commonHistoryFields[number]["key"];
export type ObstetricHistoryKey = "gravida" | "parity" | "bloodGroup" | "eod" | "surgicalHistory";

export function consultationObstetricFields(careMode: string, hasSurgicalHistory = false) {
  const fields: { key: ObstetricHistoryKey; label: string }[] = [
    { key: "bloodGroup", label: "Blood group" },
  ];
  if (careMode === "pregnancy" || careMode === "postpartum") {
    fields.unshift({ key: "gravida", label: "Gravida" }, { key: "parity", label: "Parity" });
  }
  if (careMode === "pregnancy") fields.push({ key: "eod", label: "Recorded expected delivery date" });
  if (hasSurgicalHistory) fields.push({ key: "surgicalHistory", label: "Past surgery (obstetric record)" });
  return fields;
}

export function editableHistoryText(value: unknown): string | null {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return value.join("\n");
  return null;
}

export function patientReportedHistory(history: unknown, key: string): string {
  const onboarding = historyRecord(historyRecord(history).onboarding);
  return historyText(historyRecord(onboarding.health)[key]);
}

export function consultationHistoryPatch(
  original: Record<string, unknown>,
  values: Partial<Record<CommonHistoryKey, string>>,
  obstetricValues: Partial<Record<ObstetricHistoryKey, string>>,
) {
  const history: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) continue;
    history[key] = key === "allergies" || Array.isArray(original[key])
      ? value.split("\n").map((item) => item.trim()).filter(Boolean)
      : value.trim();
  }
  if (Object.keys(obstetricValues).length) {
    const originalObstetric = historyRecord(original.obstetric);
    history.obstetric = Object.fromEntries(
      Object.entries(obstetricValues).map(([key, value]) => [key, Array.isArray(originalObstetric[key])
        ? (value || "").split("\n").map((item) => item.trim()).filter(Boolean)
        : value?.trim() || null]),
    );
  }
  return history;
}
