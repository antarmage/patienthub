import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { MeasurementTrend } from "@/components/MeasurementTrend";
import { presentPatientRisk } from "@/lib/riskPresentation";
import { usePregnancyFollowUps } from "@/hooks/use-pregnancy-follow-ups";
import { pregnancyFollowUpLabel } from "@/lib/pregnancyFollowUps";
import {
  bpReference,
  pregnancyWeightReference,
  pregnancyHemoglobinReference,
} from "@/lib/pregnancyGraphReferences";
import { PatientVisitTimeline } from "@/components/PatientVisitTimeline";
import {
  episodeRecords,
  indiaToday,
  pregnancyBaseline,
  pregnancyGestation,
} from "@/lib/pregnancyOverview";
import {
  assignPregnancyPreparationTask,
  detectPregnancyEpisodes,
  fetchPregnancyEpisodes,
  fetchPregnancyMeasurementLogs,
} from "@/services/pregnancyOverviewApi";
import { historyRecord, historyText } from "@/lib/receptionPatientHistory";
import { appointmentLabel, visitTrail } from "@/lib/visitTrail";
import { summaryTrends, type SummaryLab } from "@/lib/patientSummary";
import {
  PregnancyPreVisit,
  type PregnancyPreVisitInvestigation,
  type PregnancyPreVisitMedication,
} from "@/components/pregnancy-overview/PregnancyPreVisit";
import { NoRecordMatching } from "@/components/pregnancy-overview/NoRecordMatching";
import {
  PregnancyEpisodeSelector,
  PregnancyCheckIn,
  PregnancyDateTrail,
} from "@/components/pregnancy-overview/PregnancySections";
import type {
  PregnancyEpisodeDetails,
} from "../../../../lib/db/src/pregnancy-episodes";

const dateLabel = (value: string | null) => value || "Not recorded";
const card =
  "min-w-0 rounded-2xl border border-saivie-border bg-white p-4 sm:p-5";
