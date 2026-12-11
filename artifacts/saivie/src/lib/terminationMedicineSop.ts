export type TerminationMedicine = {
  key: string;
  category: "kit" | "supportive";
  name: string;
  dose: string;
  route: string;
  timing: string;
  description: string;
};

export type TerminationSop = {
  medicines: TerminationMedicine[];
  advice: string[];
  warningSigns: string[];
  consentNote: string;
};

export const terminationSopStorageKey = "saivie-termination-medicine-sop";

// Starting point from the clinic's Mifegest kit; route, timing and descriptions are left for the doctor to complete.
export const defaultTerminationSop: TerminationSop = {
  medicines: [
    { key: "mifegest-mifepristone", category: "kit", name: "Mifegest kit · Tab Mifepristone", dose: "200 mg · 1 tab", route: "Oral", timing: "Day 1 · 9 pm", description: "" },
    { key: "mifegest-misoprostol-am", category: "kit", name: "Mifegest kit · Tab Misoprostol", dose: "400 microgram · 2 tabs of 200", route: "Sublingual", timing: "Day 3 · 9 am", description: "" },
    { key: "mifegest-misoprostol-pm", category: "kit", name: "Mifegest kit · Tab Misoprostol", dose: "400 microgram · 2 tabs of 200", route: "Sublingual", timing: "Day 3 · 1 pm", description: "" },
    { key: "support-cramps", category: "supportive", name: "Antispasmodic tablet", dose: "", route: "Oral", timing: "3 days", description: "Cramps and pain" },
    { key: "support-stomach", category: "supportive", name: "Acid reducer", dose: "", route: "Oral", timing: "Once a day", description: "Stomach protection" },
    { key: "support-nausea", category: "supportive", name: "Anti-sickness tablet", dose: "", route: "Oral", timing: "When needed", description: "Nausea" },
  ],
  advice: [],
  warningSigns: [
    "Soaking 2 pads in 1 hour",
    "Severe pain not helped by tablets",
    "Fever or chills",
    "Fainting or dizziness",
    "Foul-smelling discharge",
  ],
  consentNote: "Patient and partner do not wish to continue the pregnancy, since it is a case of contraceptive failure. Both medical and surgical methods explained with pros and cons.",
};

export const terminationRoutes = ["Oral", "Sublingual", "Buccal", "Vaginal", "Other"];

const text = (value: unknown) => (typeof value === "string" ? value : "");

export function readTerminationSop(): TerminationSop {
  try {
    const saved = JSON.parse(localStorage.getItem(terminationSopStorageKey) || "null");
    if (!saved || !Array.isArray(saved.medicines)) return defaultTerminationSop;
    return {
      medicines: saved.medicines
        .filter((item: unknown) => !!item && typeof item === "object")
        .map((item: Record<string, unknown>, index: number) => ({
          key: text(item.key) || `medicine-${index}`,
          category: item.category === "supportive" ? "supportive" as const : "kit" as const,
          name: text(item.name),
          dose: text(item.dose),
          route: text(item.route),
          timing: text(item.timing),
          description: text(item.description),
        })),
      advice: Array.isArray(saved.advice) ? saved.advice.filter((line: unknown) => typeof line === "string") : [],
      warningSigns: Array.isArray(saved.warningSigns) ? saved.warningSigns.filter((line: unknown) => typeof line === "string") : defaultTerminationSop.warningSigns,
      consentNote: typeof saved.consentNote === "string" ? saved.consentNote : defaultTerminationSop.consentNote,
    };
  } catch {
    return defaultTerminationSop;
  }
}

export function saveTerminationSop(sop: TerminationSop) {
  localStorage.setItem(terminationSopStorageKey, JSON.stringify({
    medicines: sop.medicines.filter((item) => item.name.trim()),
    advice: sop.advice.map((line) => line.trim()).filter(Boolean),
    warningSigns: sop.warningSigns.map((line) => line.trim()).filter(Boolean),
    consentNote: sop.consentNote.trim(),
  }));
}
