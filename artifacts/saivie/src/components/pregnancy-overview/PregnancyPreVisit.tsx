import React from "react";
import { Sparkles } from "lucide-react";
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

function SummaryCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-[#ECEAF6] bg-white px-4 py-4 text-[#1E1B3A] shadow-[0_8px_24px_rgba(40,30,90,0.05)] sm:px-5 sm:py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-medium leading-7 text-[#1E1B3A]">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function SmallField({ field }: { field?: PregnancyPreVisitField }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-[#6A6788]">
        {field?.label || "Details"}
      </dt>
      <dd className="mt-1 break-words text-sm leading-5 text-[#1E1B3A]">
        {field?.value || "Not recorded"}
      </dd>
    </div>
  );
}

export function PregnancyPreVisit({
  today,
  missingCount,
  pending,
  canAssign,
  dating,
  intakeFields,
  checkInItems,
  priorityItems,
  visitContext,
  investigations,
  investigationsReady,
  medications,
  medicationRecordsAvailable,
  allergies,
  reportedMedicationHistory,
  onAssign,
  onSendCheckIn,
  onConsultation,
  onViewHistory,
  onOpenIntake,
}: {
  today: string;
  missingCount: number;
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
  allergies: string;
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
  const flaggedInvestigations = investigations.filter((investigation) =>
    /low|high|abnormal|critical/i.test(investigation.status || ""),
  );
  const investigationsWithStatus = investigations.filter(
    (investigation) => investigation.status,
  );
  const appointmentDate = visitContext.appointmentDate
    ? visitContext.appointmentDate === today
      ? "Today"
      : displayDate(visitContext.appointmentDate)
    : "No upcoming visit booked";
  const appointmentSummary = [
    visitContext.visitType,
    appointmentDate,
    visitContext.appointmentTime,
  ]
    .filter((value) => value && value !== "Not recorded")
    .join(" · ");
  const historySections: {
    label: string;
    field?: PregnancyPreVisitField;
  }[] = [
    { label: "MEDICAL", field: medicalHistory },
    { label: "SURGICAL", field: surgicalHistory },
  ];

  return (
    <div
      className="space-y-4 text-[#1E1B3A]"
      data-testid="pregnancy-pre-visit"
      style={{ fontFamily: "'Figtree', system-ui, sans-serif" }}
    >
      <section className="flex flex-col justify-between gap-3 rounded-2xl bg-[#5B3FD0] px-4 py-4 text-white shadow-[0_8px_24px_rgba(40,30,90,0.12)] sm:flex-row sm:items-center sm:px-6 sm:py-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#DDD3FF]">
            Why she is here · chief complaint
          </p>
          <p className="mt-2 whitespace-pre-wrap text-xl font-medium leading-7 text-white">
            {complaint?.value || "Not recorded"}
          </p>
          <p className="mt-1.5 text-[13px] leading-5 text-[#DDD3FF]">
            {complaint?.description || "Confirm the concern with the patient."}
          </p>
        </div>
        {onConsultation && (
          <Button
            variant="outline"
            className="h-10 shrink-0 rounded-xl border-2 border-white/45 bg-transparent px-4 text-sm font-semibold text-white hover:bg-white/10 hover:text-white"
            onClick={onConsultation}
          >
            Review in consultation
          </Button>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-[#ECEAF6] bg-white px-4 py-4 text-[#1E1B3A] shadow-[0_8px_24px_rgba(40,30,90,0.05)] sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5B3FD0] text-white">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5B3FD0]">
                Clinical copilot · 10-second brief
              </p>
              <h2 className="text-xl font-medium leading-7 text-[#1E1B3A]">
                Before you walk in
              </h2>
            </div>
          </div>
          {onConsultation && (
            <Button
              className="h-10 rounded-xl bg-[#5B3FD0] px-4 text-sm font-semibold text-white hover:bg-[#4D35B8]"
              onClick={onConsultation}
            >
              Open consultation →
            </Button>
          )}
        </div>

        <ul className="space-y-3 text-[15px] leading-6 text-[#1E1B3A]">
          <li className="flex items-start gap-3">
            <span
              className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#D94B76]"
              aria-hidden="true"
            />
            <span>
              {flaggedInvestigations.length ? (
                <>
                  <strong className="font-semibold">
                    {flaggedInvestigations.length} result
                    {flaggedInvestigations.length === 1 ? "" : "s"} have a
                    recorded flag.
                  </strong>{" "}
                  {flaggedInvestigations
                    .slice(0, 3)
                    .map(
                      (investigation) =>
                        `${investigation.testName}: ${investigation.status} (${investigation.value})`,
                    )
                    .join("; ")}
                </>
              ) : investigationsWithStatus.length ? (
                <>
                  <strong className="font-semibold">
                    Investigation status is recorded.
                  </strong>{" "}
                  {investigationsWithStatus
                    .slice(0, 3)
                    .map(
                      (investigation) =>
                        `${investigation.testName}: ${investigation.status}`,
                    )
                    .join("; ")}
                </>
              ) : investigations.length ? (
                <>
                  <strong className="font-semibold">
                    {investigations.length} recent investigation
                    {investigations.length === 1 ? "" : "s"} linked.
                  </strong>{" "}
                  Review the latest values below.
                </>
              ) : investigationsReady ? (
                "No investigation results are linked to this pregnancy."
              ) : (
                "Investigation records are loading or unavailable."
              )}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span
              className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#E4A11B]"
              aria-hidden="true"
            />
            <span>
              <strong className="font-semibold">
                {allergies && allergies !== "Not recorded"
                  ? `Allergy: ${allergies}.`
                  : "Allergies are not recorded."}
              </strong>{" "}
              {activeMedications.length
                ? `${activeMedications.length} active medicine${activeMedications.length === 1 ? "" : "s"} listed.`
                : reportedMedicationHistory
                  ? `Patient-reported medicines: ${reportedMedicationHistory}`
                  : "No active medicine list is available."}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span
              className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#B7ADC9]"
              aria-hidden="true"
            />
            <span>
              <strong className="font-semibold">{dating.pog}.</strong> EDD{" "}
              {dating.edd}. {gravidaParity?.value || "Parity not recorded"}
              {surgicalHistory?.value &&
              surgicalHistory.value !== "Not recorded"
                ? `. ${surgicalHistory.value}`
                : ""}
              {medicalHistory?.value &&
              medicalHistory.value !== "Not recorded"
                ? `. ${medicalHistory.value}`
                : ""}
            </span>
          </li>
        </ul>

        <div className="flex flex-wrap gap-2">
          {[
            ["POG", dating.pog],
            ["EDD", dating.edd],
            ["Episode", dating.hasEpisode ? "Saved · review dating" : "Not recorded"],
            ["Gravida / parity", gravidaParity?.value || "Not recorded"],
            ["Last visit", visitContext.lastVisit],
            ["Next visit", appointmentSummary || "Not recorded"],
          ].map(([label, value]) => (
            <span
              key={label}
              className="rounded-full border border-[#E8E4F3] bg-[#FAF9FD] px-2.5 py-1 text-[11px] leading-4 text-[#1E1B3A]"
            >
              <span className="font-semibold">{label}</span> · {value}
            </span>
          ))}
        </div>

        <p className="border-t border-[#ECEAF6] pt-2 text-[11px] leading-4 text-[#6A6788]">
          Suggestions require clinician review. Nothing is added to the record
          without your approval.
        </p>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SummaryCard
          title="Last investigations"
          action={
            onViewHistory ? (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-[13px] font-semibold text-[#5B3FD0]"
                onClick={onViewHistory}
              >
                All results →
              </Button>
            ) : undefined
          }
        >
          <p className="text-xs leading-4 text-[#6A6788]">
            {investigations[0]?.date
              ? `${displayDate(investigations[0].date)} · `
              : ""}
            {flaggedInvestigations.length
              ? `${flaggedInvestigations.length} result${flaggedInvestigations.length === 1 ? "" : "s"} with recorded flags`
              : investigations.length
                ? `${investigations.length} recent result${investigations.length === 1 ? "" : "s"}`
                : investigationsReady
                  ? "No linked results"
                  : "Records loading or unavailable"}
          </p>
          {investigations.length ? (
            <ul className="space-y-2">
              {investigations.map((investigation) => {
                const hasFlag = /low|high|abnormal|critical/i.test(
                  investigation.status || "",
                );
                return (
                  <li
                    key={investigation.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      hasFlag
                        ? "border-[#F6C9D4] bg-[#FFF1F4]"
                        : "border-[#ECEAF6] bg-white"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-5 text-[#1E1B3A]">
                        {investigation.testName}
                      </p>
                      <p className="mt-0.5 text-xs leading-4 text-[#6A6788]">
                        {investigation.referenceRange
                          ? `Ref ${investigation.referenceRange} · `
                          : ""}
                        {displayDate(investigation.date)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold leading-5 text-[#1E1B3A]">
                        {investigation.value}
                      </p>
                      {investigation.status && (
                        <p
                          className={`mt-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            hasFlag ? "text-[#B4234D]" : "text-[#6A6788]"
                          }`}
                        >
                          {investigation.status}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm leading-5 text-[#6A6788]">
              {investigationsReady
                ? "No investigation results are linked to this pregnancy."
                : "Investigation records are loading or unavailable."}
            </p>
          )}
        </SummaryCard>

        <SummaryCard
          title="Current medicines"
          action={
            onViewHistory ? (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-[13px] font-semibold text-[#5B3FD0]"
                onClick={onViewHistory}
              >
                All medicines →
              </Button>
            ) : undefined
          }
        >
          <div className="rounded-xl bg-[#FFF6E5] px-3 py-2 text-sm leading-5 text-[#7A4700]">
            Allergy: {allergies || "Not recorded"}
          </div>
          {activeMedications.length ? (
            <ul className="divide-y divide-[#ECEAF6]">
              {activeMedications.map((medicine) => (
                <li
                  key={medicine.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-5 text-[#1E1B3A]">
                      {[medicine.name, medicine.dose].filter(Boolean).join(" ")}
                    </p>
                    <p className="mt-0.5 text-xs leading-4 text-[#6A6788]">
                      {medicine.frequency || "Frequency not recorded"}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E8F5EF] px-2 py-0.5 text-[11px] font-semibold text-[#0E6B47]">
                    {medicine.status || "Active"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-5 text-[#6A6788]">
              {medicationRecordsAvailable
                ? "No active medicines were returned for this overview."
                : "Medication records are not available in this overview."}
            </p>
          )}
          {reportedMedicationHistory && (
            <p className="text-xs leading-4 text-[#6A6788]">
              Patient-reported medication history: {reportedMedicationHistory}
            </p>
          )}
        </SummaryCard>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SummaryCard
          title="History"
          action={
            onViewHistory ? (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-[13px] font-semibold text-[#5B3FD0]"
                onClick={onViewHistory}
              >
                View full history →
              </Button>
            ) : undefined
          }
        >
          <div className="grid gap-6 sm:grid-cols-2">
            {historySections.map(({ label, field }) => (
              <div key={label}>
                <p className="text-xs font-semibold tracking-[0.08em] text-[#6A6788]">
                  {label}
                </p>
                <p className="mt-1.5 text-sm font-semibold leading-5 text-[#1E1B3A]">
                  {field?.value || "Not recorded"}
                </p>
                {field?.description && (
                  <p className="mt-0.5 text-[13px] leading-5 text-[#6A6788]">
                    {field.description}
                  </p>
                )}
              </div>
            ))}
          </div>
          <dl className="grid gap-x-5 gap-y-4 border-t border-[#ECEAF6] pt-4 sm:grid-cols-2">
            <SmallField field={gravidaParity} />
            <SmallField field={marriedSince} />
            <SmallField field={contraception} />
            <SmallField
              field={{
                label: "LMP · dating basis",
                value: dating.lmp || "Not recorded",
                description: dating.lmpSource,
              }}
            />
            <SmallField
              field={{ label: "Cycle length", value: dating.cycleLength }}
            />
          </dl>
          <p className="rounded-xl bg-[#FAF9FD] px-3 py-2 text-xs leading-4 text-[#6A6788]">
            {dating.explanation}
          </p>
        </SummaryCard>

        <SummaryCard
          title="Care team"
          action={
            <span className="rounded-full bg-[#FFF4DE] px-2 py-0.5 text-[11px] font-semibold text-[#8A5A00]">
              {missingCount ? `${missingCount} open` : "Up to date"}
            </span>
          }
        >
          <p className="text-sm leading-5 text-[#6A6788]">
            Pre-visit tasks handled before you walk in.
          </p>
          {onOpenIntake && (
            <Button
              variant="outline"
              className="h-9 rounded-lg border-[#D8D2EB] px-3 text-xs font-semibold text-[#5B3FD0] hover:bg-[#F6F4FC]"
              onClick={onOpenIntake}
            >
              Update intake details
            </Button>
          )}
          {checkInItems.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6A6788]">
                To collect
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {checkInItems.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-[#E8E4F3] bg-[#FAF9FD] px-2.5 py-1 text-[11px] text-[#1E1B3A]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
              <Button
                className="mt-2 h-9 rounded-xl bg-[#5B3FD0] px-4 text-xs font-semibold text-white hover:bg-[#4D35B8]"
                disabled={!canAssign || pending}
                onClick={onSendCheckIn}
              >
                {pending ? "Sending request…" : "Send check-in request"}
              </Button>
            </div>
          )}
          {priorityItems.length ? (
            <ul className="divide-y divide-[#ECEAF6]">
              {priorityItems.map((item) => (
                <li
                  key={item.label}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <span className="min-w-0 flex-1 text-sm leading-5 text-[#1E1B3A]">
                    {item.label}
                  </span>
                  {canAssign && item.action && (
                    <Button
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-sm font-semibold text-[#5B3FD0]"
                      disabled={pending}
                      onClick={() => onAssign(item)}
                    >
                      {pending ? "Assigning…" : item.button || "Assign to reception"}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 border-t border-[#ECEAF6] py-3 text-sm font-semibold text-[#0E6B47]">
              <span aria-hidden="true">✓</span>
              No outstanding care-team tasks are recorded.
            </p>
          )}
          {!canAssign && !onOpenIntake && (
            <p className="text-xs leading-[18px] text-[#6A6788]">
              This view is read-only. Patient details are not entered by the
              clinician here.
            </p>
          )}
        </SummaryCard>
      </div>
    </div>
  );
}
