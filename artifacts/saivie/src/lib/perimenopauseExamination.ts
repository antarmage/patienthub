export const perimenopauseAreas = [
  { id: "general", label: "General & BP", fields: ["generalNotes"] },
  { id: "thyroid", label: "Thyroid", fields: ["thyroidEnlargement", "thyroidNotes"] },
  { id: "breasts", label: "Breasts", fields: ["breastFinding", "breastNotes"] },
  { id: "abdomen", label: "Abdomen", fields: ["abdominalFinding", "abdomenNotes"] },
  { id: "pelvic", label: "Pelvic", fields: ["uterusSize", "adnexa", "pelvicTenderness", "pelvicNotes"] },
  { id: "speculumPap", label: "Speculum & Pap", fields: ["speculumFinding", "papAction", "speculumNotes"] },
] as const;

const fieldLabels = {
  generalNotes: "General findings",
  thyroidEnlargement: "Thyroid",
  thyroidNotes: "Thyroid findings",
  breastFinding: "Breasts",
  breastNotes: "Breast findings",
  abdominalFinding: "Abdomen",
  abdomenNotes: "Abdominal findings",
  uterusSize: "Uterus",
  adnexa: "Adnexa",
  pelvicTenderness: "Tenderness",
  pelvicNotes: "Pelvic findings",
  speculumFinding: "Speculum findings",
  papAction: "Pap smear",
  speculumNotes: "Speculum / Pap notes",
  details: "Additional examination notes",
} as const;

const detailKeys = perimenopauseAreas.flatMap((area) => area.fields);
const statusKeys = perimenopauseAreas.map(({ id }) => `${id}Status` as const);
export const perimenopauseExaminationKeys = [...statusKeys, ...detailKeys, "details"] as const;
export type PerimenopauseAreaId = (typeof perimenopauseAreas)[number]["id"];
export type PerimenopauseExamination = Record<(typeof perimenopauseExaminationKeys)[number], string>;
export type PerimenopauseAreaStatus = "" | "Normal" | "Abnormal" | "Not examined";
export type PerimenopauseExaminationContext = { bmi?: string; bloodPressure?: string; lastPap?: string };

const normalFindings: Partial<Record<PerimenopauseAreaId, Record<string, string>>> = {
  thyroid: { thyroidEnlargement: "Absent" },
  breasts: { breastFinding: "No lump" },
  abdomen: { abdominalFinding: "Soft, non-tender" },
  pelvic: { uterusSize: "Normal size", adnexa: "Clear", pelvicTenderness: "None" },
  speculumPap: { speculumFinding: "No abnormality seen" },
};

export function readPerimenopauseExamination(value: unknown): PerimenopauseExamination {
  const source = value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return Object.fromEntries(perimenopauseExaminationKeys.map((key) => [
    key, typeof source[key] === "string" ? source[key] : "",
  ])) as PerimenopauseExamination;
}

export function perimenopauseAreaStatusKey(area: PerimenopauseAreaId): `${PerimenopauseAreaId}Status` {
  return `${area}Status`;
}

export function perimenopauseAreaState(
  exam: PerimenopauseExamination,
  area: typeof perimenopauseAreas[number],
): string {
  const status = exam[perimenopauseAreaStatusKey(area.id)];
  if (status === "Normal" || status === "Abnormal" || status === "Not examined") return status;
  return area.fields.some((key) => exam[key].trim()) ? "Recorded" : "Not recorded";
}

export function setPerimenopauseAreaStatus(
  exam: PerimenopauseExamination,
  area: typeof perimenopauseAreas[number],
  status: Exclude<PerimenopauseAreaStatus, "">,
): PerimenopauseExamination {
  const statusKey = perimenopauseAreaStatusKey(area.id);
  const next = { ...exam, [statusKey]: status };
  if (status === "Not examined" || status === "Normal" || exam[statusKey] === "Normal") {
    for (const key of area.fields) next[key] = "";
  }
  if (status === "Normal") Object.assign(next, normalFindings[area.id]);
  return next;
}

export function clearPerimenopauseArea(
  exam: PerimenopauseExamination,
  area: typeof perimenopauseAreas[number],
): PerimenopauseExamination {
  const next = { ...exam, [perimenopauseAreaStatusKey(area.id)]: "" };
  for (const key of area.fields) next[key] = "";
  return next;
}

export function relevantPerimenopauseExamination(exam: PerimenopauseExamination): PerimenopauseExamination {
  const result = { ...exam };
  for (const area of perimenopauseAreas) {
    if (result[perimenopauseAreaStatusKey(area.id)] === "Not examined") {
      for (const key of area.fields) result[key] = "";
    }
  }
  return result;
}

export function perimenopauseExaminationSummary(
  value: PerimenopauseExamination,
  context: PerimenopauseExaminationContext = {},
): string {
  const exam = relevantPerimenopauseExamination(value);
  const lines = perimenopauseAreas.flatMap((area) => {
    const state = perimenopauseAreaState(exam, area);
    if (state === "Not recorded") return [];
    const details = area.fields.flatMap((key) => exam[key].trim()
      ? [`${fieldLabels[key]}: ${exam[key].trim()}`]
      : []);
    if (area.id === "general") {
      if (context.bloodPressure) details.unshift(`BP: ${context.bloodPressure}`);
      if (context.bmi) details.push(`BMI: ${context.bmi}`);
    }
    if (area.id === "speculumPap" && context.lastPap) details.push(`Last Pap on record: ${context.lastPap}`);
    return [`${area.label}: ${state}${details.length ? ` · ${details.join("; ")}` : ""}`];
  });
  if (exam.details.trim()) lines.push(`${fieldLabels.details}: ${exam.details.trim()}`);
  return lines.length ? `Perimenopause examination:\n${lines.join("\n")}` : "";
}

export function perimenopauseExaminationObjective(
  notes: string,
  exam: PerimenopauseExamination,
  context: PerimenopauseExaminationContext = {},
): string {
  return [notes.trim(), perimenopauseExaminationSummary(exam, context)].filter(Boolean).join("\n\n");
}

export function perimenopauseVisitExamination(
  examination: unknown,
  notes: string,
  perimenopause: PerimenopauseExamination,
  context: PerimenopauseExaminationContext = {},
): Record<string, unknown> & {
  perimenopause: PerimenopauseExamination;
  perimenopauseNotes: string;
  obstetricNotes: string;
  findings: string;
} {
  const existing = examination !== null && typeof examination === "object" && !Array.isArray(examination)
    ? examination as Record<string, unknown> : {};
  const relevant = relevantPerimenopauseExamination(perimenopause);
  return {
    ...existing,
    perimenopause: relevant,
    perimenopauseNotes: notes,
    obstetricNotes: notes,
    findings: perimenopauseExaminationObjective(notes, relevant, context),
  };
}

export function perimenopauseAreaDetail(
  exam: PerimenopauseExamination,
  area: typeof perimenopauseAreas[number],
  context: PerimenopauseExaminationContext = {},
): string {
  const relevant = relevantPerimenopauseExamination(exam);
  const details = area.fields.flatMap((key) => relevant[key].trim()
    ? [`${fieldLabels[key]}: ${relevant[key].trim()}`]
    : []);
  if (area.id === "general") {
    if (context.bloodPressure) details.unshift(`BP: ${context.bloodPressure}`);
    if (context.bmi) details.push(`BMI: ${context.bmi}`);
  }
  if (area.id === "speculumPap" && context.lastPap) details.push(`Last Pap on record: ${context.lastPap}`);
  return details.join(" · ");
}
