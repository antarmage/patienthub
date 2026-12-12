import React from "react";
import { Button } from "@/components/ui/button";
import { PreVisitCareTeam } from "./PreVisitCareTeam";
import { PreVisitSummaryCard as SummaryCard } from "./PreVisitSummaryCard";
import { PatientClinicalBrief, PatientConcernCard } from "./PatientSummaryLayout";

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

function SmallField({ field }: { field?: PregnancyPreVisitField }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-saivie-plum/70">
        {field?.label || "Details"}
      </dt>
      <dd className="mt-1 break-words text-sm leading-5 text-saivie-plum">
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
      className="space-y-4 text-saivie-plum"
      data-testid="pregnancy-pre-visit"
      style={{ fontFamily: "'Figtree', system-ui, sans-serif" }}
    >
      <PatientConcernCard
        label="Why she is here · chief complaint"
        value={complaint?.value || "Not recorded"}
        description={complaint?.description || "Confirm the concern with the patient."}
        onEdit={onConsultation}
        editTestId="pregnancy-edit-complaint"
      />

      <PatientClinicalBrief onConsultation={onConsultation}>
        <ul className="space-y-3.5 text-lg leading-[1.5] text-[#2A2622]">
          <li className="flex items-start gap-3">
            <span
              className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#D9486B]"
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
              className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#DDA534]"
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
              className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#B7A898]"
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
              className="rounded-full border border-[#EDE6D8] bg-[#F4E8EE] px-3 py-1 text-[13px] leading-5 text-[#6A3B5C]"
            >
              <span className="font-semibold">{label}</span> · {value}
            </span>
          ))}
        </div>

        <p className="border-t border-[#EDE6D8] pt-3 text-[13px] leading-[1.5] text-[#6E655F]">
          Suggestions require clinician review. Nothing is added to the record
          without your approval.
        </p>
      </PatientClinicalBrief>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <SummaryCard
          title="Last investigations"
          action={
            onViewHistory ? (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-[15px] font-semibold text-[#7A4A6B]"
                onClick={onViewHistory}
              >
                All results →
              </Button>
            ) : undefined
          }
        >
          <p className="text-sm leading-[1.5] text-[#6E655F]">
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
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                      hasFlag
                        ? "border-[#EFC7BF] bg-[#F8E6E1]"
                        : "border-[#EDE6D8] bg-[#FEFAF6]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[17px] font-semibold leading-6 text-[#2A2622]">
                        {investigation.testName}
                      </p>
                      <p className="mt-0.5 text-[13px] leading-5 text-[#6E655F]">
                        {investigation.referenceRange
                          ? `Ref ${investigation.referenceRange} · `
                          : ""}
                        {displayDate(investigation.date)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[17px] font-semibold leading-6 text-[#2A2622]">
                        {investigation.value}
                      </p>
                      {investigation.status && (
                        <p
                          className={`mt-1 inline-block rounded-full px-2.5 py-[3px] text-xs font-bold uppercase ${
                            hasFlag
                              ? "bg-[#974946] text-white"
                              : "bg-[#E5F6ED] text-[#0E6B47]"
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
            <p className="text-sm leading-5 text-saivie-plum/70">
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
                className="h-auto p-0 text-[15px] font-semibold text-[#7A4A6B]"
                onClick={onViewHistory}
              >
                All medicines →
              </Button>
            ) : undefined
          }
        >
          <div className="rounded-[14px] border border-[#F3E3B8] bg-[#FFF8EA] px-3.5 py-2.5 text-[15px] font-medium leading-[1.5] text-[#7A4700]">
            Allergy: {allergies || "Not recorded"}
          </div>
          {activeMedications.length ? (
            <ul className="divide-y divide-[#EDE6D8]">
              {activeMedications.map((medicine) => (
                <li
                  key={medicine.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-[17px] font-semibold leading-6 text-[#2A2622]">
                      {[medicine.name, medicine.dose].filter(Boolean).join(" ")}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-5 text-[#6E655F]">
                      {medicine.frequency || "Frequency not recorded"}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E5F6ED] px-2.5 py-0.5 text-[13px] font-semibold text-[#0E6B47]">
                    {medicine.status || "Active"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-5 text-saivie-plum/70">
              {medicationRecordsAvailable
                ? "No active medicines were returned for this overview."
                : "Medication records are not available in this overview."}
            </p>
          )}
          {reportedMedicationHistory && (
            <p className="text-xs leading-4 text-saivie-plum/70">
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
                className="h-auto p-0 text-[15px] font-semibold text-[#7A4A6B]"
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
                <p className="text-xs font-semibold tracking-[0.14em] text-[#6E655F]">
                  {label}
                </p>
                <p className="mt-2 inline-block rounded-full bg-[#F8E6E1] px-3.5 py-1 text-[15px] font-semibold leading-[1.5] text-[#974946]">
                  {field?.value || "Not recorded"}
                </p>
                {field?.description && (
                  <p className="mt-0.5 text-[13px] leading-5 text-saivie-plum/70">
                    {field.description}
                  </p>
                )}
              </div>
            ))}
          </div>
          <dl className="grid gap-x-5 gap-y-4 border-t border-[#EDE6D8] pt-4 sm:grid-cols-2">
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
          <p className="rounded-[14px] bg-[#F8F3E4] px-3.5 py-2.5 text-[13px] leading-[1.5] text-[#6E655F]">
            {dating.explanation}
          </p>
        </SummaryCard>

        <PreVisitCareTeam
          missingCount={missingCount}
          pending={pending}
          canAssign={canAssign}
          checkInItems={checkInItems}
          priorityItems={priorityItems}
          onAssign={onAssign}
          onSendCheckIn={onSendCheckIn}
          onOpenIntake={onOpenIntake}
        />
      </div>
    </div>
  );
}
