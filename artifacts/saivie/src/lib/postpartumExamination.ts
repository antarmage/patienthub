export const postpartumAreas = [
  { id: "general", label: "General", fields: ["temperature", "pulse", "pallor", "generalNotes"] },
  { id: "wound", label: "Wound (LSCS)", fields: ["dressing", "tenderness", "infection", "woundNotes"] },
  { id: "breasts", label: "Breasts", fields: ["feeding", "breastCondition", "breastNotes"] },
  { id: "uterus", label: "Uterus & lochia", fields: ["involution", "lochia", "uterusNotes"] },
  { id: "legs", label: "Legs", fields: ["legSwelling", "calfTenderness", "legNotes"] },
  { id: "mood", label: "Mood (EPDS)", fields: ["epdsCompleted", "epdsScore", "moodNotes"] },
] as const;

const fieldLabels = {
  temperature: "Temperature",
  pulse: "Pulse",
  pallor: "Pallor",
  generalNotes: "General findings",
  dressing: "Dressing",
  tenderness: "Tenderness",
  infection: "Signs of infection",
  woundNotes: "Wound findings",
  feeding: "Feeding",
  breastCondition: "Breast condition",
  breastNotes: "Breast findings",
  involution: "Uterine involution",
  lochia: "Lochia",
  uterusNotes: "Uterus and lochia findings",
  legSwelling: "Leg swelling",
  calfTenderness: "Calf tenderness",
  legNotes: "Leg findings",
  epdsCompleted: "EPDS",
  epdsScore: "EPDS score",
  moodNotes: "Mood screening notes",
  details: "Additional examination notes",
} as const;

const detailKeys = postpartumAreas.flatMap((area) => area.fields);
const statusKeys = postpartumAreas.map(({ id }) => `${id}Status` as const);
export const postpartumExaminationKeys = [...statusKeys, ...detailKeys, "details"] as const;
export type PostpartumAreaId = (typeof postpartumAreas)[number]["id"];
export type PostpartumExamination = Record<(typeof postpartumExaminationKeys)[number], string>;
export type PostpartumAreaStatus = "" | "Normal" | "Abnormal" | "Not examined";

export function readPostpartumExamination(value: unknown): PostpartumExamination {
  const source = value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return Object.fromEntries(postpartumExaminationKeys.map((key) => [
    key, typeof source[key] === "string" ? source[key] : "",
  ])) as PostpartumExamination;
}

export function postpartumAreaStatusKey(area: PostpartumAreaId): `${PostpartumAreaId}Status` {
  return `${area}Status`;
}

export function postpartumAreaState(exam: PostpartumExamination, area: typeof postpartumAreas[number]): string {
  const status = exam[postpartumAreaStatusKey(area.id)];
  if (status === "Normal" || status === "Abnormal" || status === "Not examined") return status;
  return area.fields.some((key) => exam[key].trim()) ? "Recorded" : "Not recorded";
}

export function setPostpartumAreaStatus(
  exam: PostpartumExamination,
  area: typeof postpartumAreas[number],
  status: Exclude<PostpartumAreaStatus, "">,
): PostpartumExamination {
  const next = { ...exam, [postpartumAreaStatusKey(area.id)]: status };
  if (status === "Not examined") for (const key of area.fields) next[key] = "";
  return next;
}

export function clearPostpartumArea(exam: PostpartumExamination, area: typeof postpartumAreas[number]): PostpartumExamination {
  const next = { ...exam, [postpartumAreaStatusKey(area.id)]: "" };
  for (const key of area.fields) next[key] = "";
  return next;
}

export function relevantPostpartumExamination(exam: PostpartumExamination): PostpartumExamination {
  const result = { ...exam };
  for (const area of postpartumAreas) {
    if (result[postpartumAreaStatusKey(area.id)] === "Not examined") {
      for (const key of area.fields) result[key] = "";
    }
  }
  if (result.epdsCompleted !== "Completed") result.epdsScore = "";
  return result;
}

export function postpartumExaminationError(exam: PostpartumExamination): string | null {
  if (!exam.epdsScore.trim()) return null;
  const score = Number(exam.epdsScore);
  return Number.isInteger(score) && score >= 0 && score <= 30
    ? null
    : "EPDS score: enter a whole number from 0 to 30.";
}

export function postpartumExaminationSummary(value: PostpartumExamination): string {
  const exam = relevantPostpartumExamination(value);
  const lines = postpartumAreas.flatMap((area) => {
    const state = postpartumAreaState(exam, area);
    if (state === "Not recorded") return [];
    const details = area.fields.flatMap((key) => exam[key].trim()
      ? [`${fieldLabels[key]}: ${exam[key].trim()}`]
      : []);
    return [`${area.label}: ${state}${details.length ? ` · ${details.join("; ")}` : ""}`];
  });
  if (exam.details.trim()) lines.push(`${fieldLabels.details}: ${exam.details.trim()}`);
  return lines.length ? `Postpartum assessment:\n${lines.join("\n")}` : "";
}

export function postpartumExaminationObjective(notes: string, exam: PostpartumExamination): string {
  return [notes.trim(), postpartumExaminationSummary(exam)].filter(Boolean).join("\n\n");
}

export function postpartumVisitExamination(
  examination: unknown,
  notes: string,
  postpartum: PostpartumExamination,
): Record<string, unknown> & { postpartum: PostpartumExamination; obstetricNotes: string; findings: string } {
  const existing = examination !== null && typeof examination === "object" && !Array.isArray(examination)
    ? examination as Record<string, unknown> : {};
  const relevant = relevantPostpartumExamination(postpartum);
  return {
    ...existing,
    postpartum: relevant,
    obstetricNotes: notes,
    findings: postpartumExaminationObjective(notes, relevant),
  };
}

export function postpartumAreaDetail(exam: PostpartumExamination, area: typeof postpartumAreas[number]): string {
  const relevant = relevantPostpartumExamination(exam);
  return area.fields.flatMap((key) => relevant[key].trim()
    ? [`${fieldLabels[key]}: ${relevant[key].trim()}`]
    : []).join(" · ");
}
