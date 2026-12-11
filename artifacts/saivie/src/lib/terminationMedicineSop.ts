export type TerminationMedicine = {
  key: string;
  name: string;
  dose: string;
  route: string;
  timing: string;
  description: string;
};

export type TerminationSop = {
  medicines: TerminationMedicine[];
  advice: string[];
};

export const terminationSopStorageKey = "saivie-termination-medicine-sop";

// Starting point from the clinic's Mifegest kit; route, timing and descriptions are left for the doctor to complete.
export const defaultTerminationSop: TerminationSop = {
  medicines: [
    { key: "mifegest-mifepristone", name: "Mifegest kit · Tab Mifepristone", dose: "200 mg · 1 tab", route: "", timing: "", description: "" },
    { key: "mifegest-misoprostol", name: "Mifegest kit · Tab Misoprostol", dose: "200 microgram · 4 tabs", route: "", timing: "", description: "" },
  ],
  advice: [],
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
          name: text(item.name),
          dose: text(item.dose),
          route: text(item.route),
          timing: text(item.timing),
          description: text(item.description),
        })),
      advice: Array.isArray(saved.advice) ? saved.advice.filter((line: unknown) => typeof line === "string") : [],
    };
  } catch {
    return defaultTerminationSop;
  }
}

export function saveTerminationSop(sop: TerminationSop) {
  localStorage.setItem(terminationSopStorageKey, JSON.stringify({
    medicines: sop.medicines.filter((item) => item.name.trim()),
    advice: sop.advice.map((line) => line.trim()).filter(Boolean),
  }));
}
