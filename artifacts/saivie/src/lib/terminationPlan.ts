import type { TerminationMedicine } from "./terminationMedicineSop";

export const terminationPlanSteps = [
  { id: "eligibility", label: "Eligibility checks", hint: "Scan, Rh, Hb, BP, history" },
  { id: "counselling", label: "Counselling & choice", hint: "Her reasons, what was explained, her choice" },
  { id: "consent", label: "Consent", hint: "Form from SOP · sign on tablet" },
  { id: "kit", label: "Kit schedule", hint: "Only for the medical method" },
  { id: "supportive", label: "Supportive tablets", hint: "Pain, stomach, nausea" },
  { id: "hospital", label: "When to come to hospital", hint: "Warning signs for her card" },
  { id: "aftercare", label: "Aftercare & follow-up", hint: "Scan, anti-D, contraception" },
] as const;

export type TerminationPlanStepId = (typeof terminationPlanSteps)[number]["id"];

export const terminationReasonOptions = ["Contraceptive failure", "Not ready now", "Health", "Relationship", "Money or work", "Other"];
export const terminationExplainedOptions = ["Both methods explained", "Pros and cons", "Risks", "Support person with her"];
export const terminationMethodOptions = ["Medical", "Surgical (vacuum)", "Take time to decide"];
export const terminationScanOptions = ["In 1 week", "In 2 weeks", "In 3 weeks"];

export type TerminationPlanState = {
  steps: Partial<Record<TerminationPlanStepId, "done" | "skipped">>;
  withinLimit: "" | "Yes" | "No";
  bleedingDisorder: "" | "None" | "Yes";
  illness: "" | "None" | "Yes";
  reasons: string[];
  explained: string[];
  method: string;
  consentSigned: boolean;
  kit: string[];
  supportive: string[];
  warnings: string[];
  hospitalisation: boolean;
  scanIn: string;
  antiD: boolean;
  contraception: boolean;
};

export const emptyTerminationPlan: TerminationPlanState = {
  steps: {}, withinLimit: "", bleedingDisorder: "", illness: "", reasons: [], explained: [], method: "",
  consentSigned: false, kit: [], supportive: [], warnings: [], hospitalisation: false,
  scanIn: "", antiD: false, contraception: false,
};

export function terminationConsentFromTaps(plan: TerminationPlanState): string {
  const reasons = plan.reasons.filter((reason) => reason !== "Contraceptive failure");
  const opening = plan.reasons.includes("Contraceptive failure")
    ? "Patient does not wish to continue the pregnancy, since it is a case of contraceptive failure."
    : reasons.length ? `Patient does not wish to continue the pregnancy. Reasons: ${reasons.map((reason) => reason.toLowerCase()).join(", ")}.`
      : "Patient does not wish to continue the pregnancy.";
  const explained = [
    plan.explained.includes("Both methods explained")
      ? `Both medical and surgical methods explained${plan.explained.includes("Pros and cons") ? " with pros and cons" : ""}.`
      : plan.explained.includes("Pros and cons") ? "Pros and cons explained." : "",
    plan.explained.includes("Risks") ? "Risks explained." : "",
    plan.explained.includes("Support person with her") ? "Support person present." : "",
  ].filter(Boolean);
  const choice = plan.method === "Medical" ? "She chose the medical method of termination."
    : plan.method === "Surgical (vacuum)" ? "She chose surgical (vacuum) termination."
      : "She has not chosen a method yet.";
  return [opening, ...explained, choice].join(" ");
}

export function terminationSopMedicine(item: TerminationMedicine) {
  return {
    name: item.name,
    dose: item.dose,
    frequency: "",
    duration: "",
    instructions: [item.route, item.timing, item.description].filter(Boolean).join(" · "),
  };
}

export function terminationPlanNote(
  plan: TerminationPlanState,
  consent: string,
  medicines: TerminationMedicine[],
): string {
  const named = (keys: string[]) => medicines.filter((item) => keys.includes(item.key));
  const line = (item: TerminationMedicine) => [item.name, item.dose, item.route, item.timing].filter(Boolean).join(" · ");
  return [
    consent.trim(),
    plan.consentSigned ? "Consent form signed." : "",
    plan.method === "Medical" && plan.kit.length ? `Kit schedule:\n${named(plan.kit).map((item) => `- ${line(item)}`).join("\n")}` : "",
    plan.supportive.length ? `Supportive tablets:\n${named(plan.supportive).map((item) => `- ${line(item)}`).join("\n")}` : "",
    plan.warnings.length ? `Go to hospital straight away if: ${plan.warnings.join("; ")}.` : "",
    plan.hospitalisation ? "Immediate hospitalisation if required." : "",
    plan.scanIn ? `Scan to confirm the termination is complete ${plan.scanIn.toLowerCase()}.` : "",
    plan.antiD ? "Anti-D injection to be given per protocol." : "",
    plan.contraception ? "Contraception counselling before she leaves." : "",
  ].filter(Boolean).join("\n");
}

export function terminationDoneCount(plan: TerminationPlanState) {
  return terminationPlanSteps.filter(({ id }) => plan.steps[id] === "done").length;
}
