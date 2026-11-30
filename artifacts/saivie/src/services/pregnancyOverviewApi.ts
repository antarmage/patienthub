import { receptionRequest } from "@/lib/authenticatedFetch";
import { historyRecord, historyText } from "@/lib/receptionPatientHistory";
import {
  readMeasurementLogs,
  readPregnancyEpisodes,
} from "@/lib/pregnancyOverview";

export async function fetchPregnancyEpisodes(patientId: number, signal?: AbortSignal) {
  const value = await receptionRequest<unknown>(
    `/api/patients/${patientId}/pregnancy-episodes`,
    { signal },
  );
  return readPregnancyEpisodes(value, patientId);
}

export async function detectPregnancyEpisodes(patientId: number) {
  const value = historyRecord(
    await receptionRequest<unknown>(
      `/api/patients/${patientId}/pregnancy-episodes/auto-detect`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      },
    ),
  );
  if (
    !Number.isInteger(value.created) ||
    !Number.isInteger(value.linked) ||
    typeof value.message !== "string"
  ) {
    throw new Error("The pregnancy API did not confirm automatic detection.");
  }
  return {
    episodes: readPregnancyEpisodes(value.episodes, patientId),
    message: value.message,
  };
}

export async function fetchPregnancyMeasurementLogs(
  patientId: number,
  signal?: AbortSignal,
) {
  const [bp, weight] = await Promise.all([
    receptionRequest<unknown>(`/api/patients/${patientId}/bp-logs`, { signal }),
    receptionRequest<unknown>(`/api/patients/${patientId}/weight-logs`, { signal }),
  ]);
  return readMeasurementLogs({ bp, weight }, patientId);
}

export async function assignPregnancyPreparationTask(input: {
  patientId: number;
  patientName: unknown;
  phone: unknown;
  task: string;
  today: string;
}) {
  return receptionRequest<unknown>("/api/follow-up-calls", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      patientId: input.patientId,
      patientName:
        historyText(input.patientName) || `Patient ${input.patientId}`,
      phone: historyText(input.phone) || null,
      patientType: "Pregnancy",
      consultationDate: input.today,
      plannedDate: input.today,
      status: "pending",
      triggerType: "manual",
      triggerReason: `Pregnancy summary preparation: ${input.task}`,
      notes:
        "Assigned by doctor. Complete the patient/reception details before the visit.",
      createdBy: "Doctor",
    }),
  });
}
