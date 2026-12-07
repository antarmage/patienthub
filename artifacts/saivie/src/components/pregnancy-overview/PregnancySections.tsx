import React from "react";
import { Button } from "@/components/ui/button";
import { MeasurementTrend } from "@/components/MeasurementTrend";
import { RecordScenarioIllustration } from "@/components/RecordScenarioIllustration";
import { PatientVisitTimeline } from "@/components/PatientVisitTimeline";
import type { SummaryLab } from "@/lib/patientSummary";

export const pregnancyCard =
  "min-w-0 rounded-2xl border border-saivie-border bg-saivie-ivory p-4 sm:p-5";

export function PregnancyEpisodeSelector({
  episodes,
  selectedId,
  onSelect,
}: {
  episodes: { id: number; details: { number: number; status: string; lmp: string | null; startDate: string | null; endDate: string | null; outcome: string } }[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const dateLabel = (value: string | null) => value || "Not recorded";
  return (
    <div className="flex flex-wrap items-stretch gap-2" role="group" aria-label="Pregnancy episodes">
      {episodes.map((episode) => (
        <button
          key={episode.id}
          type="button"
          aria-pressed={episode.id === selectedId}
          onClick={() => onSelect(episode.id)}
          className={`${pregnancyCard} !p-3 text-left text-xs ${episode.id === selectedId ? "border-2 border-saivie-teal font-semibold" : ""}`}
        >
          <span className="block">
            Pregnancy {episode.details.number} · {episode.details.status === "current" ? "Current" : "Past"}
          </span>
          <span className="mt-1 block font-normal">
            {episode.details.status === "current"
              ? `LMP ${dateLabel(episode.details.lmp)}`
              : `${dateLabel(episode.details.startDate || episode.details.lmp)} to ${dateLabel(episode.details.endDate)} · ${episode.details.outcome}`}
          </span>
        </button>
      ))}
    </div>
  );
}

export function PregnancyClinicalSummary({
  gravidaParity,
  lmp,
  edd,
  pog,
  relationship,
  marriedSince,
  contraception,
  chiefComplaint,
  medicalHistory,
  surgicalHistory,
}: {
  gravidaParity: string;
  lmp: string;
  edd: string;
  pog: string;
  relationship: string;
  marriedSince: string;
  contraception: string;
  chiefComplaint: string;
  medicalHistory: string;
  surgicalHistory: string;
}) {
  const fields = [
    ["Gravida / parity", gravidaParity],
    ["LMP", lmp],
    ["EDD", edd],
    ["POG", pog],
    ["Married since", relationship === "Married" && marriedSince !== "Not recorded" ? marriedSince : relationship || "Not recorded"],
    ["Method of contraception", contraception],
    ["Chief complaint", chiefComplaint],
    ["Past medical history", medicalHistory],
    ["Surgical history", surgicalHistory],
  ];
  return (
    <section className={pregnancyCard} aria-label="Pregnancy clinical summary">
      <h3 className="font-serif text-lg font-semibold">Pregnancy clinical summary</h3>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 whitespace-pre-wrap font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PregnancyCheckIn({
  today,
  recordsReady,
  measured,
  hb,
  sugar,
  checkInVisit,
  checkInAppointment,
  onVitals,
  historyText,
}: {
  today: string;
  recordsReady: boolean;
  measured: Record<string, unknown>;
  hb: Record<string, unknown> | undefined;
  sugar: Record<string, unknown>[];
  checkInVisit: Record<string, unknown> | undefined;
  checkInAppointment: Record<string, unknown> | undefined;
  onVitals?: () => void;
  historyText: (value: unknown) => string;
}) {
  const fields: [string, unknown, string][] = [
    ["Blood pressure", measured.bp, "mmHg"],
    ["Pulse", measured.pulse, "bpm"],
    ["Weight", measured.weight, "kg"],
    ["SpO2", measured.spo2, "%"],
    ["Hemoglobin", hb?.value ?? measured.hb, "g/dL"],
  ];
  return (
    <section className={pregnancyCard}>
      <h3 className="font-serif text-lg font-semibold">Today's check-in · {today}</h3>
      {recordsReady && ["bp", "pulse", "weight", "spo2"].every((key) => !historyText(measured[key])) &&
        <RecordScenarioIllustration pregnancy scenario="vitals" decorative onAdd={onVitals} actionLabel="Record vital signs" />}
      <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {fields.map(([label, value, unit]) => (
          <div key={label} className="rounded-lg border border-dashed p-3 text-xs">
            <p>{label}</p>
            <p className="mt-2 font-semibold">
              {historyText(value) || "Not recorded"} {historyText(value) ? unit : ""}
            </p>
          </div>
        ))}
        <div className="rounded-lg border border-dashed p-3 text-xs">
          <p>Blood sugar</p>
          {sugar.length ? sugar.map((lab) => (
            <p key={String(lab.id)} className="mt-2">
              {historyText(lab.testName)}: {historyText(lab.value) || "See report"} {historyText(lab.unit) || "(unit not recorded)"}
            </p>
          )) : <p className="mt-2">Not recorded</p>}
        </div>
      </div>
      <p className="mt-3 text-xs">
        Vitals: {checkInVisit ? `latest saved consultation ${String(checkInVisit.id)}` : checkInAppointment ? `appointment ${String(checkInAppointment.id)}` : "no linked encounter today"}.
        {" "}Labs: today's linked results.
      </p>
    </section>
  );
}

export function PregnancyDateTrail({
  showAllTrail,
  onToggle,
  recordsReady,
  timeline,
  selectedNumber,
}: {
  showAllTrail: boolean;
  onToggle: () => void;
  recordsReady: boolean;
  timeline: React.ReactNode;
  selectedNumber?: number;
}) {
  return (
    <section className={pregnancyCard}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-lg font-semibold">
          {showAllTrail ? "All patient dates (including unassigned records)" : selectedNumber ? `Pregnancy ${selectedNumber} date trail` : "Patient date trail"}
        </h3>
        <Button variant="outline" onClick={onToggle}>
          {showAllTrail ? "Show selected pregnancy" : "All patient dates"}
        </Button>
      </div>
      {recordsReady ? timeline : <p className="mt-3 text-sm">Date trail is incomplete until record sources load successfully.</p>}
    </section>
  );
}
