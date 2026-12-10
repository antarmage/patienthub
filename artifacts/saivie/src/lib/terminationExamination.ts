export type TerminationAreaStatus = "" | "Normal" | "Abnormal" | "Not examined";

export const terminationAreas = [
  {
    id: "scan", label: "Dating scan",
    fields: ["scanLocation", "heartbeat", "gestationBand", "scanNotes"],
    normal: { scanLocation: "Inside the uterus", heartbeat: "Seen" },
  },
  {
    id: "general", label: "General & BP",
    fields: ["bpFinding", "pallor", "generalNotes"],
    normal: { bpFinding: "BP normal", pallor: "No pallor" },
  },
  {
    id: "abdomen", label: "Abdomen & pelvis",
    fields: ["abdominalFinding", "uterusSize", "pelvicNotes"],
    normal: { abdominalFinding: "Soft, non-tender", uterusSize: "Size matches dates" },
  },
  {
    id: "rh", label: "Blood group & Rh",
    fields: ["rhGroup", "rhNotes"],
    normal: { rhGroup: "Rh positive" },
  },
  {
    id: "hb", label: "Hb & infection",
    fields: ["hbLevel", "infection", "hbNotes"],
    normal: { hbLevel: "Hb 11 or more", infection: "No infection signs" },
  },
  {
    id: "history", label: "Medical history",
    fields: ["historyNotes"],
    normal: {},
  },
] as const;

export type TerminationAreaId = (typeof terminationAreas)[number]["id"];
export type TerminationArea = (typeof terminationAreas)[number];

const detailKeys = terminationAreas.flatMap((area) => area.fields);
const statusKeys = terminationAreas.map(({ id }) => `${id}Status` as const);
export const terminationExaminationKeys = [...statusKeys, ...detailKeys, "details"] as const;
export type TerminationExamination = Record<(typeof terminationExaminationKeys)[number], string>;
export type TerminationExaminationContext = { bloodPressure?: string; bloodGroup?: string };

export const terminationChoices: Record<string, { label: string; options: string[] }> = {
  scanLocation: { label: "Where is the pregnancy?", options: ["Inside the uterus", "Not seen", "Outside the uterus"] },
  heartbeat: { label: "Heartbeat", options: ["Seen", "Not seen"] },
  gestationBand: { label: "Gestation on scan", options: ["Under 9 weeks", "9 to 12 weeks", "Over 12 weeks"] },
  bpFinding: { label: "Blood pressure", options: ["BP normal", "BP raised", "BP low"] },
  pallor: { label: "Pallor", options: ["No pallor", "Pallor"] },
  abdominalFinding: { label: "Abdomen", options: ["Soft, non-tender", "Tender", "Other finding"] },
  uterusSize: { label: "Uterine size", options: ["Size matches dates", "Larger than dates", "Smaller than dates"] },
  rhGroup: { label: "Rh group", options: ["Rh positive", "Rh negative"] },
  hbLevel: { label: "Haemoglobin", options: ["Hb 11 or more", "Hb below 11"] },
  infection: { label: "Infection", options: ["No infection signs", "Infection signs"] },
};

const fieldLabels: Record<string, string> = {
  scanNotes: "Scan notes", generalNotes: "General findings", pelvicNotes: "Pelvic findings",
  rhNotes: "Rh notes", hbNotes: "Hb / infection notes", historyNotes: "Medical history", details: "Additional examination notes",
};

export function readTerminationExamination(value: unknown): TerminationExamination {
  const source = value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return Object.fromEntries(terminationExaminationKeys.map((key) => [
    key, typeof source[key] === "string" ? source[key] : "",
  ])) as TerminationExamination;
}

export const terminationAreaStatusKey = (area: TerminationAreaId) => `${area}Status` as const;

export function terminationAreaState(exam: TerminationExamination, area: TerminationArea): string {
  const status = exam[terminationAreaStatusKey(area.id)];
  if (status === "Normal" || status === "Abnormal" || status === "Not examined") return status;
  return area.fields.some((key) => exam[key].trim()) ? "Recorded" : "Not recorded";
}

export function setTerminationAreaStatus(
  exam: TerminationExamination, area: TerminationArea, status: Exclude<TerminationAreaStatus, "">,
): TerminationExamination {
  const statusKey = terminationAreaStatusKey(area.id);
  const next = { ...exam, [statusKey]: status };
  if (status === "Not examined" || status === "Normal" || exam[statusKey] === "Normal") {
    for (const key of area.fields) next[key] = "";
  }
  if (status === "Normal") Object.assign(next, area.normal);
  return next;
}

export function clearTerminationArea(exam: TerminationExamination, area: TerminationArea): TerminationExamination {
  const next = { ...exam, [terminationAreaStatusKey(area.id)]: "" };
  for (const key of area.fields) next[key] = "";
  return next;
}

export function relevantTerminationExamination(exam: TerminationExamination): TerminationExamination {
  const result = { ...exam };
  for (const area of terminationAreas) {
    if (result[terminationAreaStatusKey(area.id)] === "Not examined") {
      for (const key of area.fields) result[key] = "";
    }
  }
  return result;
}

export function terminationAreaDetail(exam: TerminationExamination, area: TerminationArea): string {
  const relevant = relevantTerminationExamination(exam);
  return area.fields.flatMap((key) => {
    const text = relevant[key].trim();
    if (!text) return [];
    return [fieldLabels[key] ? `${fieldLabels[key]}: ${text}` : text.toLowerCase().replace(/^rh /, "Rh ")];
  }).join(" · ");
}

export const terminationAntiDNeeded = (exam: TerminationExamination, context: TerminationExaminationContext = {}) =>
  exam.rhGroup === "Rh negative" || (!exam.rhGroup && /(?:\bneg|[−-]\s*ve|-$)/i.test(context.bloodGroup ?? ""));

export function terminationExaminationSummary(value: TerminationExamination): string {
  const exam = relevantTerminationExamination(value);
  const lines = terminationAreas.flatMap((area) => {
    const state = terminationAreaState(exam, area);
    if (state === "Not recorded") return [];
    const detail = terminationAreaDetail(exam, area);
    return [`${area.label}: ${state}${detail ? ` · ${detail}` : ""}`];
  });
  if (exam.details.trim()) lines.push(`${fieldLabels.details}: ${exam.details.trim()}`);
  if (exam.rhGroup === "Rh negative") lines.push("Anti-D needed per protocol.");
  return lines.length ? `Termination assessment:\n${lines.join("\n")}` : "";
}

export function terminationExaminationObjective(notes: string, exam: TerminationExamination): string {
  return [notes.trim(), terminationExaminationSummary(exam)].filter(Boolean).join("\n\n");
}

export function terminationVisitExamination(
  examination: unknown, notes: string, termination: TerminationExamination,
): Record<string, unknown> & { termination: TerminationExamination; obstetricNotes: string; findings: string } {
  const existing = examination !== null && typeof examination === "object" && !Array.isArray(examination)
    ? examination as Record<string, unknown> : {};
  const relevant = relevantTerminationExamination(termination);
  return {
    ...existing,
    termination: relevant,
    obstetricNotes: notes,
    findings: terminationExaminationObjective(notes, relevant),
  };
}
