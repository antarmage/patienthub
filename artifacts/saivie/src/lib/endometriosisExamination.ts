export const endometriosisAreas = [
  { id: "general", label: "General & BP", fields: ["bpFinding", "pallor", "generalNotes"], normal: { bpFinding: "BP normal", pallor: "No pallor" } },
  { id: "abdomen", label: "Abdomen", fields: ["abdomen", "abdomenNotes"], normal: { abdomen: "Soft, non-tender" } },
  { id: "genitalia", label: "External genitalia", fields: ["skin", "genitaliaNotes"], normal: { skin: "Normal" } },
  { id: "speculum", label: "Speculum", fields: ["cervix", "lesions", "speculumNotes"], normal: { cervix: "Healthy", lesions: "None seen" } },
  { id: "bimanual", label: "Bimanual & pelvic tenderness", fields: ["uterusMobility", "nodularity", "adnexa", "bimanualNotes"], normal: { uterusMobility: "Mobile", nodularity: "No nodules", adnexa: "Clear, non-tender" } },
  { id: "scan", label: "Scan findings", fields: ["cyst", "cystSize", "ovaryMobility", "scanNotes"], normal: { cyst: "No cyst seen", ovaryMobility: "Ovaries mobile" } },
] as const;

export type EndometriosisAreaId = (typeof endometriosisAreas)[number]["id"];
export type EndometriosisArea = (typeof endometriosisAreas)[number];

const detailKeys = endometriosisAreas.flatMap((area) => area.fields);
const statusKeys = endometriosisAreas.map(({ id }) => `${id}Status` as const);
export const endometriosisExaminationKeys = [...statusKeys, ...detailKeys, "details"] as const;
export type EndometriosisExamination = Record<(typeof endometriosisExaminationKeys)[number], string>;

export const endometriosisChoices: Record<string, { label: string; options: string[] }> = {
  bpFinding: { label: "Blood pressure", options: ["BP normal", "BP raised", "BP low"] },
  pallor: { label: "Pallor", options: ["No pallor", "Pallor"] },
  abdomen: { label: "Abdomen", options: ["Soft, non-tender", "Tender", "Mass"] },
  skin: { label: "Skin", options: ["Normal", "Redness or swelling", "Scarring", "Other finding"] },
  cervix: { label: "Cervix", options: ["Healthy", "Inflamed", "Visible lesion"] },
  lesions: { label: "Visible lesions", options: ["None seen", "Seen"] },
  uterusMobility: { label: "Uterus", options: ["Mobile", "Fixed"] },
  nodularity: { label: "Behind the uterus", options: ["No nodules", "Tender nodules"] },
  adnexa: { label: "Beside the uterus", options: ["Clear, non-tender", "Mass or tender"] },
  cyst: { label: "Ovarian cyst", options: ["No cyst seen", "Cyst seen"] },
  cystSize: { label: "Cyst size", options: ["Under 3 cm", "3 to 5 cm", "Over 5 cm"] },
  ovaryMobility: { label: "Ovaries", options: ["Ovaries mobile", "Stuck to surrounding tissue"] },
};

const fieldLabels: Record<string, string> = {
  generalNotes: "General notes", abdomenNotes: "Abdomen notes", genitaliaNotes: "Genitalia notes",
  speculumNotes: "Speculum notes", bimanualNotes: "Pelvic notes", scanNotes: "Scan notes",
  details: "Additional examination notes",
};

export function readEndometriosisExamination(value: unknown): EndometriosisExamination {
  const source = value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return Object.fromEntries(endometriosisExaminationKeys.map((key) => [
    key, typeof source[key] === "string" ? source[key] : "",
  ])) as EndometriosisExamination;
}

export const endometriosisAreaStatusKey = (area: EndometriosisAreaId) => `${area}Status` as const;

export function endometriosisAreaState(exam: EndometriosisExamination, area: EndometriosisArea): string {
  const status = exam[endometriosisAreaStatusKey(area.id)];
  if (status === "Normal" || status === "Abnormal" || status === "Not examined") return status;
  return area.fields.some((key) => exam[key].trim()) ? "Recorded" : "Not recorded";
}

export function setEndometriosisAreaStatus(
  exam: EndometriosisExamination, area: EndometriosisArea, status: "Normal" | "Abnormal" | "Not examined",
): EndometriosisExamination {
  const statusKey = endometriosisAreaStatusKey(area.id);
  const next = { ...exam, [statusKey]: status };
  if (status === "Not examined" || status === "Normal" || exam[statusKey] === "Normal") {
    for (const key of area.fields) next[key] = "";
  }
  if (status === "Normal") Object.assign(next, area.normal);
  return next;
}

export function clearEndometriosisArea(exam: EndometriosisExamination, area: EndometriosisArea): EndometriosisExamination {
  const next = { ...exam, [endometriosisAreaStatusKey(area.id)]: "" };
  for (const key of area.fields) next[key] = "";
  return next;
}

export function relevantEndometriosisExamination(exam: EndometriosisExamination): EndometriosisExamination {
  const result = { ...exam };
  for (const area of endometriosisAreas) {
    if (result[endometriosisAreaStatusKey(area.id)] === "Not examined") {
      for (const key of area.fields) result[key] = "";
    }
  }
  return result;
}

export function endometriosisAreaDetail(exam: EndometriosisExamination, area: EndometriosisArea): string {
  const relevant = relevantEndometriosisExamination(exam);
  return area.fields.flatMap((key) => {
    const text = relevant[key].trim();
    if (!text) return [];
    if (fieldLabels[key]) return [`${fieldLabels[key]}: ${text}`];
    return [key === "cystSize" ? `cyst ${text.toLowerCase()}` : text.toLowerCase()];
  }).join(" · ");
}

export function endometriosisExaminationHint(exam: EndometriosisExamination): string {
  if (exam.uterusMobility === "Fixed" || exam.nodularity === "Tender nodules") return "Fixed uterus or tender nodules suggest deep disease.";
  if (exam.cyst === "Cyst seen" || exam.ovaryMobility === "Stuck to surrounding tissue") return "An ovarian cyst or stuck ovaries may point to endometriosis; confirm on imaging.";
  return "";
}

export function endometriosisExaminationSummary(value: EndometriosisExamination): string {
  const exam = relevantEndometriosisExamination(value);
  const lines = endometriosisAreas.flatMap((area) => {
    const state = endometriosisAreaState(exam, area);
    if (state === "Not recorded") return [];
    const detail = endometriosisAreaDetail(exam, area);
    return [`${area.label}: ${state}${detail ? ` · ${detail}` : ""}`];
  });
  if (exam.details.trim()) lines.push(`${fieldLabels.details}: ${exam.details.trim()}`);
  return lines.length ? `Endometriosis assessment:\n${lines.join("\n")}` : "";
}

export function endometriosisExaminationObjective(notes: string, exam: EndometriosisExamination): string {
  return [notes.trim(), endometriosisExaminationSummary(exam)].filter(Boolean).join("\n\n");
}

export function endometriosisVisitExamination(
  examination: unknown, notes: string, endometriosis: EndometriosisExamination,
): Record<string, unknown> & { endometriosis: EndometriosisExamination; obstetricNotes: string; findings: string } {
  const existing = examination !== null && typeof examination === "object" && !Array.isArray(examination)
    ? examination as Record<string, unknown> : {};
  const relevant = relevantEndometriosisExamination(endometriosis);
  return {
    ...existing,
    endometriosis: relevant,
    obstetricNotes: notes,
    findings: endometriosisExaminationObjective(notes, relevant),
  };
}
