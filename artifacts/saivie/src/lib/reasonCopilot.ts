export interface ReasonCopilotLab {
  id: string | number;
  testName?: string;
  status?: string;
  value?: string | null;
}

export interface ReasonCopilotMedication {
  id: string | number;
  name?: string;
  status?: string;
}

export interface ReasonCopilotSuggestion {
  id: string;
  question: string;
  context: string;
}

const questionsSection = "Questions to clarify:";

export function reasonCopilotQuestions(note: string): string[] {
  const section = note.split("\n").find((line) => line.startsWith(questionsSection));
  return section
    ? section.slice(questionsSection.length).split(" · ").map((question) => question.trim()).filter(Boolean)
    : [];
}

export function toggleReasonCopilotQuestion(note: string, question: string): string {
  const questions = reasonCopilotQuestions(note);
  const nextQuestions = questions.includes(question)
    ? questions.filter((item) => item !== question)
    : [...questions, question];
  const remaining = note.split("\n").filter((line) => !line.startsWith(questionsSection)).join("\n").trim();
  const section = nextQuestions.length ? `${questionsSection} ${nextQuestions.join(" · ")}` : "";
  return [remaining, section].filter(Boolean).join("\n");
}

export function reasonCopilotSuggestions(
  flaggedLabs: ReasonCopilotLab[],
  medicationHistory: ReasonCopilotMedication[],
  previousPrescriptionNames: string[],
  activeMedicationNames: string[],
): ReasonCopilotSuggestion[] {
  const suggestions: ReasonCopilotSuggestion[] = [];
  const lowHemoglobin = flaggedLabs.find((lab) =>
    /\blow\b/i.test(lab.status || "") && /ha?emoglobin|\bhb\b/i.test(lab.testName || ""),
  );
  if (lowHemoglobin) {
    suggestions.push({
      id: `lab-${lowHemoglobin.id}-hemoglobin`,
      question: "Ask: breathless or palpitations?",
      context: `${lowHemoglobin.testName || "Haemoglobin"} ${lowHemoglobin.value ? `${lowHemoglobin.value} ` : ""}is flagged low.`,
    });
  }

  const highGlucose = flaggedLabs.find((lab) =>
    /\bhigh\b/i.test(lab.status || "") && /glucose/i.test(lab.testName || ""),
  );
  if (highGlucose) {
    suggestions.push({
      id: `lab-${highGlucose.id}-glucose`,
      question: "Ask: thirst, passing urine more?",
      context: `${highGlucose.testName || "Glucose"} ${highGlucose.value ? `${highGlucose.value} ` : ""}is flagged high.`,
    });
  }

  const stoppedFolicAcid = medicationHistory.find((medication) =>
    /folic acid|folate/i.test(medication.name || "") &&
    /stopped|discontinued|inactive/i.test(medication.status || ""),
  );
  if (stoppedFolicAcid) {
    suggestions.push({
      id: `medication-${stoppedFolicAcid.id}-folic-acid`,
      question: "Ask: why was folic acid stopped?",
      context: `Medication history records ${stoppedFolicAcid.name} as ${stoppedFolicAcid.status}.`,
    });
  } else {
    const previousFolicAcid = previousPrescriptionNames.find((name) => /folic acid|folate/i.test(name));
    const activeFolicAcid = activeMedicationNames.some((name) => /folic acid|folate/i.test(name));
    if (previousFolicAcid && !activeFolicAcid) {
      suggestions.push({
        id: "previous-prescription-folic-acid",
        question: "Ask: is she still taking folic acid?",
        context: "Folic acid appears in the previous visit prescription but not in the active medication list.",
      });
    }
  }

  return suggestions;
}
