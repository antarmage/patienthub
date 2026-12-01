import React from "react";
import {
  CalendarDays,
  ClipboardCheck,
  Clock3,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export type PregnancyPreVisitField = {
  label: string;
  value: string;
  description?: string;
};

export type PregnancyPriorityItem = {
  label: string;
  button?: string;
  action?: () => void;
};

export type PregnancyPreVisitInvestigation = {
  id: string;
  testName: string;
  date: string;
  value: string;
  status?: string;
  referenceRange?: string;
};

export type PregnancyPreVisitMedication = {
  id: number;
  name: string;
  dose?: string;
  frequency?: string;
  status?: string;
};

function displayDate(value: string) {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : null;
  return parsed && !Number.isNaN(parsed.getTime())
    ? parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : value || "Not recorded";
}

function FieldValue({ field }: { field?: PregnancyPreVisitField }) {
  return (
    <div>
      <dt className="text-[11px] font-medium text-muted-foreground">
        {field?.label || "Details"}
      </dt>
      <dd className="mt-1 break-words text-sm font-semibold text-saivie-plum">
        {field?.value || "Not recorded"}
      </dd>
      {field?.description && (
        <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
          {field.description}
        </p>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  eyebrow,
  icon,
  action,
  children,
}: {
  title: string;
  eyebrow?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-saivie-sage text-saivie-teal">
              {icon}
            </span>
          )}
          <div>
            {eyebrow && (
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-saivie-teal">
                {eyebrow}
              </p>
            )}
            <h3 className="mt-0.5 text-base font-semibold text-saivie-plum">
              {title}
            </h3>
          </div>
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function PregnancyPreVisit({
  patientName,
  today,
  arrivalLabel,
  missingCount,
  readiness,
  pending,
  canAssign,
  dating,
  intakeFields,
  confirmFields,
  checkInItems,
  priorityItems,
  visitContext,
  investigations,
  investigationsReady,
  medications,
  medicationRecordsAvailable,
  reportedMedicationHistory,
  onAssign,
  onSendCheckIn,
  onConsultation,
  onViewHistory,
  onOpenIntake,
}: {
  patientName: string;
  today: string;
  arrivalLabel?: string;
  missingCount: number;
  readiness: number;
  pending: boolean;
  canAssign: boolean;
  dating: {
    hasEpisode: boolean;
    lmp: string;
    lmpSource: string;
    cycleLength: string;
    pog: string;
    edd: string;
    explanation: string;
  };
  intakeFields: PregnancyPreVisitField[];
  confirmFields: PregnancyPreVisitField[];
  checkInItems: string[];
  priorityItems: PregnancyPriorityItem[];
  visitContext: {
    appointmentDate: string;
    appointmentTime: string;
    visitType: string;
    lastVisit: string;
  };
  investigations: PregnancyPreVisitInvestigation[];
  investigationsReady: boolean;
  medications: PregnancyPreVisitMedication[];
  medicationRecordsAvailable: boolean;
  reportedMedicationHistory: string;
  onAssign: (item: PregnancyPriorityItem) => void;
  onSendCheckIn: () => void;
  onConsultation?: () => void;
  onViewHistory?: () => void;
  onOpenIntake?: () => void;
}) {
  const getField = (label: string) =>
    intakeFields.find((field) => field.label === label);
  const complaint = getField("Chief complaint");
  const gravidaParity = getField("Gravida / parity");
  const medicalHistory = getField("Past medical history");
  const surgicalHistory = getField("Past surgical history");
  const marriedSince = getField("Married since");
  const contraception = getField("Method of contraception");
  const activeMedications = medications.filter(
    (medicine) => !medicine.status || medicine.status.toLowerCase() === "active",
  );
  const allergyAndMedicationSummary = confirmFields.find((field) =>
    field.label.toLowerCase().includes("allergies"),
  );
  const visitDate = visitContext.appointmentDate
    ? `${visitContext.appointmentDate === today ? "Today" : displayDate(visitContext.appointmentDate)}${visitContext.appointmentTime ? ` · ${visitContext.appointmentTime}` : ""}`
    : "No upcoming visit booked";

  return (
    <div className="space-y-4" data-testid="pregnancy-pre-visit">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-saivie-border bg-white px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-saivie-teal">
            Why she is here · chief complaint
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm font-semibold text-saivie-plum">
            {complaint?.value || "Not recorded"}
          </p>
          {complaint?.description && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {complaint.description}
            </p>
          )}
        </div>
        {onConsultation && (
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={onConsultation}
          >
            Review in consultation
          </Button>
        )}
      </section>

      <section className="rounded-2xl border border-[#ddd7ff] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6258ea]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Clinical copilot · 10-second brief
              <span className="text-muted-foreground">
                · {displayDate(today)}
                {arrivalLabel ? ` · ${arrivalLabel}` : ""}
              </span>
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-saivie-plum">
              Before you walk in
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {patientName || "Patient"} · {visitContext.visitType}
            </p>
          </div>
          <div className="rounded-xl bg-[#f7f5ff] px-3 py-2 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Visit readiness
            </p>
            <p className="mt-0.5 text-sm font-semibold text-saivie-plum">
              {readiness}% · {missingCount} details to confirm
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2 border-t border-[#eeeafd] pt-4 text-sm text-saivie-plum">
          {priorityItems.length ? (
            priorityItems.slice(0, 2).map((item) => (
              <li key={item.label} className="flex gap-2">
                <span className="mt-0.5 text-[#6258ea]" aria-hidden="true">
                  •
                </span>
                <span>Confirm: {item.label}</span>
              </li>
            ))
          ) : (
            <li className="flex gap-2">
              <span className="mt-0.5 text-emerald-700" aria-hidden="true">
                •
              </span>
              <span>No outstanding preparation details are recorded.</span>
            </li>
          )}
          <li className="flex gap-2">
            <span className="mt-0.5 text-[#6258ea]" aria-hidden="true">
              •
            </span>
            <span>
              {allergyAndMedicationSummary?.value ||
                "Allergy and medication details are not recorded."}
            </span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 text-[#6258ea]" aria-hidden="true">
              •
            </span>
            <span>
              {dating.pog} · EDD {dating.edd} · {gravidaParity?.value || "Parity not recorded"}
            </span>
          </li>
        </ul>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            ["POG", dating.pog],
            ["EDD", dating.edd],
            ["Episode", dating.hasEpisode ? "Saved · review dating" : "Not recorded"],
            ["Last visit", visitContext.lastVisit],
          ].map(([label, value]) => (
            <span
              key={label}
              className="rounded-full border border-saivie-border bg-saivie-surface-muted px-3 py-1.5 text-[11px] text-saivie-plum"
            >
              <span className="font-semibold">{label}</span> · {value}
            </span>
          ))}
        </div>
        <p className="mt-4 flex items-start gap-2 border-t border-[#eeeafd] pt-3 text-[10px] leading-4 text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Suggestions require clinician review. Nothing is added to the record
          automatically.
        </p>
        {onConsultation && (
          <Button className="mt-3" size="sm" onClick={onConsultation}>
            Open consultation
          </Button>
        )}
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <SummaryCard
          title="Last investigations"
          eyebrow="Results"
          icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
          action={
            <span className="text-[10px] text-muted-foreground">
              {investigations.length} recorded
            </span>
          }
        >
          {investigations.length ? (
            <ul className="divide-y divide-saivie-border">
              {investigations.map((investigation) => (
                <li
                  key={investigation.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-saivie-plum">
                      {investigation.testName}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {displayDate(investigation.date)}
                      {investigation.referenceRange
                        ? ` · Ref ${investigation.referenceRange}`
                        : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-saivie-plum">
                      {investigation.value}
                    </p>
                    {investigation.status && (
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        {investigation.status}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              {investigationsReady
                ? "No investigation results are linked to this pregnancy."
                : "Investigation records are loading or unavailable."}
            </p>
          )}
        </SummaryCard>

        <SummaryCard
          title="Current medicines"
          eyebrow="Medication review"
          icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
        >
          {activeMedications.length ? (
            <ul className="divide-y divide-saivie-border">
              {activeMedications.map((medicine) => (
                <li key={medicine.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-saivie-plum">
                      {medicine.name}
                    </p>
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800">
                      {medicine.status || "Active"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {[medicine.dose, medicine.frequency].filter(Boolean).join(" · ") ||
                      "Dose and frequency not recorded"}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              {medicationRecordsAvailable
                ? "No active medicines were returned for this overview."
                : "Medication records are not available in this overview."}
            </p>
          )}
          {reportedMedicationHistory && (
            <p className="mt-3 rounded-lg bg-saivie-surface-muted p-3 text-[11px] text-muted-foreground">
              Patient-reported medication history: {reportedMedicationHistory}
            </p>
          )}
          {onViewHistory && (
            <Button
              variant="link"
              size="sm"
              className="mt-2 h-auto px-0"
              onClick={onViewHistory}
            >
              Review medication history
            </Button>
          )}
        </SummaryCard>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <SummaryCard
          title="History"
          eyebrow="Pregnancy & background details"
          icon={<Clock3 className="h-4 w-4" aria-hidden="true" />}
          action={
            onViewHistory ? (
              <Button variant="outline" size="sm" onClick={onViewHistory}>
                View full history
              </Button>
            ) : undefined
          }
        >
          <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <FieldValue field={medicalHistory} />
            <FieldValue field={surgicalHistory} />
            <FieldValue field={gravidaParity} />
            <FieldValue field={marriedSince} />
            <FieldValue field={contraception} />
            <FieldValue
              field={{
                label: "LMP · dating basis",
                value: dating.lmp || "Not recorded",
                description: dating.lmpSource,
              }}
            />
          </dl>
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900">
            {dating.explanation}
          </p>
        </SummaryCard>

        <SummaryCard
          title="Care team"
          eyebrow="Pre-visit tasks"
          icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
          action={
            <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
              {priorityItems.length ? `${priorityItems.length} open` : "Up to date"}
            </span>
          }
        >
          <p className="text-xs text-muted-foreground">
            Patient details are collected by the patient or reception. Assign
            any remaining preparation to the care team.
          </p>
          {onOpenIntake && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={onOpenIntake}
            >
              Update intake details
            </Button>
          )}
          {checkInItems.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                To collect
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {checkInItems.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-saivie-border bg-saivie-surface-muted px-3 py-1.5 text-[11px] text-saivie-plum"
                  >
                    {item}
                  </li>
                ))}
              </ul>
              <Button
                className="mt-3"
                size="sm"
                disabled={!canAssign || pending}
                onClick={onSendCheckIn}
              >
                {pending ? "Sending request…" : "Send check-in request"}
              </Button>
            </div>
          )}
          {priorityItems.length ? (
            <ul className="mt-4 space-y-2">
              {priorityItems.map((item) => (
                <li
                  key={item.label}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-saivie-border px-3 py-2.5"
                >
                  <span className="min-w-0 flex-1 text-xs text-saivie-plum">
                    {item.label}
                  </span>
                  {canAssign && item.action && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={() => onAssign(item)}
                    >
                      {pending ? "Assigning…" : item.button || "Assign"}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              No outstanding care-team tasks are recorded.
            </p>
          )}
          {!canAssign && !onOpenIntake && (
            <p className="mt-3 text-[10px] text-muted-foreground">
              This view is read-only. Patient details are not entered by the
              clinician here.
            </p>
          )}
        </SummaryCard>
      </div>

      <section className="rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-saivie-plum">
          <Clock3 className="h-4 w-4 text-saivie-teal" aria-hidden="true" />
          Visit context
        </h3>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Next visit</dt>
            <dd className="mt-1 font-semibold text-saivie-plum">{visitDate}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Visit type</dt>
            <dd className="mt-1 font-semibold text-saivie-plum">
              {visitContext.visitType}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Cycle length</dt>
            <dd className="mt-1 font-semibold text-saivie-plum">
              {dating.cycleLength}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
