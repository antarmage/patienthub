import type { ObstetricExamination } from "./obstetricExamination";
import type { AreaId } from "./obstetricAreas";

export interface ConsultationCopilotLab {
  id: string | number;
  testName?: string;
  status?: string;
  value?: string | null;
}

export interface ExaminationCopilotPrompt {
  id: string;
  title: string;
  context: string;
  area: AreaId | "vitals";
}

export type PlanCopilotSuggestion =
  | { id: string; kind: "test"; title: string; context: string; testName: string; added: boolean }
  | { id: string; kind: "follow-up"; title: string; context: string; text: string; added: boolean };

export interface ExaminationCopilotContext {
  pregnancy: boolean;
  weeks?: number | null;
  days?: number | null;
  bloodPressure?: string;
  complaint?: string;
}

export function examinationCopilotPrompts(
  flaggedLabs: ConsultationCopilotLab[],
  exam: Pick<ObstetricExamination, "pallor" | "edema" | "generalStatus" | "fetalMovements" | "fetalStatus">,
  context: ExaminationCopilotContext,
): ExaminationCopilotPrompt[] {
  const prompts: ExaminationCopilotPrompt[] = [];
  const lowHemoglobin = flaggedLabs.find((lab) =>
    /\blow\b/i.test(lab.status || "") && /ha?emoglobin|\bhb\b/i.test(lab.testName || ""),
  );
  if (lowHemoglobin && exam.generalStatus !== "Not examined" && (!exam.pallor.trim() || !exam.edema.trim())) {
    const result = [
      lowHemoglobin.testName || "Haemoglobin",
      lowHemoglobin.value,
      lowHemoglobin.status,
      context.complaint && context.complaint !== "Not recorded" ? context.complaint : "",
    ].filter(Boolean).join(" · ");
    prompts.push({
      id: `exam-${lowHemoglobin.id}-general`,
      title: "Check pallor and pedal oedema",
      context: result,
      area: "general",
    });
  }

  if (context.pregnancy && exam.fetalStatus !== "Not examined" && !exam.fetalMovements.trim()) {
    const gestation = context.weeks == null
      ? "Pregnancy context recorded"
      : `At ${context.weeks}w ${context.days ?? 0}d`;
    prompts.push({
      id: "exam-fetal-movements",
      title: "Ask about fetal movements today",
      context: gestation,
      area: "fetal",
    });
  }

  const bloodPressure = context.bloodPressure?.trim();
  const bloodPressureParts = bloodPressure?.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (bloodPressure && bloodPressureParts) {
    const aboveReviewThreshold = Number(bloodPressureParts[1]) > 130 || Number(bloodPressureParts[2]) > 85;
    prompts.push({
      id: "exam-blood-pressure-recheck",
      title: "Record BP again if above 130/85",
      context: `Today ${bloodPressure} · ${aboveReviewThreshold ? "review repeat reading" : "no action"}`,
      area: "vitals",
    });
  }

  return prompts;
}

export function planCopilotSuggestions(
  flaggedLabs: ConsultationCopilotLab[],
  availableTests: string[],
  selectedTests: string[],
  plan: string,
): PlanCopilotSuggestion[] {
  const selected = new Set(selectedTests.map((test) => test.toLowerCase()));
  const planLines = new Set(plan.split(/\r?\n/).map((line) => line.trim()));
  const suggestions: PlanCopilotSuggestion[] = [];
  for (const lab of flaggedLabs) {
    const name = lab.testName || "flagged result";
    const status = lab.status || "flagged";
    if (/\bhigh\b/i.test(status) && /glucose/i.test(name)) {
      const testName = availableTests.find((item) => /ogtt/i.test(item)) || "OGTT (75g Glucose Tolerance Test)";
      suggestions.push({
        id: `plan-test-${lab.id}-${testName}`,
        kind: "test",
        title: "Order OGTT 75 g",
        context: `${name}${lab.value ? ` ${lab.value}` : ""} ${status.toLowerCase()}. Confirm this test is appropriate before adding it.`,
        testName,
        added: selected.has(testName.toLowerCase()),
      });
    } else if (/\blow\b/i.test(status) && /ha?emoglobin|\bhb\b/i.test(name)) {
      const text = "Repeat Hb in 4 weeks";
      suggestions.push({
        id: `plan-follow-up-${lab.id}`,
        kind: "follow-up",
        title: text,
        context: `${name}${lab.value ? ` ${lab.value}` : ""} ${status.toLowerCase()}. Confirm the timing before adding it.`,
        text,
        added: planLines.has(text),
      });
    } else {
      const value = lab.value ? ` (${lab.value})` : "";
      const text = `Review ${name}${value} [${status}] and document the clinician decision and follow-up timing.`;
      suggestions.push({
        id: `plan-follow-up-${lab.id}`,
        kind: "follow-up",
        title: `Document follow-up for ${name}`,
        context: `${name} is flagged ${status} in the patient record.`,
        text,
        added: planLines.has(text),
      });
    }
    if (suggestions.length >= 6) break;
  }
  return suggestions;
}
