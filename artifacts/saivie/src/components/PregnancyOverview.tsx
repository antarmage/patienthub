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
import { RecordScenarioIllustration } from "@/components/RecordScenarioIllustration";
import { receptionRequest } from "@/lib/authenticatedFetch";
import {
  episodeRecords,
  indiaToday,
  pregnancyBaseline,
  pregnancyGestation,
  readPregnancyEpisodes,
  readMeasurementLogs,
} from "@/lib/pregnancyOverview";
import { historyRecord, historyText } from "@/lib/receptionPatientHistory";
import { appointmentLabel, visitTrail } from "@/lib/visitTrail";
import { summaryTrends, type SummaryLab } from "@/lib/patientSummary";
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
  documents = [],
  canEdit = false,
  recordsReady,
  onProfile,
  onConsultation,
  onVitals,
}: {
  patient: Record<string, unknown> & { id: number };
  appointments: Record<string, unknown>[];
  visits: Record<string, unknown>[];
  labs: Record<string, unknown>[];
  documents?: Record<string, unknown>[];
  canEdit?: boolean;
  recordsReady: boolean;
  onProfile?: () => void;
  onConsultation?: () => void;
  onVitals?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showAllTrail, setShowAllTrail] = useState(false);
  const [showOverallMeasurements, setShowOverallMeasurements] = useState(false);
  const [assignmentResult, setAssignmentResult] = useState("");
  const queryClient = useQueryClient();
  const detectionAttempted = useRef(false);
  const detection = useMutation({
    mutationFn: async () => {
      const response = historyRecord(
        await receptionRequest(
          `/api/patients/${patient.id}/pregnancy-episodes/auto-detect`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
          },
        ),
      );
      if (
        !Number.isInteger(response.created) ||
        !Number.isInteger(response.linked) ||
        typeof response.message !== "string"
      )
        throw new Error(
          "The pregnancy API did not confirm automatic detection.",
        );
      return {
        episodes: readPregnancyEpisodes(response.episodes, patient.id),
        message: response.message,
      };
    },
    onSuccess: (result) =>
      queryClient.setQueryData(
        ["/api/patients", patient.id, "pregnancy-episodes"],
        result.episodes,
      ),
  });
  const assignToReception = useMutation({
    mutationFn: async (task: string) =>
      receptionRequest("/api/follow-up-calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          patientName: historyText(patient.name) || `Patient ${patient.id}`,
          phone: historyText(patient.phone) || null,
          patientType: "Pregnancy",
          consultationDate: indiaToday(),
          plannedDate: indiaToday(),
          status: "pending",
          triggerType: "manual",
          triggerReason: `Pregnancy summary preparation: ${task}`,
          notes: "Assigned by doctor. Complete the patient/reception details before the visit.",
          createdBy: "Doctor",
        }),
      }),
    onSuccess: () => setAssignmentResult("Assigned to reception."),
  });
  const measurementLogs = useQuery({
    queryKey: ["pregnancy-overall-measurement-logs", patient.id],
    enabled: showOverallMeasurements,
    queryFn: async ({ signal }) => {
      const [bp, weight] = await Promise.all([
        receptionRequest(`/api/patients/${patient.id}/bp-logs`, { signal }),
        receptionRequest(`/api/patients/${patient.id}/weight-logs`, { signal }),
      ]);
      return readMeasurementLogs({ bp, weight }, patient.id);
    },
    retry: false,
    gcTime: 0,
    refetchInterval: 30_000,
  });
  const query = useQuery({
    queryKey: ["/api/patients", patient.id, "pregnancy-episodes"],
    queryFn: async ({ signal }) =>
      readPregnancyEpisodes(
        await receptionRequest(
          `/api/patients/${patient.id}/pregnancy-episodes`,
          { signal },
        ),
        patient.id,
      ),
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
  const assignedContexts = episodes.map((episode) =>
    episodeRecords(episode, appointments, visits, labs),
  );
  const unassignedAppointments = appointments.filter(
    (appointment) =>
      !assignedContexts.some((context) =>
        context.appointments.includes(appointment),
      ),
  );
  const unassignedVisits = visits.filter(
    (visit) =>
      !visit.appointmentId &&
      !assignedContexts.some((context) => context.visits.includes(visit)),
  );
  const unassignedLabs = labs.filter(
    (lab) => !assignedContexts.some((context) => context.labs.includes(lab)),
  );
  const unassignedCount =
    unassignedAppointments.length + unassignedVisits.length + unassignedLabs.length;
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
  const chiefComplaint = historyText(todayAppointments[0]?.chiefComplaint)
    || historyText(todayAppointments[0]?.reason)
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
      {current && (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#5534d8] via-[#6258ea] to-[#7367b8] px-5 py-5 text-white shadow-sm sm:px-7 sm:py-6">
          <div className="absolute -right-16 -top-20 h-52 w-52 rounded-full border border-white/10" />
          <div className="absolute -bottom-24 right-28 h-44 w-44 rounded-full border border-white/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="max-w-3xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
                Pre-visit briefing · {today}
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">
                Get clear before {historyText(patient.name) || "the patient"} arrives
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">
                Resolve the missing pregnancy, obstetric and safety details before the consultation. Confirmed clinical facts remain clearly separated from items still to validate.
              </p>
            </div>
            <div className="flex min-w-[180px] items-center gap-4 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-[7px] border-white/20 text-sm font-bold">
                {readiness}%
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">Visit readiness</p>
                <p className="mt-1 text-sm font-semibold">{missing.length ? "Needs preparation" : "Ready for review"}</p>
                <p className="mt-1 text-[10px] text-white/70">{missing.length} details remain</p>
              </div>
            </div>
          </div>
        </section>
      )}
      {current && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,.65fr)]">
          <section className={`${card} overflow-hidden !p-0`}>
            <div className="flex items-center justify-between border-b border-saivie-border px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-saivie-teal">Priority for today</p>
                <h3 className="mt-1 text-base font-semibold">Prepare these before the visit</h3>
              </div>
              <span className="text-xs text-muted-foreground">{priorityItems.length} of {missing.length || 0} ready</span>
            </div>
            {priorityItems.length ? priorityItems.map((item, index) => (
              <div key={item.label} className="flex items-center gap-4 border-b border-saivie-border px-5 py-4 last:border-b-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-saivie-sage text-xs font-bold text-saivie-teal">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-saivie-plum">{item.label}</p>
                </div>
                {item.action && (
                  <Button variant="ghost" size="sm" onClick={item.action} disabled={assignToReception.isPending} className="shrink-0 text-saivie-teal">
                    {assignToReception.isPending ? "Assigning…" : `${item.button || "Review"} →`}
                  </Button>
                )}
              </div>
            )) : (
              <p className="px-5 py-6 text-sm text-saivie-plum">No priority gaps remain in the recorded baseline.</p>
            )}
          </section>
          <aside className="space-y-4">
            <section className={`${card} border-[#ddd7ff]`}>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eceaff] text-[#6258ea]">✦</div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6258ea]">Clinical copilot</p>
                  <h3 className="text-sm font-semibold">Pre-visit guidance</h3>
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-[#eeeafd] bg-[#faf9ff] p-3">
                <p className="text-xs font-semibold">Suggested visit focus</p>
                <p className="mt-1 text-xs leading-5 text-saivie-plum">
                  Confirm pregnancy dating and obstetric history, then establish the baseline risk and due date.
                </p>
              </div>
              <div className="mt-3 space-y-2">
                {[
                  "Was the LMP certain and were cycles regular?",
                  "Any pain, bleeding or change in fetal movement?",
                  "Any prior pregnancy, loss, ectopic or surgery?",
                ].map((question, index) => (
                  <button key={question} type="button" onClick={onConsultation}
                    className="flex w-full items-center gap-2 rounded-lg border border-saivie-border px-3 py-2.5 text-left text-xs text-saivie-plum hover:bg-saivie-surface-muted">
                    <span className="text-[10px] text-[#6258ea]">{index + 1}</span>
                    <span className="flex-1">{question}</span>
                    <span aria-hidden="true">+</span>
                  </button>
                ))}
              </div>
              <Button variant="outline" className="mt-3 w-full" onClick={onConsultation}>Open consultation</Button>
            </section>
            <section className={`${card}`}>
              <h3 className="text-sm font-semibold">Visit context</h3>
              <dl className="mt-3 divide-y divide-saivie-border text-xs">
                <div className="flex justify-between gap-3 py-2"><dt className="text-muted-foreground">Visit type</dt><dd className="font-semibold">Pregnancy consultation</dd></div>
                <div className="flex justify-between gap-3 py-2"><dt className="text-muted-foreground">Recorded LMP</dt><dd className="font-semibold">{dateLabel(selected?.details.lmp || (typeof patient.lmp === "string" ? patient.lmp : null))}</dd></div>
                <div className="flex justify-between gap-3 py-2"><dt className="text-muted-foreground">Last completed</dt><dd className="font-semibold">{last ? String(last.date) : "None recorded"}</dd></div>
              </dl>
            </section>
          </aside>
        </div>
      )}
      {!!episodes.length && unassignedCount > 0 && (
        <div className={card}>
          <p className="text-sm font-semibold">
            {unassignedCount} {unassignedCount === 1 ? "record" : "records"}{" "}
            awaiting episode review
          </p>
          <p className="mt-1 text-xs">
            Unassigned or ambiguous appointments, standalone notes and lab
            results remain in All patient dates / Overall patient history. They
            are not attributed to a pregnancy automatically.
          </p>
          <ul className="mt-3 divide-y divide-saivie-border rounded-lg border border-saivie-border bg-saivie-ivory">
            {unassignedAppointments.map((appointment) => (
              <li key={`appointment-${String(appointment.id)}`} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <span><strong>Appointment</strong> · {String(appointment.date)} · {historyText(appointment.type) || "Pregnancy consultation"}</span>
                <span className="shrink-0 text-muted-foreground">ID {String(appointment.id)}</span>
              </li>
            ))}
            {unassignedVisits.map((visit) => (
              <li key={`visit-${String(visit.id)}`} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <span><strong>Standalone clinical note</strong> · {String(visit.date)} · {historyText(visit.visitType) || "Saved note"}</span>
                <span className="shrink-0 text-muted-foreground">ID {String(visit.id)}</span>
              </li>
            ))}
            {unassignedLabs.map((lab) => (
              <li key={`lab-${String(lab.id)}`} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <span><strong>Lab result</strong> · {String(lab.date)} · {historyText(lab.testName) || "Unspecified test"}</span>
                <span className="shrink-0 text-muted-foreground">ID {String(lab.id)}</span>
              </li>
            ))}
          </ul>
          {canEdit && selected && (
            <Button
              className="mt-2"
              variant="outline"
              disabled={!recordsReady || detection.isPending}
              onClick={() => assignToReception.mutate(`Review and assign ${unassignedCount} pregnancy records`)}
            >
              Assign record review to reception
            </Button>
          )}
        </div>
      )}
      <div
        className="flex flex-wrap items-stretch gap-2"
        role="group"
        aria-label="Pregnancy episodes"
      >
        {episodes.map((episode) => (
          <button
            key={episode.id}
            type="button"
            aria-pressed={episode.id === selected?.id}
            onClick={() => {
              setSelectedId(episode.id);
              setShowAllTrail(false);
            }}
            className={`${card} !p-3 text-left text-xs ${episode.id === selected?.id ? "border-2 border-saivie-teal font-semibold" : ""}`}
          >
            <span className="block">
              Pregnancy {episode.details.number} ·{" "}
              {episode.details.status === "current" ? "Current" : "Past"}
            </span>
            <span className="mt-1 block font-normal">
              {episode.details.status === "current"
                ? `LMP ${dateLabel(episode.details.lmp)}`
                : `${dateLabel(episode.details.startDate || episode.details.lmp)} to ${dateLabel(episode.details.endDate)} · ${episode.details.outcome}`}
            </span>
          </button>
        ))}
      </div>
      {!canEdit && (
        <p className="text-xs text-muted-foreground">
          Pregnancy episodes are read-only here. Patient intake and reception
          tasks provide the source details for clinician review.
        </p>
      )}
      {!canEdit && !selected && (
        <p className="text-xs">
          Ask the doctor to open Summary once to automatically establish
          episodes from the recorded pregnancy history.
        </p>
      )}
      {!recordsReady && (
        <p role="status" className="text-xs">
          Record sources are loading or unavailable. Episode editing is disabled
          until the date trail can be reviewed.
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
      {!selected ? (
        <section className={card}>
          <h3 className="font-serif text-lg font-semibold">
            No saved pregnancy episode
          </h3>
          <p className="mt-2 text-sm">
            Current patient record LMP:{" "}
            {dateLabel(typeof patient.lmp === "string" ? patient.lmp : null)}.
            This is not yet a confirmed episode. Earlier pregnancy dates and
            outcomes will not be guessed.
          </p>
        </section>
      ) : (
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
              {current && (
                <p className="mt-1 text-xs">
                  Cycle length:{" "}
                  {historyText(
                    patient.cycleLength ||
                      historyRecord(historyRecord(history.onboarding).cycle)
                        .cycleLength,
                  ) || "Not recorded"}{" "}
                  (current patient history)
                </p>
              )}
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
        <section className={card} aria-label="Pregnancy clinical summary">
          <h3 className="font-serif text-lg font-semibold">Pregnancy clinical summary</h3>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-xs text-muted-foreground">Gravida / parity</dt><dd className="mt-1 font-medium">{gravidaParity}</dd></div>
            <div><dt className="text-xs text-muted-foreground">LMP</dt><dd className="mt-1 font-medium">{dateLabel(selected?.details.lmp || (typeof patient.lmp === "string" ? patient.lmp : null))}</dd></div>
            <div><dt className="text-xs text-muted-foreground">EDD</dt><dd className="mt-1 font-medium">{gestation?.dueDate || "Not recorded"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">POG</dt><dd className="mt-1 font-medium">{gestation ? `${gestation.weeks} weeks ${gestation.days} days · ${gestation.trimester}` : "Not recorded"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Married since</dt><dd className="mt-1 font-medium">{relationship === "Married" && marriedSince !== "Not recorded" ? marriedSince : relationship || "Not recorded"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Method of contraception</dt><dd className="mt-1 font-medium">{contraception}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Chief complaint</dt><dd className="mt-1 whitespace-pre-wrap font-medium">{chiefComplaint}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Past medical history</dt><dd className="mt-1 whitespace-pre-wrap font-medium">{medicalHistory}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Surgical history</dt><dd className="mt-1 whitespace-pre-wrap font-medium">{surgicalHistory}</dd></div>
          </dl>
        </section>
      )}
      {current && (
        <section className={card}>
          <h3 className="font-serif text-lg font-semibold">
            Today's check-in · {today}
          </h3>
          {recordsReady && ["bp", "pulse", "weight", "spo2"].every((key) => !historyText(measured[key])) && <RecordScenarioIllustration pregnancy scenario="vitals" decorative onAdd={onVitals} actionLabel="Record vital signs" />}
          <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Blood pressure", measured.bp, "mmHg"],
              ["Pulse", measured.pulse, "bpm"],
              ["Weight", measured.weight, "kg"],
              ["SpO2", measured.spo2, "%"],
              ["Hemoglobin", hb?.value ?? measured.hb, "g/dL"],
            ].map(([label, value, unit]) => (
              <div
                key={String(label)}
                className="rounded-lg border border-dashed p-3 text-xs"
              >
                <p>{String(label)}</p>
                <p className="mt-2 font-semibold">
                  {historyText(value) || "Not recorded"}{" "}
                  {historyText(value) ? String(unit) : ""}
                </p>
              </div>
            ))}
            <div className="rounded-lg border border-dashed p-3 text-xs">
              <p>Blood sugar</p>
              {sugar.length ? (
                sugar.map((lab) => (
                  <p key={String(lab.id)} className="mt-2">
                    {historyText(lab.testName)}:{" "}
                    {historyText(lab.value) || "See report"}{" "}
                    {historyText(lab.unit) || "(unit not recorded)"}
                  </p>
                ))
              ) : (
                <p className="mt-2">Not recorded</p>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs">
            Vitals:{" "}
            {checkInVisit
              ? `latest saved consultation ${String(checkInVisit.id)}`
              : checkInAppointment
                ? `appointment ${String(checkInAppointment.id)}`
                : "no linked encounter today"}
            . Labs: today's linked results. All same-day records remain in the
            date trail; previous readings are not today's check-in.
          </p>
        </section>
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
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-lg font-semibold">
            {showAllTrail
              ? "All patient dates (including unassigned records)"
              : selected
                ? `Pregnancy ${selected.details.number} date trail`
                : "Patient date trail"}
          </h3>
          <Button
            variant="outline"
            onClick={() => setShowAllTrail((value) => !value)}
          >
            {showAllTrail ? "Show selected pregnancy" : "All patient dates"}
          </Button>
        </div>
        {recordsReady ? (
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
        ) : (
          <p className="mt-3 text-sm">
            Date trail is incomplete until record sources load successfully.
          </p>
        )}
      </section>
    </div>
  );
}
