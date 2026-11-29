export type PregnancyInvestigationRule = {
  key: string;
  label: string;
  startWeek: number;
  endWeek: number;
  tests: string[];
};

export const pregnancyInvestigationSopStorageKey = "saivie-pregnancy-investigation-sop";

export const defaultPregnancyInvestigationSop: PregnancyInvestigationRule[] = [
  { key: "first-consultation", label: "First consultation", startWeek: 6, endWeek: 10, tests: [
    "USG - Dating Scan", "CBC", "ABO & Rh typing", "HIV", "HBsAg", "Anti-HCV", "VDRL", "Urine routine",
    "Urine culture / microscopy", "75 g 2-hour GCT", "LFT", "Urea", "Creatinine", "Serum TSH", "Free T4",
  ] },
  { key: "nt", label: "NT / first trimester", startWeek: 11, endWeek: 14, tests: [
    "NT Scan", "Dual Marker", "Urine culture / microscopy",
  ] },
  { key: "second-marker", label: "Second trimester marker", startWeek: 15, endWeek: 17, tests: [
    "Double marker (if not done)", "NIPT", "ICT",
  ] },
  { key: "anomaly", label: "Anomaly scan", startWeek: 18, endWeek: 20, tests: [
    "Anomaly Scan (TIFFA)",
  ] },
  { key: "quad-marker", label: "Quadruple marker", startWeek: 15, endWeek: 20, tests: [
    "Quadruple Marker",
  ] },
  { key: "growth-28", label: "Growth scan", startWeek: 28, endWeek: 30, tests: [
    "Growth Scan",
  ] },
  { key: "growth-32", label: "Growth scan", startWeek: 32, endWeek: 36, tests: [
    "Growth Scan",
  ] },
  { key: "growth-36", label: "Growth scan", startWeek: 36, endWeek: 42, tests: [
    "Growth Scan",
  ] },
];

export function readPregnancyInvestigationSop(): PregnancyInvestigationRule[] {
  try {
    const saved = JSON.parse(localStorage.getItem(pregnancyInvestigationSopStorageKey) || "null");
    if (!Array.isArray(saved)) return defaultPregnancyInvestigationSop;
    return saved.filter((rule): rule is PregnancyInvestigationRule =>
      !!rule && typeof rule.key === "string" && typeof rule.label === "string"
      && Number.isInteger(rule.startWeek) && Number.isInteger(rule.endWeek)
      && Array.isArray(rule.tests) && rule.tests.every((test: unknown) => typeof test === "string"));
  } catch {
    return defaultPregnancyInvestigationSop;
  }
}

export function savePregnancyInvestigationSop(rules: PregnancyInvestigationRule[]) {
  localStorage.setItem(pregnancyInvestigationSopStorageKey, JSON.stringify(rules));
}

export function pregnancyInvestigationRulesForWeek(rules: PregnancyInvestigationRule[], week: number) {
  return rules.filter((rule) => week >= rule.startWeek && week <= rule.endWeek);
}
