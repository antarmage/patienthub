import type {
  PregnancyEpisode,
  PregnancyEpisodeDetails,
} from "../../../../lib/db/src/pregnancy-episodes";
import {
  pregnancyOutcomes,
  deliveryModes,
} from "../../../../lib/db/src/pregnancy-episodes";
import { calendarDate } from "./calendarDates";
import {
  historyRecord,
  historyText,
  hasHistoryValue,
} from "./receptionPatientHistory";
import { pregnancyDatingFromLmp } from "./pregnancyDating";
import { patientAge } from "../../../../lib/db/src/patient-age";
export { patientAge } from "../../../../lib/db/src/patient-age";

export const indiaToday = () =>
  new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
const validDate = (value: unknown) =>
  typeof value === "string" && !!calendarDate(value);

export function readMeasurementLogs(value: unknown, patientId: number) {
  const data = historyRecord(value);
  if (!Array.isArray(data.bp) || !Array.isArray(data.weight))
    throw new Error("The measurement API returned an invalid log list.");
  const validate = (row: unknown, fields: string[]) => {
    const log = historyRecord(row);
    if (
      log.patientId !== patientId ||
      !validDate(log.date) ||
      fields.some(
        (field) =>
          typeof log[field] !== "number" ||
          !Number.isFinite(log[field]) ||
          Number(log[field]) <= 0,
      )
    )
      throw new Error(
        "The measurement API returned invalid or mismatched patient logs.",
      );
    return log;
  };
  return {
    bp: data.bp.map((row) => {
      const log = validate(row, ["systolic", "diastolic"]);
      return {
        date: String(log.date),
        systolic: Number(log.systolic),
        diastolic: Number(log.diastolic),
      };
    }),
    weight: data.weight.map((row) => {
      const log = validate(row, ["weight"]);
      if (log.unit != null && typeof log.unit !== "string")
        throw new Error("The measurement API returned an invalid weight unit.");
      return {
        date: String(log.date),
        weight: Number(log.weight),
        unit: typeof log.unit === "string" ? log.unit : undefined,
      };
    }),
  };
}
export function readPregnancyEpisodes(
  value: unknown,
  patientId: number,
): PregnancyEpisode[] {
  if (!Array.isArray(value))
    throw new Error("The pregnancy API returned an invalid episode list.");
  for (const row of value) {
    const episode = historyRecord(row),
      details = historyRecord(episode.details);
    if (
      !Number.isSafeInteger(episode.id) ||
      Number(episode.id) < 1 ||
      Number(episode.id) > 2147483647 ||
      episode.patientId !== patientId ||
      !Number.isInteger(episode.version) ||
      Number(episode.version) < 1 ||
      !Number.isInteger(details.number) ||
      Number(details.number) < 1 ||
      Number(details.number) > 50 ||
      !["current", "past"].includes(String(details.status)) ||
      !pregnancyOutcomes.includes(
        details.outcome as (typeof pregnancyOutcomes)[number],
      ) ||
      !deliveryModes.includes(
        details.deliveryMode as (typeof deliveryModes)[number],
      ) ||
      !["LMP", "Ultrasound", "Clinical assessment", "Not recorded"].includes(
        String(details.datingBasis),
      ) ||
      ["lmp", "dueDate", "startDate", "endDate"].some(
        (key) => details[key] !== null && !validDate(details[key]),
      ) ||
      typeof details.notes !== "string" ||
      typeof details.conceptionMethod !== "string" ||
      [
        ["maternalHeightCm", 50, 250],
        ["prePregnancyWeightKg", 20, 500],
        ["fetusCount", 1, 10],
      ].some(([key, min, max]) => {
        const value = details[String(key)];
        return (
          value != null &&
          (typeof value !== "number" ||
            !Number.isFinite(value) ||
            value < Number(min) ||
            value > Number(max) ||
            (key === "fetusCount" && !Number.isInteger(value)))
        );
      }) ||
      typeof episode.updatedAt !== "string" ||
      !Array.isArray(episode.records) ||
      episode.records.some((item) => {
        const link = historyRecord(item);
        return (
          !["appointment", "visit", "lab"].includes(String(link.kind)) ||
          !Number.isSafeInteger(link.id) ||
          Number(link.id) < 1
        );
      })
    )
      throw new Error(
        "The pregnancy API returned invalid or mismatched patient records.",
      );
  }
  const episodes = value as PregnancyEpisode[];
  if (
    new Set(episodes.map((episode) => episode.id)).size !== episodes.length ||
    new Set(episodes.map((episode) => episode.details.number)).size !==
      episodes.length ||
    episodes.filter((episode) => episode.details.status === "current").length >
      1
  ) {
    throw new Error(
      "The pregnancy API returned conflicting episodes. Refresh before editing.",
    );
  }
  return episodes;
}

