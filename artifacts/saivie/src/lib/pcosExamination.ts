export const pcosAreas = [
  { id: "general", label: "General & BMI", fields: ["waistCm", "generalNotes"] },
  { id: "skin", label: "Skin", fields: ["acne", "excessHair", "darkPatches", "skinNotes"] },
  { id: "thyroid", label: "Thyroid", fields: ["thyroidEnlargement", "thyroidNotes"] },
  { id: "breasts", label: "Breasts", fields: ["galactorrhoea", "breastNotes"] },
  { id: "abdomen", label: "Abdomen", fields: ["abdominalFinding", "abdomenNotes"] },
  { id: "pelvic", label: "Pelvic", fields: ["pelvicFinding", "pelvicNotes"] },
] as const;

const fieldLabels = {
  waistCm: "Waist circumference",
  generalNotes: "General findings",
  acne: "Acne",
  excessHair: "Excess hair",
  darkPatches: "Dark skin patches",
  skinNotes: "Skin findings",
  thyroidEnlargement: "Thyroid",
  thyroidNotes: "Thyroid findings",
  galactorrhoea: "Galactorrhoea",
  breastNotes: "Breast findings",
  abdominalFinding: "Abdomen",
  abdomenNotes: "Abdominal findings",
  pelvicFinding: "Pelvic examination",
  pelvicNotes: "Pelvic findings",
  details: "Additional examination notes",
} as const;

const detailKeys = pcosAreas.flatMap((area) => area.fields);
const statusKeys = pcosAreas.map(({ id }) => `${id}Status` as const);
export const pcosExaminationKeys = [...statusKeys, ...detailKeys, "details"] as const;
export type PcosAreaId = (typeof pcosAreas)[number]["id"];
export type PcosExamination = Record<(typeof pcosExaminationKeys)[number], string>;
export type PcosAreaStatus = "" | "Normal" | "Abnormal" | "Not examined";
export type PcosExaminationContext = { bmi?: string; bloodPressure?: string };

const normalFindings: Partial<Record<PcosAreaId, Record<string, string>>> = {
  skin: { acne: "None", excessHair: "None", darkPatches: "Absent" },
  thyroid: { thyroidEnlargement: "Absent" },
  breasts: { galactorrhoea: "Absent" },
  abdomen: { abdominalFinding: "Soft, non-tender" },
  pelvic: { pelvicFinding: "No abnormality detected" },
};

export function readPcosExamination(value: unknown): PcosExamination {
  const source = value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return Object.fromEntries(pcosExaminationKeys.map((key) => [
    key, typeof source[key] === "string" ? source[key] : "",
  ])) as PcosExamination;
}

export function pcosAreaStatusKey(area: PcosAreaId): `${PcosAreaId}Status` {
  return `${area}Status`;
}

export function pcosAreaState(exam: PcosExamination, area: typeof pcosAreas[number]): string {
  const status = exam[pcosAreaStatusKey(area.id)];
  if (status === "Normal" || status === "Abnormal" || status === "Not examined") return status;
  return area.fields.some((key) => exam[key].trim()) ? "Recorded" : "Not recorded";
}

export function setPcosAreaStatus(
  exam: PcosExamination,
  area: typeof pcosAreas[number],
  status: Exclude<PcosAreaStatus, "">,
): PcosExamination {
  const statusKey = pcosAreaStatusKey(area.id);
  const next = { ...exam, [statusKey]: status };
  if (status === "Not examined" || status === "Normal" || exam[statusKey] === "Normal") {
    for (const key of area.fields) next[key] = "";
  }
  if (status === "Normal") Object.assign(next, normalFindings[area.id]);
  return next;
}

export function clearPcosArea(exam: PcosExamination, area: typeof pcosAreas[number]): PcosExamination {
  const next = { ...exam, [pcosAreaStatusKey(area.id)]: "" };
  for (const key of area.fields) next[key] = "";
  return next;
}

export function relevantPcosExamination(exam: PcosExamination): PcosExamination {
  const result = { ...exam };
  for (const area of pcosAreas) {
    if (result[pcosAreaStatusKey(area.id)] === "Not examined") {
      for (const key of area.fields) result[key] = "";
    }
  }
  return result;
}

export function pcosExaminationError(exam: PcosExamination): string | null {
  if (!exam.waistCm.trim()) return null;
  const waist = Number(exam.waistCm);
  return Number.isFinite(waist) && waist > 0 && waist <= 300
    ? null
    : "Waist circumference: enter a measurement greater than 0 and no more than 300 cm.";
}

export function pcosExaminationSummary(
  value: PcosExamination,
  context: PcosExaminationContext = {},
): string {
  const exam = relevantPcosExamination(value);
  const lines = pcosAreas.flatMap((area) => {
    const state = pcosAreaState(exam, area);
    if (state === "Not recorded") return [];
    const details = area.fields.flatMap((key) => exam[key].trim()
      ? [`${fieldLabels[key]}: ${exam[key].trim()}`]
      : []);
    if (area.id === "general") {
      if (context.bmi) details.unshift(`BMI: ${context.bmi}`);
      if (context.bloodPressure) details.push(`Blood pressure: ${context.bloodPressure}`);
    }
    return [`${area.label}: ${state}${details.length ? ` · ${details.join("; ")}` : ""}`];
  });
  if (exam.details.trim()) lines.push(`${fieldLabels.details}: ${exam.details.trim()}`);
  return lines.length ? `PCOS examination:\n${lines.join("\n")}` : "";
}

export function pcosExaminationObjective(
  notes: string,
  exam: PcosExamination,
  context: PcosExaminationContext = {},
): string {
  return [notes.trim(), pcosExaminationSummary(exam, context)].filter(Boolean).join("\n\n");
}

export function pcosVisitExamination(
  examination: unknown,
  notes: string,
  pcos: PcosExamination,
  context: PcosExaminationContext = {},
): Record<string, unknown> & { pcos: PcosExamination; pcosNotes: string; findings: string } {
  const existing = examination !== null && typeof examination === "object" && !Array.isArray(examination)
    ? examination as Record<string, unknown> : {};
  const relevant = relevantPcosExamination(pcos);
  return {
    ...existing,
    pcos: relevant,
    pcosNotes: notes,
    findings: pcosExaminationObjective(notes, relevant, context),
  };
}

export function pcosAreaDetail(
  exam: PcosExamination,
  area: typeof pcosAreas[number],
  context: PcosExaminationContext = {},
): string {
  const relevant = relevantPcosExamination(exam);
  const details = area.fields.flatMap((key) => relevant[key].trim()
    ? [`${fieldLabels[key]}: ${relevant[key].trim()}`]
    : []);
  if (area.id === "general") {
    if (context.bmi) details.unshift(`BMI: ${context.bmi}`);
    if (context.bloodPressure) details.push(`BP: ${context.bloodPressure}`);
  }
  return details.join(" · ");
}