function MeasurementGraphs({
  trends,
  details,
}: {
  trends: ReturnType<typeof summaryTrends>;
  details?: PregnancyEpisodeDetails;
}) {
  return (
    <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <MeasurementTrend
        title="Blood pressure"
        unit="mmHg"
        points={trends.bp}
        paired
        reference={details ? bpReference : undefined}
      />
      <MeasurementTrend
        title="Weight"
        unit="kg"
        points={trends.weight}
        reference={details ? pregnancyWeightReference(details, trends.weight) : undefined}
      />
      <MeasurementTrend
        title="Hemoglobin"
        unit="g/dL"
        points={trends.hb}
        reference={details ? pregnancyHemoglobinReference(details) : undefined}
      />
      <MeasurementTrend
        title="Pulse"
        unit="bpm"
        points={trends.pulse}
        referenceNote={
          details
            ? "No universal pregnancy pulse target is plotted; symptoms, activity and clinical context affect interpretation."
            : undefined
        }
      />
      <MeasurementTrend
        title="Fetal heart rate"
        unit="bpm"
        points={trends.fetalHeart}
        referenceNote={
          details
            ? "No antenatal ideal line: labour CTG baseline ranges are not applied to isolated antenatal fetal heart readings."
            : undefined
        }
      />
      <MeasurementTrend
        title="Fundal height"
        unit="cm"
        points={trends.fundalHeight}
        referenceNote={
          details
            ? "No universal ideal line: fundal height needs an appropriate fetal growth chart. NICE NG201 recommends plotting singleton measurements after 24 weeks, not a guessed week = cm target."
            : undefined
        }
      />
      {trends.sugar.length ? (
        trends.sugar.map((series) => (
          <MeasurementTrend
            key={`${series.name}:${series.unit}`}
            title={series.name}
            unit={series.unit}
            points={series.points}
            referenceNote={
              details
                ? "No generic glucose target is applied. Fasting, random, post-meal and OGTT results require distinct test context; diagnostic cutoffs are not treatment targets."
                : undefined
            }
          />
        ))
      ) : (
        <MeasurementTrend
          title="Blood sugar"
          unit="Test-specific units"
          points={[]}
        />
      )}
    </div>
  );
}
export function PregnancyOverview({
  patient,
  appointments,
  visits,
  labs,
  medications,
  documents = [],
  canEdit = false,
  recordsReady,
  onProfile,
  onConsultation,
  onVitals,
  onViewHistory,
}: {
  patient: Record<string, unknown> & { id: number };
  appointments: Record<string, unknown>[];
  visits: Record<string, unknown>[];
  labs: Record<string, unknown>[];
  medications?: PregnancyPreVisitMedication[];
  documents?: Record<string, unknown>[];
  canEdit?: boolean;
  recordsReady: boolean;
  onProfile?: () => void;
  onConsultation?: () => void;
  onVitals?: () => void;
  onViewHistory?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showAllTrail, setShowAllTrail] = useState(false);
  const [showOverallMeasurements, setShowOverallMeasurements] = useState(false);
  const [assignmentResult, setAssignmentResult] = useState("");
  const queryClient = useQueryClient();
  const detectionAttempted = useRef(false);
  const detection = useMutation({
    mutationFn: async () => detectPregnancyEpisodes(patient.id),
    onSuccess: (result) =>
      queryClient.setQueryData(
        ["/api/patients", patient.id, "pregnancy-episodes"],
        result.episodes,
      ),
  });
  const assignToReception = useMutation({
    mutationFn: async (task: string) =>
      assignPregnancyPreparationTask({
        patientId: patient.id,
        patientName: patient.name,
        phone: patient.phone,
        task,
        today: indiaToday(),
      }),
    onSuccess: () => setAssignmentResult("Assigned to reception."),
  });
  const measurementLogs = useQuery({
    queryKey: ["pregnancy-overall-measurement-logs", patient.id],
    enabled: showOverallMeasurements,
    queryFn: async ({ signal }) =>
      fetchPregnancyMeasurementLogs(patient.id, signal),
    retry: false,
    gcTime: 0,
    refetchInterval: 30_000,
  });
  const query = useQuery({
    queryKey: ["/api/patients", patient.id, "pregnancy-episodes"],
    queryFn: async ({ signal }) => fetchPregnancyEpisodes(patient.id, signal),
    retry: false,
    gcTime: 0,
    refetchInterval: 30_000,
  });
  useEffect(() => {
    if (
      canEdit &&
      query.isSuccess &&
      query.data.length === 0 &&
      !detectionAttempted.current
    ) {
      detectionAttempted.current = true;
      detection.mutate();
    }
  }, [canEdit, query.isSuccess, query.data, detection.mutate]);
  const followUpQuery = usePregnancyFollowUps(
    [patient.id],
    canEdit,
    query.isSuccess &&
      query.data.some((episode) => episode.details.status === "current") &&
      recordsReady,
  );
  if (query.isPending)
    return (
      <p role="status" className={card}>
        Loading saved pregnancy episodes...
      </p>
    );
  if (query.isError)
    return (
      <div role="alert" className={card}>
        {query.error.message}{" "}
        <Button variant="link" onClick={() => void query.refetch()}>
          Retry pregnancy episodes
        </Button>
      </div>
    );
  const episodes = query.data;
  const selected =
    episodes.find((episode) => episode.id === selectedId) ||
    episodes.find((episode) => episode.details.status === "current") ||
    episodes[0];
  const today = indiaToday();
  const context = selected
    ? episodeRecords(selected, appointments, visits, labs)
    : { appointments: [], visits: [], labs: [] };
  const gestation = selected
    ? pregnancyGestation(selected.details, today)
    : null;
  const baseline = pregnancyBaseline(patient, today, [
    ...visits,
    ...appointments,
  ]);
  const history = historyRecord(patient.history),
    historyOnboarding = historyRecord(history.onboarding),
    pregnancy = historyRecord(historyOnboarding.pregnancies),
    lifestyle = historyRecord(historyOnboarding.lifestyle),
    gyn = historyRecord(historyOnboarding.gyn),
    health = historyRecord(historyOnboarding.health),
    obstetric = historyRecord(history.obstetric);
  const obstetricGravida = historyText(obstetric.gravida);
  const obstetricParity = historyText(obstetric.parity);
  const pregnancyParity = [
    historyText(pregnancy.vaginal) ? `Vaginal ${historyText(pregnancy.vaginal)}` : "",
    historyText(pregnancy.cesarean) ? `C-section ${historyText(pregnancy.cesarean)}` : "",
  ].filter(Boolean).join(", ");
  const gravidaParity = obstetricGravida
    ? `${obstetricGravida}${obstetricParity ? ` · Parity ${obstetricParity}` : pregnancyParity ? ` · ${pregnancyParity}` : ""}`
    : historyText(pregnancy.total)
      ? `Gravida ${historyText(pregnancy.total)}${obstetricParity ? ` · Parity ${obstetricParity}` : pregnancyParity ? ` · ${pregnancyParity}` : ""}`
      : "Not recorded";
  const relationship = historyText(lifestyle.relationship);
  const cycleLength =
    historyText(
      patient.cycleLength || historyRecord(historyOnboarding.cycle).cycleLength,
    ) || "Not recorded";
  const marriedSince = historyText(obstetric.marriedSince)
    || historyText(lifestyle.marriedSince)
    || historyText(history.marriedSince)
    || "Not recorded";
  const contraception = historyText(patient.contraception)
    || historyText(gyn.birthControl)
    || "Not recorded";
  const medicalHistory = historyText(history.medical)
    || historyText(health.conditions)
    || historyText(health.medicalDetails)
    || "Not recorded";
  const surgicalHistory = historyText(history.surgical)
    || historyText(historyOnboarding.surgeries)
    || historyText(health.surgeries)
    || historyText(obstetric.surgicalHistory)
    || "Not recorded";
  const risk = historyRecord(presentPatientRisk(patient.riskScore));
  const current = selected?.details.status === "current";
  const followUp = followUpQuery.data?.[String(patient.id)];
  const todayAppointments = context.appointments.filter(
    (appointment) =>
      appointment.date === today &&
      !["cancelled", "canceled"].includes(
        String(appointment.status).toLowerCase(),
      ),
  );
  const todayVisits = context.visits
    .filter((visit) => visit.date === today)
    .sort((a, b) => Number(b.id) - Number(a.id));
  const checkInVisit = todayVisits[0];
  const appointmentComplaint = historyText(todayAppointments[0]?.chiefComplaint)
    || historyText(todayAppointments[0]?.reason)
    || "";
  const chiefComplaint = appointmentComplaint
    || historyText(checkInVisit?.chiefComplaint)
    || historyText(checkInVisit?.subjective)
    || historyText(historyOnboarding.chiefComplaint)
    || "Not recorded";
  const checkInAppointment = checkInVisit
    ? todayAppointments.find(
        (appointment) =>
          String(appointment.id) === String(checkInVisit.appointmentId),
      )
    : [...todayAppointments].sort(
        (a, b) =>
          String(b.time).localeCompare(String(a.time)) ||
          Number(b.id) - Number(a.id),
      )[0];
  const measured = {
    ...historyRecord(checkInAppointment?.vitals),
    ...historyRecord(checkInVisit?.vitals),
  };
  const todayLabs = context.labs.filter((lab) => lab.date === today);
  const hb = todayLabs.find(
    (lab) =>
      /^(hb|haemoglobin|hemoglobin)$/i.test(String(lab.testName).trim()) &&
      /^g\/dl$/i.test(String(lab.unit).trim()),
  );
  const sugar = todayLabs.filter((lab) =>
    /\b(glucose|sugar|fbs|rbs|ppbs|ogtt|gtt|hba1c)\b/i.test(
      String(lab.testName),
    ),
  );
  const upcoming = context.appointments
    .filter((appointment) =>
      appointmentLabel(appointment, today).startsWith("Upcoming booking"),
    )
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const last = context.appointments
    .filter(
      (appointment) =>
        appointmentLabel(appointment, today) === "Completed appointment" &&
        String(appointment.date) <= today,
    )
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  const preVisitAppointment = todayAppointments[0] || upcoming[0];
  const missing: { label: string; action?: () => void; button?: string }[] = [];
  if (baseline.age === null)
    missing.push({
      label: "Patient date of birth / age",
      action: canEdit ? () => assignToReception.mutate("Patient date of birth / age") : undefined,
      button: "Assign to reception",
    });
  if (!baseline.bloodGroup || !baseline.allergies)
    missing.push({
      label: "Blood group / allergies",
      action: canEdit ? () => assignToReception.mutate("Blood group / allergies") : undefined,
      button: "Assign to reception",
    });
  if (!baseline.medicalRecorded)
    missing.push({
      label: "Medical history (including an explicit none, if assessed)",
      action: canEdit ? () => assignToReception.mutate("Medical history") : undefined,
      button: "Assign to reception",
    });
  if (!selected)
    missing.push({
      label: "Establish a saved pregnancy episode",
      action: canEdit ? () => assignToReception.mutate("Establish pregnancy episode") : undefined,
      button: "Assign to reception",
    });
  if (selected && !gestation && current)
    missing.push({
      label: "Pregnancy dating: confirmed LMP or clinically established EDD",
      action: canEdit ? () => assignToReception.mutate("Pregnancy dating / LMP / EDD") : undefined,
      button: "Assign to reception",
    });
  if (selected && !context.appointments.length && !context.visits.length)
    missing.push({
      label:
        "Associate this pregnancy with its appointments / consultation records",
      action: canEdit ? () => assignToReception.mutate("Associate pregnancy with appointments and consultation records") : undefined,
      button: "Assign to reception",
    });
  if (
    current &&
    ["bp", "pulse", "weight", "spo2"].some((key) => !historyText(measured[key]))
  )
    missing.push({
      label: "Today's vitals (BP, pulse, weight, SpO2)",
      action: canEdit ? () => assignToReception.mutate("Today's vitals: BP, pulse, weight, SpO2") : undefined,
      button: "Assign to reception",
    });
  for (const episode of episodes.filter(
    (episode) =>
      episode.details.status === "past" &&
      (episode.details.outcome === "Not recorded" || !episode.details.endDate),
  )) {
    missing.push({
      label: `Pregnancy ${episode.details.number}: outcome / end date not recorded`,
      action: canEdit ? () => assignToReception.mutate(`Pregnancy ${episode.details.number}: outcome / end date`) : undefined,
      button: "Assign to reception",
    });
  }
  const reportedTotal = Number(pregnancy.total);
  if (Number.isInteger(reportedTotal) && reportedTotal > episodes.length)
    missing.push({
      label: `Patient reported ${reportedTotal} pregnancies; ${episodes.length} episode records saved. Confirm the earlier history.`,
      action: canEdit ? () => assignToReception.mutate("Confirm earlier obstetric / pregnancy history") : undefined,
      button: "Assign to reception",
    });
  const points = visitTrail(context.visits, context.appointments).map(
    (record) => ({
      id: Number(record.id),
      date: record.date,
      vitals: record.vitals,
      source: record.appointmentOnly
        ? "Appointment"
        : record.appointment
          ? "Consultation / appointment"
          : "Saved consultation",
    }),
  );
  const summaryLabs = (results: Record<string, unknown>[]): SummaryLab[] =>
    results.map((lab) => ({
      testName: String(lab.testName),
      date: String(lab.date),
      value: typeof lab.value === "number" ? lab.value : null,
      unit: typeof lab.unit === "string" ? lab.unit : null,
    }));
  const trends = summaryTrends(points, [], [], summaryLabs(context.labs));
  const overallPoints = visitTrail(visits, appointments).map((record) => ({
    id: Number(record.id),
    date: record.date,
    vitals: record.vitals,
    source: record.appointmentOnly
      ? "Appointment"
      : record.appointment
        ? "Consultation / appointment"
        : "Saved consultation",
  }));
  const overallTrends = summaryTrends(
    overallPoints,
    measurementLogs.data?.bp || [],
    measurementLogs.data?.weight || [],
    summaryLabs(labs),
  );
  const trail = visitTrail(
    showAllTrail ? visits : context.visits,
    showAllTrail ? appointments : context.appointments,
    showAllTrail ? documents : [],
  );
  const readiness = Math.max(20, 100 - missing.length * 12);
  const priorityItems = missing.slice(0, 4);
  const patientLmp = typeof patient.lmp === "string" ? patient.lmp : "";
  const episodeLmp = selected?.details.lmp || "";
  const preVisitLmp = episodeLmp || patientLmp;
  const reportedMedicationHistory =
    historyText(history.drug) || historyText(health.medications) || "";
  const preVisitInvestigations: PregnancyPreVisitInvestigation[] = [
    ...context.labs,
  ]
    .sort((a, b) =>
      String(b.date || "").localeCompare(String(a.date || "")),
    )
    .slice(0, 6)
    .map((lab, index) => {
      const resultDetails = historyRecord(lab.results);
      const rawValue =
        typeof resultDetails.rawValue === "string" &&
        resultDetails.rawValue.trim()
          ? resultDetails.rawValue.trim()
          : typeof lab.value === "number" || typeof lab.value === "string"
            ? String(lab.value)
            : "";
      const unit = typeof lab.unit === "string" ? lab.unit.trim() : "";
      return {
        id: String(lab.id ?? `${lab.date}:${lab.testName}:${index}`),
        testName: historyText(lab.testName) || "Investigation",
        date: historyText(lab.date),
        value: [rawValue, unit].filter(Boolean).join(" ") || "See report",
        status:
          historyText(lab.status) ||
          historyText(resultDetails.status) ||
          historyText(resultDetails.flag) ||
          undefined,
        referenceRange:
          historyText(resultDetails.referenceRange) ||
          historyText(lab.referenceRange) ||
          undefined,
      };
    });
  const checkInItems = [
    typeof patient.dob === "string" && patient.dob.trim()
      ? ""
      : "Date of birth",
    baseline.bloodGroup ? "" : "Blood group",
    baseline.allergies ? "" : "Allergies",
    reportedMedicationHistory || medications?.length ? "" : "Current medicines",
  ].filter(Boolean);
  const intakeFields = [
    {
      label: "Gravida / parity",
      value: gravidaParity,
      description: historyText(pregnancy.total)
        ? `${historyText(pregnancy.total)} pregnancies reported`
        : "Confirm prior pregnancies and outcomes",
    },
    {
      label: "Married since",
      value: marriedSince,
      description: relationship
        ? `Relationship status recorded as ${relationship}`
        : "Confirm only when clinically relevant",
    },
    {
      label: "Method of contraception",
      value: contraception,
      description: "Before this pregnancy",
    },
    {
      label: "Conception method",
      value: selected?.details.conceptionMethod || "Not recorded",
      description: "Confirm if clinically relevant",
    },
    {
      label: "Chief complaint",
      value: chiefComplaint,
      description: appointmentComplaint
        ? "From appointment reason · confirm in the patient's own words"
        : chiefComplaint === "Not recorded"
          ? "Confirm the concern in the patient's own words"
          : "From saved intake or consultation · confirm with the patient",
    },
    {
      label: "Past medical history",
      value: medicalHistory,
      description: "Include an explicit “none” if assessed",
    },
    {
      label: "Past surgical history",
      value: surgicalHistory,
      description: "Include obstetric and abdominal surgery",
    },
  ];
  const confirmFields = [
    {
      label: "Age / date of birth",
      value: baseline.age === null ? "Not recorded" : `${baseline.age} years`,
    },
    {
      label: "Parity / prior outcome",
      value: obstetricParity || pregnancyParity || "Not recorded",
    },
    {
      label: "Blood group / Rh",
      value: baseline.bloodGroup || "Not recorded",
    },
    {
      label: "Allergies & medicines",
      value: [
        baseline.allergies || "Allergies not recorded",
        reportedMedicationHistory || "Medicines not recorded",
      ].join(" · "),
    },
  ];
  const datingExplanation = gestation
    ? "Confirm the dating basis, cycle regularity and any prior scan before relying on this estimate."
    : "LMP alone may not establish gestational age. Confirm date certainty, cycle regularity, contraception and any prior scan before dating.";
  return (
    <div className="space-y-4" data-testid="pregnancy-overview">
      {detection.isPending && (
        <p role="status" className={card}>
          Establishing pregnancy episodes from saved history and matching
          clearly supported records...
        </p>
      )}
      {detection.isError && (
        <p role="alert" className={card}>
          {detection.error.message}
          <Button variant="link" onClick={() => detection.mutate()}>
            Retry automatic pregnancy detection
          </Button>
        </p>
      )}
      {detection.isSuccess && (
        <p role="status" className={card}>
          {detection.data.message}
        </p>
      )}
      {assignmentResult && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {assignmentResult}
        </p>
      )}
      {assignToReception.isError && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Could not assign the task to reception: {assignToReception.error.message}
        </p>
      )}
      {(current || !selected) && (
        <PregnancyPreVisit
          patientName={historyText(patient.name)}
          today={today}
          arrivalLabel={
            preVisitAppointment?.date === today && preVisitAppointment.time
              ? `Appointment · ${String(preVisitAppointment.time)}`
              : undefined
          }
          missingCount={missing.length}
          readiness={readiness}
          pending={assignToReception.isPending}
          canAssign={canEdit}
          dating={{
            hasEpisode: !!selected,
            lmp: preVisitLmp,
            cycleLength,
            lmpSource: episodeLmp
              ? "Saved episode · confirm at consultation"
              : patientLmp
                ? "Patient-entered · not yet validated"
                : "No recorded date",
            pog: gestation
              ? `${gestation.weeks}w ${gestation.days}d · trimester ${gestation.trimester}`
              : "Not calculated",
            edd: gestation?.dueDate || "Not recorded",
            explanation: datingExplanation,
          }}
          intakeFields={intakeFields}
          confirmFields={confirmFields}
          checkInItems={checkInItems}
          priorityItems={priorityItems}
          investigations={preVisitInvestigations}
          investigationsReady={recordsReady}
          medications={medications || []}
          medicationRecordsAvailable={medications !== undefined}
          reportedMedicationHistory={reportedMedicationHistory}
          visitContext={{
            appointmentDate: preVisitAppointment
              ? String(preVisitAppointment.date || "")
              : "",
            appointmentTime: preVisitAppointment
              ? String(preVisitAppointment.time || "")
              : "",
            visitType: historyText(
              preVisitAppointment?.type || preVisitAppointment?.visitType || preVisitAppointment?.reason,
            ) || "Not recorded",
            lastVisit: last?.date ? String(last.date) : "None on record",
          }}
          onAssign={(item) => item.action?.()}
          onSendCheckIn={() =>
            assignToReception.mutate(
              `Collect pre-visit details: ${checkInItems.join(", ")}`,
            )
          }
          onConsultation={onConsultation}
          onViewHistory={onViewHistory}
          onOpenIntake={onProfile}
        />
      )}
      <PregnancyEpisodeSelector
        episodes={episodes}
        selectedId={selected?.id ?? null}
        onSelect={(id) => {
          setSelectedId(id);
          setShowAllTrail(false);
        }}
      />
      {!canEdit && (
        <p className="text-xs text-muted-foreground">
          Pregnancy episodes are read-only here. Patient intake and reception
          tasks provide the source details for clinician review.
        </p>
      )}
      {!canEdit && !selected && (
        <p className="text-xs">
          No pregnancy episode has been established. Reception can review
          patient-provided details; no episode is inferred here.
        </p>
      )}
      {!recordsReady && (
        <p role="status" className="text-xs">
          Record sources are loading or unavailable. The displayed history may
          be incomplete until those sources are available.
        </p>
      )}
      {current && (
        <section className={card} aria-label="Saved pregnancy follow-up">
          <h3 className="text-sm font-semibold">Next pregnancy follow-up</h3>
          {!recordsReady && (
            <p role="status" className="text-xs">
              Record sources are unavailable; automatic follow-up
              synchronization is paused.
            </p>
          )}
          {followUpQuery.isPending && recordsReady && (
            <p role="status" className="text-xs">
              Loading saved follow-up...
            </p>
          )}
          {followUpQuery.isError && (
            <p role="alert" className="text-xs">
              {followUpQuery.error.message}{" "}
              <Button
                variant="link"
                onClick={() => void followUpQuery.refetch()}
              >
                Retry follow-up
              </Button>
            </p>
          )}
          {followUp?.episodeId === selected.id && (
            <>
              <p className="mt-2 font-semibold">
                {followUp.date || "Timing needs clinician review"}
                {followUp.date && followUp.date < today ? " · Overdue" : ""}
              </p>
              <p className="text-xs">
                {pregnancyFollowUpLabel(followUp.source)}
              </p>
              <p className="mt-1 text-xs">{followUp.reason}</p>
            </>
          )}
          {followUpQuery.isSuccess && !followUp && (
            <p className="text-xs">
              No saved plan. Ask the doctor to review follow-up timing.
            </p>
          )}
          <p className="mt-2 text-xs">
            Booked appointments remain separate below. A milestone plan is not
            an appointment or a test/vaccine order.
          </p>
        </section>
      )}
      {selected && !current && (
        <section className={card}>
          <div className="flex flex-wrap justify-between gap-4">
            <div>
              <p className="text-xs">
                {current ? "Gestation" : "Gestation at pregnancy end"} ·{" "}
                {selected.details.datingBasis}
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold">
                {gestation
                  ? `${gestation.weeks}w ${gestation.days}d`
                  : "Dating not available"}
              </p>
              <p className="mt-1 text-sm">
                {gestation
                  ? `Trimester ${gestation.trimester} · EDD ${gestation.dueDate}`
                  : "Confirm the dating basis; no gestational age is assumed."}
              </p>
              {gestation && (
                <p className="mt-1 text-xs">
                  As of {gestation.asOf}
                  {!current ? " (recorded pregnancy end)" : ""}
                </p>
              )}
              <p className="mt-1 text-xs">
                LMP {dateLabel(selected.details.lmp)} · How conceived:{" "}
                {selected.details.conceptionMethod || "Not recorded"}
              </p>
            </div>
          </div>
          {gestation && (
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs">
                <span>Trimester 1</span>
                <span>Trimester 2</span>
                <span>Trimester 3</span>
              </div>
              <progress
                aria-label="Pregnancy gestation in weeks"
                max={40}
                value={Math.min(40, gestation.weeks + gestation.days / 7)}
                className="h-3 w-full"
              />
              <div className="flex justify-between text-xs">
                <span>Week 0</span>
                <span>14</span>
                <span>28</span>
                <span>40</span>
              </div>
            </div>
          )}
          {!current && (
            <p className="mt-3 text-sm">
              Outcome: {selected.details.outcome} · Delivery mode:{" "}
              {selected.details.deliveryMode} · End date:{" "}
              {dateLabel(selected.details.endDate)}
            </p>
          )}
          {selected.details.notes && (
            <p className="mt-3 whitespace-pre-wrap text-sm">
              {selected.details.notes}
            </p>
          )}
        </section>
      )}
      {current && (
        <PregnancyCheckIn
          today={today}
          recordsReady={recordsReady}
          measured={measured}
          hb={hb}
          sugar={sugar}
          checkInVisit={checkInVisit}
          checkInAppointment={checkInAppointment}
          onVitals={onVitals}
          historyText={historyText}
        />
      )}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-lg font-semibold">
            Measurement trends
          </h3>
          <div
            role="group"
            aria-label="Measurement scope"
            className="flex flex-wrap gap-2"
          >
            <Button
              variant={showOverallMeasurements ? "outline" : "default"}
              aria-pressed={!showOverallMeasurements}
              onClick={() => setShowOverallMeasurements(false)}
            >
              Selected pregnancy
            </Button>
            <Button
              variant={showOverallMeasurements ? "default" : "outline"}
              aria-pressed={showOverallMeasurements}
              onClick={() => setShowOverallMeasurements(true)}
            >
              Overall patient history
            </Button>
          </div>
        </div>
        {showOverallMeasurements ? (
          <div data-testid="overall-measurements">
            <p className="mt-3 text-sm font-semibold">
              All patient records · not pregnancy-specific
            </p>
            <p className="mt-1 text-xs">
              Includes earlier pregnancies, unassigned records and standalone
              BP/weight logs. These readings are not attributed to the selected
              pregnancy or today's check-in.
            </p>
            {!recordsReady && (
              <p role="status" className="mt-3 text-xs">
                Appointment, consultation or lab sources are incomplete; graphs
                may be incomplete.
              </p>
            )}
            {measurementLogs.isPending && (
              <p role="status" className="mt-3 text-xs">
                Loading standalone BP and weight logs...
              </p>
            )}
            {measurementLogs.isError && (
              <p role="alert" className="mt-3 text-xs">
                {measurementLogs.error.message} Standalone BP/weight logs are
                unavailable; graphs are incomplete.
                <Button
                  variant="link"
                  onClick={() => void measurementLogs.refetch()}
                >
                  Retry measurement logs
                </Button>
              </p>
            )}
            <MeasurementGraphs trends={overallTrends} />
          </div>
        ) : selected ? (
          <div data-testid="episode-measurements">
            <h3 className="font-serif text-lg font-semibold">
              Linked measurements · Pregnancy {selected.details.number}
            </h3>
            <p className="mt-1 text-xs">
              No linked readings means no measurement is assumed. Only
              explicitly assigned records appear here.
            </p>
            <MeasurementGraphs trends={trends} details={selected?.details} />
          </div>
        ) : (
          <p className="mt-3 text-sm">
            Save a pregnancy episode and link its records to see
            pregnancy-specific trends. Existing graphs are available in Overall
            patient history.
          </p>
        )}
      </section>
      {current && !!risk.level && (
        <section className={card}>
          <h3 className="font-semibold text-sm">
            Previously recorded risk assessment: {historyText(risk.level)}
          </h3>
          <p className="mt-1 text-xs">
            This patient-level assessment is not linked to a saved pregnancy
            episode. Review its evidence with the clinician; missing data alone
            does not establish clinical risk.
          </p>
          {Array.isArray(risk.factors) &&
            risk.factors.map((factor, index) => (
              <p key={index} className="mt-2 text-xs">
                {historyText(historyRecord(factor).factor)}:{" "}
                {historyText(historyRecord(factor).detail)}
              </p>
            ))}
        </section>
      )}
      <PregnancyDateTrail
        showAllTrail={showAllTrail}
        onToggle={() => setShowAllTrail((value) => !value)}
        recordsReady={recordsReady}
        selectedNumber={selected?.details.number}
        timeline={
          recordsReady && trail.length === 0 ? (
            <NoRecordMatching
              title={
                showAllTrail
                  ? "No patient records to display"
                  : selected
                    ? `No records match Pregnancy ${selected.details.number}`
                    : "No patient records to display"
              }
              description={
                showAllTrail
                  ? "There are no appointments, consultation notes or reports available in this date trail."
                  : "No appointments or consultation notes are explicitly linked to this pregnancy. Unassigned records remain in All patient dates and are not attributed automatically."
              }
              actionItems={missing}
              pending={assignToReception.isPending}
            />
          ) : (
            <PatientVisitTimeline
              onNewRecord={onConsultation}
              pregnancy
              key={`${patient.id}:${selected?.id}:${showAllTrail}`}
              visits={trail}
              patient={{
                ...patient,
                lmp: showAllTrail ? null : selected?.details.lmp || null,
              }}
            />
          )
        }
      />
    </div>
  );
}