export function pregnancyGestation(
  details: PregnancyEpisodeDetails,
  today = indiaToday(),
) {
  const asOf = details.status === "current" ? today : details.endDate;
  if (!asOf) return null;
  const estimated =
    details.datingBasis === "LMP" && details.lmp
      ? pregnancyDatingFromLmp(details.lmp, asOf)
      : null;
  const dueDate =
    estimated?.dueDate ||
    (["Ultrasound", "Clinical assessment"].includes(details.datingBasis)
      ? details.dueDate
      : null);
  if (!dueDate || !validDate(dueDate)) return null;
  const days = Math.round(
    (Date.parse(`${asOf}T00:00:00Z`) -
      (Date.parse(`${dueDate}T00:00:00Z`) - 280 * 86400000)) /
      86400000,
  );
  if (days < 0 || days > 42 * 7 + 6) return null;
  return {
    weeks: Math.floor(days / 7),
    days: days % 7,
    dueDate,
    asOf,
    basis: details.datingBasis,
    trimester: days < 14 * 7 ? 1 : days < 28 * 7 ? 2 : 3,
  };
}

// Auto-read labs not linked to any episode still belong to the current pregnancy once dated on or after its start.
function unlinkedCurrentLab(
  episode: PregnancyEpisode,
  allEpisodes: PregnancyEpisode[],
  lab: Record<string, unknown>,
) {
  if (episode.details.status !== "current") return false;
  if ((lab.results as { autoRead?: unknown } | null | undefined)?.autoRead !== true) return false;
  if ((lab.results as { dateKind?: unknown } | null | undefined)?.dateKind === "upload") return false;
  if (allEpisodes.some((item) => item.records.some((link) => link.kind === "lab" && String(link.id) === String(lab.id)))) return false;
  const start = String(episode.details.startDate || episode.details.lmp || "").slice(0, 10);
  const date = String(lab.date || "").slice(0, 10);
  return !start || (Boolean(date) && date >= start);
}

export function episodeRecords(
  episode: PregnancyEpisode,
  appointments: Record<string, unknown>[],
  visits: Record<string, unknown>[],
  labs: Record<string, unknown>[],
  allEpisodes: PregnancyEpisode[] = [],
) {
  const selected = (kind: string, id: unknown) =>
    episode.records.some(
      (link) => link.kind === kind && String(link.id) === String(id),
    );
  const episodeVisits = visits.filter(
    (visit) =>
      selected("visit", visit.id) ||
      selected("appointment", visit.appointmentId),
  );
  const episodeAppointments = appointments.filter(
    (appointment) =>
      selected("appointment", appointment.id) ||
      episodeVisits.some(
        (visit) => String(visit.appointmentId) === String(appointment.id),
      ),
  );
  return {
    appointments: episodeAppointments,
    visits: episodeVisits,
    labs: labs.filter(
      (lab) => selected("lab", lab.id) || unlinkedCurrentLab(episode, allEpisodes, lab),
    ),
  };
}

export function suggestedEpisode(
  patient: Record<string, unknown>,
  episodes: PregnancyEpisode[],
): PregnancyEpisodeDetails {
  const pregnancy = historyRecord(
    historyRecord(historyRecord(patient.history).onboarding).pregnancies,
  );
  const total = Number(pregnancy.total);
  const number = Math.max(
    1,
    ...episodes.map((episode) => episode.details.number + 1),
    Number.isInteger(total) && total > 0 && total <= 50 ? total : 1,
  );
  const current = !episodes.some(
    (episode) => episode.details.status === "current",
  );
  const lmp = current && validDate(patient.lmp) ? String(patient.lmp) : null;
  return {
    number,
    status: current ? "current" : "past",
    lmp,
    dueDate: null,
    startDate: null,
    endDate: null,
    datingBasis: lmp ? "LMP" : "Not recorded",
    outcome: "Not recorded",
    deliveryMode: "Not recorded",
    conceptionMethod: "",
    notes: "",
  };
}

export function pregnancyBaseline(
  patient: Record<string, unknown>,
  today = indiaToday(),
  records: Record<string, unknown>[] = [],
) {
  const history = historyRecord(patient.history),
    health = historyRecord(historyRecord(history.onboarding).health);
  const bloodGroup = historyText(
    historyRecord(history.obstetric).bloodGroup || patient.bloodGroup,
  );
  const allergies = historyText(history.allergies ?? health.allergies);
  const medical = historyText(history.medical ?? health.conditions);
  return {
    age: patientAge(patient, today, records),
    bloodGroup,
    allergies,
    medical,
    medicalRecorded: hasHistoryValue(history.medical ?? health.conditions),
  };
}
