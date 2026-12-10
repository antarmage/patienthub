export const dischargeAreas = [
  { id: "general", label: "General", fields: ["temperature", "pallor", "generalNotes"], normal: { temperature: "Afebrile", pallor: "None" } },
  { id: "abdomen", label: "Abdomen", fields: ["abdomen", "abdomenNotes"], normal: { abdomen: "Soft, non-tender" } },
  { id: "genitalia", label: "External genitalia", fields: ["skin", "genitaliaNotes"], normal: { skin: "Normal" } },
  { id: "speculum", label: "Speculum", fields: ["discharge", "cervix", "speculumNotes"], normal: { discharge: "Normal, physiological", cervix: "Healthy" } },
  { id: "bimanual", label: "Bimanual (PV)", fields: ["cmt", "adnexa", "bimanualNotes"], normal: { cmt: "None", adnexa: "Clear, non-tender" } },
  { id: "bedside", label: "Bedside tests", fields: ["ph", "whiff", "wetMount", "bedsideNotes"], normal: { ph: "4.5 or less", whiff: "Negative", wetMount: "Nothing seen" } },
] as const;

export type DischargeAreaId = (typeof dischargeAreas)[number]["id"];
export type DischargeArea = (typeof dischargeAreas)[number];

const detailKeys = dischargeAreas.flatMap((area) => area.fields);
const statusKeys = dischargeAreas.map(({ id }) => `${id}Status` as const);
export const dischargeExaminationKeys = [...statusKeys, ...detailKeys, "details"] as const;
export type DischargeExamination = Record<(typeof dischargeExaminationKeys)[number], string>;

export const dischargeChoices: Record<string, { label: string; options: string[] }> = {
  temperature: { label: "Temperature", options: ["Afebrile", "Fever"] },
  pallor: { label: "Pallor", options: ["None", "Present"] },
  abdomen: { label: "Abdomen", options: ["Soft, non-tender", "Tender", "Mass"] },
  skin: { label: "Skin", options: ["Normal", "Redness or swelling", "Sore or ulcer", "Warts"] },
  discharge: { label: "Discharge", options: ["Normal, physiological", "Thick, curdy white", "Thin, grey, fishy", "Frothy yellow-green"] },
  cervix: { label: "Cervix", options: ["Healthy", "Inflamed, pus", "Erosion", "Polyp"] },
  cmt: { label: "Cervical motion tenderness", options: ["None", "Present"] },
  adnexa: { label: "Adnexa", options: ["Clear, non-tender", "Mass or tender"] },
  ph: { label: "Vaginal pH", options: ["4.5 or less", "Above 4.5"] },
  whiff: { label: "Whiff test", options: ["Negative", "Positive"] },
  wetMount: { label: "Wet mount", options: ["Nothing seen", "Yeast seen", "Clue cells", "Trichomonads"] },
};

const fieldLabels: Record<string, string> = {
  generalNotes: "General notes", abdomenNotes: "Abdomen notes", genitaliaNotes: "Genitalia notes",
  speculumNotes: "Speculum notes", bimanualNotes: "Bimanual notes", bedsideNotes: "Bedside test notes",
  details: "Additional examination notes",
};

export function readDischargeExamination(value: unknown): DischargeExamination {
  const source = value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return Object.fromEntries(dischargeExaminationKeys.map((key) => [
    key, typeof source[key] === "string" ? source[key] : "",
  ])) as DischargeExamination;
}

export const dischargeAreaStatusKey = (area: DischargeAreaId) => `${area}Status` as const;

export function dischargeAreaState(exam: DischargeExamination, area: DischargeArea): string {
  const status = exam[dischargeAreaStatusKey(area.id)];
  if (status === "Normal" || status === "Abnormal" || status === "Not examined") return status;
  return area.fields.some((key) => exam[key].trim()) ? "Recorded" : "Not recorded";
}

export function setDischargeAreaStatus(
  exam: DischargeExamination, area: DischargeArea, status: "Normal" | "Abnormal" | "Not examined",
): DischargeExamination {
  const statusKey = dischargeAreaStatusKey(area.id);
  const next = { ...exam, [statusKey]: status };
  if (status === "Not examined" || status === "Normal" || exam[statusKey] === "Normal") {
    for (const key of area.fields) next[key] = "";
  }
  if (status === "Normal") Object.assign(next, area.normal);
  return next;
}

export function clearDischargeArea(exam: DischargeExamination, area: DischargeArea): DischargeExamination {
  const next = { ...exam, [dischargeAreaStatusKey(area.id)]: "" };
  for (const key of area.fields) next[key] = "";
  return next;
}

export function relevantDischargeExamination(exam: DischargeExamination): DischargeExamination {
  const result = { ...exam };
  for (const area of dischargeAreas) {
    if (result[dischargeAreaStatusKey(area.id)] === "Not examined") {
      for (const key of area.fields) result[key] = "";
    }
  }
  return result;
}

export function dischargeAreaDetail(exam: DischargeExamination, area: DischargeArea): string {
  const relevant = relevantDischargeExamination(exam);
  return area.fields.flatMap((key) => {
    const text = relevant[key].trim();
    if (!text) return [];
    if (fieldLabels[key]) return [`${fieldLabels[key]}: ${text}`];
    const label = dischargeChoices[key]?.label;
    return [label && ["cmt", "ph", "whiff", "wetMount"].includes(key) ? `${label} ${text.toLowerCase()}` : text.toLowerCase()];
  }).join(" · ");
}

export function dischargeExaminationHint(exam: DischargeExamination): string {
  if (exam.discharge === "Thick, curdy white") return "Thick curdy white discharge points to a yeast infection.";
  if (exam.discharge === "Thin, grey, fishy") return "Thin grey fishy discharge points to bacterial vaginosis.";
  if (exam.discharge === "Frothy yellow-green") return "Frothy yellow-green discharge points to trichomonas.";
  if (exam.ph === "4.5 or less") return "pH 4.5 or less points away from bacterial vaginosis.";
  return "";
}

export function dischargeExaminationSummary(value: DischargeExamination): string {
  const exam = relevantDischargeExamination(value);
  const lines = dischargeAreas.flatMap((area) => {
    const state = dischargeAreaState(exam, area);
    if (state === "Not recorded") return [];
    const detail = dischargeAreaDetail(exam, area);
    return [`${area.label}: ${state}${detail ? ` · ${detail}` : ""}`];
  });
  if (exam.details.trim()) lines.push(`${fieldLabels.details}: ${exam.details.trim()}`);
  return lines.length ? `Discharge examination:\n${lines.join("\n")}` : "";
}

export function dischargeExaminationObjective(notes: string, exam: DischargeExamination): string {
  return [notes.trim(), dischargeExaminationSummary(exam)].filter(Boolean).join("\n\n");
}

export function dischargeVisitExamination(
  examination: unknown, notes: string, discharge: DischargeExamination,
): Record<string, unknown> & { discharge: DischargeExamination; obstetricNotes: string; findings: string } {
  const existing = examination !== null && typeof examination === "object" && !Array.isArray(examination)
    ? examination as Record<string, unknown> : {};
  const relevant = relevantDischargeExamination(discharge);
  return {
    ...existing,
    discharge: relevant,
    obstetricNotes: notes,
    findings: dischargeExaminationObjective(notes, relevant),
  };
}
