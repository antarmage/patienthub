import React from "react";
import { MeasurementTrend as Trend } from "@/components/MeasurementTrend";
import { Button } from "@/components/ui/button";
import { consultationSurveyForVisit, surveyQuestions } from "@/lib/consultationSurvey";
import { exactLabNumber, recordedLabReferenceRange, recordedLabValue } from "@/lib/labReading";
import { summaryRecord, summaryTrends, trailMeasurements, type SummaryLab, type SummaryVisit } from "@/lib/patientSummary";
import { receptionVisitDates } from "@/lib/receptionVisitDates";
import { appointmentLabel, type TrailRecord } from "@/lib/visitTrail";
import { PregnancyOverview } from "@/components/PregnancyOverview";
import { RecordScenarioIllustration } from "@/components/RecordScenarioIllustration";
import { hasHistoryValue } from "@/lib/receptionPatientHistory";
import { PatientClinicalBrief, PatientConcernCard, PatientSummaryLayout } from "@/components/pregnancy-overview/PatientSummaryLayout";
import { PreVisitSummaryCard } from "@/components/pregnancy-overview/PreVisitSummaryCard";
import { PreVisitInvestigations } from "@/components/pregnancy-overview/PreVisitInvestigations";
import { PatientReportsList } from "@/components/PatientReports";

export function PatientSummaryDashboard({ patient, appointmentId, complaint, checkInVitals, visits, trail, onRecord, labs, bpLogs, weightLogs, medications, pregnancy, pregnancyContext, conceptionSection, sources, onConsultation, pregnancyData, onProfile, onVitals, reports, reportReading }: {
  patient: { id?: number; name: string; history?: unknown; lmp?: string; cycleLength?: number | string; riskScore?: { level?: string; factors?: { factor: string }[] } };
  appointmentId?: number;
  complaint?: string;
  checkInVitals?: unknown;
  visits: SummaryVisit[];
  trail?: TrailRecord[];
  onRecord?: () => void;
  labs: SummaryLab[];
  bpLogs: { date?: string; systolic: number; diastolic: number }[];
  weightLogs: { date?: string; weight: number; unit?: string }[];
  medications: { id: number; name: string; dose?: string; frequency?: string; status?: string }[];
  pregnancy: boolean;
  pregnancyContext: { weeks: number; days: number; dueDate: string; trimester: string } | null;
  conceptionSection?: React.ReactNode;
  sources: { label: string; loading: boolean; failed: boolean; retry: () => void }[];
  onConsultation: () => void;
  pregnancyData?: { patient: Record<string, unknown> & { id: number }; appointments: Record<string, unknown>[]; visits: Record<string, unknown>[]; labs: Record<string, unknown>[]; documents?: Record<string, unknown>[]; ready: boolean };
  onProfile?: () => void; onVitals?: () => void;
  reports?: Omit<React.ComponentProps<typeof PatientReportsList>, "patientId" | "pregnancy">;
  reportReading?: React.ReactNode;
}) {
  const readings = trail ? trailMeasurements(trail) : visits;
  const trends = summaryTrends(readings, bpLogs, weightLogs, labs);
  const history = summaryRecord(patient.history);
  const intake = summaryRecord(history.onboarding);
  const currentSurvey = appointmentId != null && String(history.onboardingAppointmentId) === String(appointmentId);
  const survey = consultationSurveyForVisit(history, appointmentId);
  const health = summaryRecord(intake.health);
  const cycle = summaryRecord(intake.cycle);
  const sortedVisits = [...visits].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const latest = sortedVisits[0];
  const trailDates = trail ? receptionVisitDates(trail) : undefined;
  const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const checkIn = summaryRecord(checkInVitals);
  const recordsReady = sources.every((source) => !source.loading && !source.failed);
  const activeMedications = medications.filter((med) => !med.status || med.status.toLowerCase() === "active");
  const investigations = [...labs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((lab, index) => {
    const details = summaryRecord(lab.results);
    const rawValue = typeof details.rawValue === "string" && details.rawValue.trim() ? details.rawValue : lab.value == null ? "" : String(lab.value);
    const status = [lab.status, details.status, details.flag].find((value): value is string => typeof value === "string" && !!value.trim());
    return {
      id: `${lab.date}:${lab.testName}:${index}`, date: lab.date, testName: lab.testName,
      value: recordedLabValue(lab) ?? "See report", numericValue: exactLabNumber(rawValue),
      status, referenceRange: recordedLabReferenceRange(lab), category: lab.category?.trim() || undefined,
      unverified: details.autoRead === true && details.reviewed !== true,
      dateIsUpload: details.dateKind === "upload",
    };
  });
  const text = (value: unknown) => typeof value === "string" && value.trim() ? value : Array.isArray(value) ? value.filter((item) => typeof item === "string").join(", ") || "Not recorded" : "Not recorded";
  const investigationReports = reports && <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-saivie-plum">Uploaded reports are patient-wide. Results import automatically; open the original to review auto-extracted values.</p>
      {reportReading}
    </div>
    <PatientReportsList {...reports} labResults={labs} patientId={patient.id ?? pregnancyData?.patient.id} pregnancy={pregnancy} />
  </div>;
  if (pregnancy && pregnancyData) return <PatientSummaryLayout>
      {sources.filter((source) => source.loading || source.failed).map((source) => <p key={source.label} role={source.failed ? "alert" : "status"} className="rounded-lg border p-3 text-sm">
        {source.failed ? `${source.label} unavailable; summary may be incomplete.` : `Loading ${source.label}...`}
        {source.failed && <Button variant="link" onClick={source.retry}>Retry {source.label}</Button>}</p>)}
      <PregnancyOverview key={pregnancyData.patient.id} patient={pregnancyData.patient} appointments={pregnancyData.appointments} visits={pregnancyData.visits} labs={pregnancyData.labs} medications={medications} documents={pregnancyData.documents}
        canEdit recordsReady={pregnancyData.ready} onConsultation={onConsultation} onVitals={onVitals} onViewHistory={onRecord} investigationReports={investigationReports} />
  </PatientSummaryLayout>;
  return <PatientSummaryLayout>
      <div><h2 className="text-lg font-semibold text-saivie-teal">Patient Summary</h2><p className="text-xs text-saivie-plum">{pregnancy ? "Pregnancy overview" : "Pre-consultation overview"} · {visits.length} recorded visits</p></div>
      {sources.filter((source) => source.loading || source.failed).map((source) => <div key={source.label} role={source.failed ? "alert" : "status"} className={`rounded-md border p-3 text-xs ${source.failed ? "border-rose-200 bg-rose-50 text-rose-800" : "border-saivie-border text-saivie-plum"}`}>{source.failed ? `${source.label} unavailable; overview may be incomplete.` : `Loading ${source.label.toLowerCase()}…`}{source.failed && <button type="button" className="ml-2 underline" onClick={source.retry}>Retry {source.label.toLowerCase()}</button>}</div>)}
      <PatientConcernCard label="Chief complaint"
        value={complaint || (currentSurvey ? text(intake.chiefComplaint) : "Not recorded for this visit")}
        onEdit={onConsultation} />
      <PatientClinicalBrief onConsultation={onConsultation}>
        <ul className="space-y-3.5 text-lg leading-[1.5] text-[#2A2622]">
          <li>{labs.length ? `${labs.length} investigation result${labs.length === 1 ? "" : "s"} recorded.` : recordsReady ? "No investigation results recorded." : "Investigation records may be incomplete."}</li>
          <li>{hasHistoryValue(history.allergies) || recordsReady ? `Allergies: ${text(history.allergies)}.` : "Allergy records may be incomplete."} {activeMedications.length ? `${activeMedications.length} active medicine${activeMedications.length === 1 ? "" : "s"} listed.` : recordsReady ? "No active medicines recorded." : "Medication records may be incomplete."}</li>
          <li>Recorded risk: {patient.riskScore?.level || "Not recorded"}. Last visit: {latest?.date || (recordsReady ? "None recorded" : "Records may be incomplete")}.</li>
        </ul>
      </PatientClinicalBrief>
      <div className="grid gap-5">
        <PreVisitInvestigations key={patient.id ?? patient.name} investigations={investigations} ready={recordsReady} emptyMessage="No results recorded."
          unavailableMessage="Results are loading or unavailable." onViewHistory={onRecord} reports={investigationReports} />
        <PreVisitSummaryCard title="Current medications">
          {activeMedications.map((med) => <p key={med.id} className="text-sm">{[med.name, med.dose, med.frequency].filter(Boolean).join(" · ")}</p>)}
          {!activeMedications.length && <p className="text-sm">{recordsReady ? "No active medicines recorded." : "Medication records are loading or unavailable."}</p>}
        </PreVisitSummaryCard>
      </div>
      <section className="grid gap-3 rounded-[28px] border border-[#EDE6D8] bg-[#FEFAF6] px-5 py-5 sm:grid-cols-3 sm:px-7 sm:py-6">
        {pregnancy ? <>
          <div><p className="text-[10px] text-saivie-plum">Gestation · LMP estimate</p><p className="mt-1 font-semibold text-saivie-teal">{pregnancyContext ? `${pregnancyContext.weeks}w ${pregnancyContext.days}d` : "Valid LMP required"}</p><p className="text-xs">{pregnancyContext?.trimester}</p></div>
          <div><p className="text-[10px] text-saivie-plum">EDD · LMP estimate</p><p className="mt-1 text-sm font-semibold text-saivie-teal">{pregnancyContext?.dueDate || "Not available"}</p></div>
        </> : <>
          <div><p className="text-[10px] text-saivie-plum">LMP</p><p className="mt-1 text-sm font-semibold">{patient.lmp || "Not recorded"}</p></div>
          <div><p className="text-[10px] text-saivie-plum">Cycle history</p><p className="mt-1 text-sm">{patient.cycleLength ? `${patient.cycleLength} days` : "Length not recorded"}{currentSurvey && cycle.regularity ? ` · ${text(cycle.regularity)} (patient-reported)` : ""}</p></div>
        </>}
        <div><p className="text-[10px] text-saivie-plum">Recorded risk</p><p className="mt-1 text-sm font-semibold text-saivie-teal">{patient.riskScore?.level || "Not recorded"}</p>{patient.riskScore?.factors?.map((factor, i) => <p key={i} className="mt-1 text-xs">{factor.factor}</p>)}</div>
      </section>
      {pregnancy && conceptionSection}
      <PreVisitSummaryCard title="Today’s check-in">
        {recordsReady && ["bp", "pulse", "weight", "spo2"].every((key) => !hasHistoryValue(checkIn[key])) && <RecordScenarioIllustration scenario="vitals" pregnancy={pregnancy} decorative onAdd={onVitals} actionLabel="Record vital signs" />}
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["BP", checkIn.bp, "mmHg"], ["Pulse", checkIn.pulse, "bpm"], ["Weight", checkIn.weight, "kg"], ["SpO₂", checkIn.spo2, "%"]].map(([label, value, unit]) => <div key={String(label)}><p className="text-[10px]">{String(label)}</p><p className="mt-1 text-sm font-semibold">{typeof value === "number" || typeof value === "string" && value.trim() ? `${value} ${unit}` : "Not recorded"}</p></div>)}</div></PreVisitSummaryCard>
      <div className="grid gap-4 md:grid-cols-2">
        <PreVisitSummaryCard title="Allergies & medical history">
          {recordsReady && !hasHistoryValue(history.allergies) && !(currentSurvey && hasHistoryValue(health.allergies)) && <RecordScenarioIllustration scenario="allergies" pregnancy={pregnancy} decorative onAdd={onProfile} actionLabel="Record allergies" />}
          <p className="mt-2 text-xs">Allergies: {text(history.allergies)}</p><p className="mt-2 text-xs">Medical: {text(history.medical)}</p>
          {currentSurvey && <><p className="mt-2 text-xs">Patient-reported conditions: {text(health.conditions)}</p><p className="mt-2 text-xs">Patient-reported allergies: {text(health.allergies)}</p><p className="mt-2 text-xs">Patient-reported medicines: {text(health.medications)}</p></>}
        </PreVisitSummaryCard>
        <PreVisitSummaryCard title={`Last visit · ${latest?.date || "None recorded"}`}>{latest ? <dl className="mt-2 space-y-2 text-xs">{[["Concern", latest.chiefComplaint || latest.subjective], ["Assessment", latest.assessment || latest.diagnosis], ["Plan", latest.planNotes], ["Follow-up", latest.followUpPlan]].map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="mt-1 whitespace-pre-wrap">{value || "Not recorded"}</dd></div>)}</dl> : <p className="mt-2 text-xs">No previous visit history.</p>}</PreVisitSummaryCard>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Trend title="Blood pressure" unit="mmHg" points={trends.bp} paired />
        <Trend title="Weight" unit="kg" points={trends.weight} />
        {(pregnancy || trends.hb.length > 0) && <Trend title="Hemoglobin" unit="g/dL" points={trends.hb} />}
        {trends.pulse.length > 0 && <Trend title="Pulse" unit="bpm" points={trends.pulse} />}
        {pregnancy && trends.fetalHeart.length > 0 && <Trend title="Fetal heart rate" unit="bpm" points={trends.fetalHeart} />}
        {pregnancy && trends.fundalHeight.length > 0 && <Trend title="Fundal height" unit="cm" points={trends.fundalHeight} />}
        {trends.sugar.length ? trends.sugar.map((series) => <Trend key={`${series.name}-${series.unit}`} title={series.name} unit={series.unit} points={series.points} />) : <section className="rounded-lg border border-saivie-border bg-saivie-ivory p-4"><h3 className="text-xs font-semibold text-saivie-teal">Blood sugar</h3><p className="mt-4 text-xs">No dated numeric blood sugar results recorded.</p></section>}
      </div>
      <PreVisitSummaryCard title="Pre-visit survey · patient-reported">{survey.directions.length ? <><div className="mt-2 flex flex-wrap gap-1">{survey.directions.map((direction) => <span key={direction} className="rounded-full bg-saivie-sage px-2 py-1 text-[11px] text-saivie-teal">{direction}</span>)}</div><dl className="mt-3 divide-y divide-saivie-border">{surveyQuestions(survey.directions).map((question) => <div key={question} className="py-2 text-xs"><dt>{question}</dt><dd className="mt-1 whitespace-pre-wrap font-medium">{survey.answers[question] || "Not answered"}</dd></div>)}</dl></> : <p className="mt-3 text-xs">No pre-visit topics selected for this appointment.</p>}</PreVisitSummaryCard>
      <section className="rounded-lg border border-saivie-border bg-saivie-ivory p-4">
        <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-semibold text-saivie-teal">Visit timeline</h3>{onRecord && <Button variant="outline" size="sm" onClick={onRecord}>Open full date trail</Button>}</div>
        {trailDates ? trailDates.map((group) => <div key={group.date} className="mt-3 border-l-2 border-saivie-sage pl-3 text-xs">
          <p className="font-semibold">{group.label} · {group.records.length} {group.records.length === 1 ? "record" : "records"}</p>
          {group.records.map((record) => <p key={record.trailKey} className="mt-1">
            {record.reportOnly ? text(record.document?.name) : [text(record.visitType), appointmentLabel(record.appointment, today),
              record.appointmentOnly ? "Consultation note unavailable" : "Saved clinical encounter"].filter(Boolean).join(" · ")}
          </p>)}
        </div>) : sortedVisits.map((visit) => <div key={visit.id} className="mt-3 border-l-2 border-saivie-sage pl-3 text-xs"><p className="font-semibold">{visit.date}</p><p className="mt-1">{visit.assessment || visit.diagnosis || visit.chiefComplaint || visit.subjective || "Visit recorded"}</p>{visit.planNotes && <p className="mt-1 whitespace-pre-wrap">{visit.planNotes}</p>}</div>)}
        {!(trailDates ? trailDates.length : visits.length) && <p className="mt-3 text-xs">No visits recorded.</p>}
      </section>
  </PatientSummaryLayout>;
}
