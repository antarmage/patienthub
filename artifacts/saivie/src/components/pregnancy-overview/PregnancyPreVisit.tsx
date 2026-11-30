import React from "react";
import {
  CalendarDays,
  ClipboardCheck,
  Clock3,
  FileClock,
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

function PreVisitFields({ fields }: { fields: PregnancyPreVisitField[] }) {
  return (
    <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
      {fields.map((field) => (
        <div key={field.label} className="min-w-0">
          <dt className="text-xs font-medium text-muted-foreground">
            {field.label}
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold text-saivie-plum">
            {field.value || "Not recorded"}
          </dd>
          {field.description && (
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">
              {field.description}
            </p>
          )}
        </div>
      ))}
    </dl>
  );
}

function SectionHeading({
  eyebrow,
  title,
  icon,
}: {
  eyebrow: string;
  title: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-saivie-sage text-saivie-teal">
        {icon}
      </span>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-saivie-teal">
          {eyebrow}
        </p>
        <h3 className="mt-0.5 text-base font-semibold text-saivie-plum">
          {title}
        </h3>
      </div>
    </div>
  );
}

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
  knownFields,
  confirmFields,
  checkInItems,
  priorityItems,
  visitContext,
  onAssignTask,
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
  knownFields: PregnancyPreVisitField[];
  confirmFields: PregnancyPreVisitField[];
  checkInItems: string[];
  priorityItems: PregnancyPriorityItem[];
  visitContext: {
    appointmentDate: string;
    appointmentTime: string;
    visitType: string;
    lastVisit: string;
  };
  onAssignTask: (task: string) => void;
  onAssign: (item: PregnancyPriorityItem) => void;
  onSendCheckIn: () => void;
  onConsultation?: () => void;
  onViewHistory?: () => void;
  onOpenIntake?: () => void;
}) {
  const formattedToday = displayDate(today);

  return (
    <>
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#5534d8] via-[#6258ea] to-[#7367b8] px-5 py-5 text-white shadow-sm sm:px-7 sm:py-6">
        <div className="absolute -right-16 -top-20 h-52 w-52 rounded-full border border-white/10" />
        <div className="absolute -bottom-24 right-28 h-44 w-44 rounded-full border border-white/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-3xl">
            <p className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/75">
              <span>Pre-visit briefing · {formattedToday}</span>
              {arrivalLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{arrivalLabel}</span>
                </>
              )}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">
              Get clear before {patientName || "the patient"} arrives
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">
              The record suggests a pregnancy, but unverified details should not
              be used to calculate gestation or assign risk. Resolve the
              essentials first; the rest can wait for the consultation.
            </p>
          </div>
          <div className="flex min-w-[190px] items-center gap-4 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-full border-[7px] border-white/20 text-sm font-bold"
              role="progressbar"
              aria-label="Visit readiness"
              aria-valuenow={readiness}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              {readiness}%
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">
                Visit readiness
              </p>
              <p className="mt-1 text-sm font-semibold">
                {missingCount ? "Needs preparation" : "Ready for review"}
              </p>
              <p className="mt-1 text-[10px] text-white/70">
                {missingCount} details remain
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,.8fr)]">
        <div className="min-w-0 space-y-4">
          <section className="min-w-0 rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-saivie-teal">
                  Current pregnancy
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-saivie-plum">
                  Dating &amp; episode
                </h3>
                {!dating.hasEpisode && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No saved pregnancy episode yet
                  </p>
                )}
              </div>
              {canAssign && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    onAssignTask(
                      dating.hasEpisode
                        ? "Review pregnancy episode and dating"
                        : "Establish pregnancy episode from verified history",
                    )
                  }
                >
                  {pending ? "Assigning…" : dating.hasEpisode ? "Assign review" : "Assign episode review"}
                </Button>
              )}
            </div>
            <div className="mt-4 grid gap-4 border-t border-saivie-border pt-4 sm:grid-cols-3">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-saivie-sage text-saivie-teal">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    Recorded LMP
                  </p>
                  <p className="mt-1 text-sm font-semibold text-saivie-plum">
                    {displayDate(dating.lmp)}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {dating.lmpSource}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Cycle length: {dating.cycleLength}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  POG · gestational age
                </p>
                <p className="mt-1 text-sm font-semibold text-saivie-plum">
                  {dating.pog}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {dating.pog === "Not calculated"
                    ? "Needs a valid dating basis"
                    : "Based on the saved dating basis"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  EDD · expected delivery
                </p>
                <p className="mt-1 text-sm font-semibold text-saivie-plum">
                  {displayDate(dating.edd)}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {dating.edd === "Not recorded"
                    ? "Do not infer until confirmed"
                    : "From the saved dating basis"}
                </p>
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-5 text-amber-950">
              <strong>Why this matters:</strong> {dating.explanation}
            </div>
          </section>

          <section className="rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-saivie-teal">
                  Clinical intake
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-saivie-plum">
                  Pregnancy &amp; background details
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Recorded information for clinician review; gaps should be
                  collected by the care team.
                </p>
              </div>
              {!canAssign && onOpenIntake && (
                <Button variant="outline" size="sm" onClick={onOpenIntake}>
                  Update intake details
                </Button>
              )}
            </div>
            <PreVisitFields fields={intakeFields} />
          </section>

          <section className="rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionHeading
                eyebrow="Known vs unknown"
                title="Clinical snapshot"
                icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
              />
              {onViewHistory && (
                <Button variant="outline" size="sm" onClick={onViewHistory}>
                  View full history
                </Button>
              )}
            </div>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <div>
                <h4 className="mb-3 text-sm font-semibold text-saivie-plum">
                  Known from record
                </h4>
                <PreVisitFields fields={knownFields} />
              </div>
              <div>
                <h4 className="mb-3 text-sm font-semibold text-saivie-plum">
                  Must confirm
                </h4>
                <PreVisitFields fields={confirmFields} />
              </div>
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-[#ddd7ff] bg-white p-4 sm:p-5">
            <SectionHeading
              eyebrow="Clinical copilot"
              title="Pre-visit guidance"
              icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
            />
            <div className="mt-4 rounded-xl border border-[#eeeafd] bg-[#faf9ff] p-3">
              <p className="text-xs font-semibold text-saivie-plum">
                Suggested visit focus
              </p>
              <p className="mt-1 text-xs leading-5 text-saivie-plum">
                Confirm pregnancy dating and obstetric history, then assess
                risk against verified records. Missing information alone does
                not establish a risk category.
              </p>
            </div>
            <div className="mt-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Ask first
              </p>
              <div className="space-y-2">
                {[
                  "Was the LMP date certain and were cycles regular?",
                  "Any pain, bleeding, dizziness or fever now?",
                  "Any prior pregnancies, losses, ectopic or surgery?",
                ].map((question, index) => (
                  <button
                    key={question}
                    type="button"
                    onClick={onConsultation}
                    className="flex w-full items-center gap-2 rounded-lg border border-saivie-border px-3 py-2.5 text-left text-xs text-saivie-plum hover:bg-saivie-surface-muted"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#eceaff] text-[10px] font-bold text-[#6258ea]">
                      {index + 1}
                    </span>
                    <span className="flex-1">{question}</span>
                    <span aria-hidden="true">+</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-rose-900">Safety check</p>
                <p className="mt-1 text-[11px] leading-4 text-rose-800">
                  Escalate before routine review if pain, bleeding or
                  hemodynamic symptoms are reported.
                </p>
              </div>
            </div>
            <p className="mt-3 text-[10px] leading-4 text-muted-foreground">
              Suggestions require clinician review. Nothing is added
              automatically.
            </p>
            <Button
              variant="outline"
              className="mt-3 w-full"
              onClick={onConsultation}
            >
              Open consultation
            </Button>
          </section>

          <section className="rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <SectionHeading
                eyebrow="Care team"
                title="Check-in request"
                icon={<FileClock className="h-4 w-4" aria-hidden="true" />}
              />
              <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
                {canAssign ? "Draft" : "Read-only"}
              </span>
            </div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Ask the care team to collect non-clinical details before the
              patient arrives.
            </p>
            {checkInItems.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {checkInItems.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-saivie-border bg-saivie-ivory px-3 py-1.5 text-xs text-saivie-plum"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                No check-in details are outstanding in the available record.
              </p>
            )}
            <Button
              className="mt-4 w-full"
              disabled={!canAssign || pending || checkInItems.length === 0}
              onClick={onSendCheckIn}
            >
              <ClipboardCheck className="mr-2 h-4 w-4" aria-hidden="true" />
              {pending ? "Sending request…" : "Send to care team"}
            </Button>
            {!canAssign && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                Patient details are collected through patient intake or
                reception, not entered here.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
            <SectionHeading
              eyebrow="Visit context"
              title="Appointment"
              icon={<Clock3 className="h-4 w-4" aria-hidden="true" />}
            />
            <dl className="mt-4 space-y-3 text-xs">
              <div>
                <dt className="text-muted-foreground">Next visit</dt>
                <dd className="mt-1 font-semibold text-saivie-plum">
                  {visitContext.appointmentDate
                    ? `${visitContext.appointmentDate === today ? "Today" : displayDate(visitContext.appointmentDate)}${visitContext.appointmentTime ? ` · ${visitContext.appointmentTime}` : ""}`
                    : "No upcoming visit booked"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Visit type</dt>
                <dd className="mt-1 font-semibold text-saivie-plum">
                  {visitContext.visitType}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Last completed visit</dt>
                <dd className="mt-1 font-semibold text-saivie-plum">
                  {visitContext.lastVisit === "None on record"
                    ? visitContext.lastVisit
                    : displayDate(visitContext.lastVisit)}
                </dd>
              </div>
            </dl>
          </section>

          {!!priorityItems.length && (
            <section className="rounded-2xl border border-saivie-border bg-white p-4 sm:p-5">
              <SectionHeading
                eyebrow="Preparation"
                title="Action items"
                icon={<ClipboardCheck className="h-4 w-4" aria-hidden="true" />}
              />
              <ul className="mt-3 space-y-2">
                {priorityItems.map((item, index) => (
                  <li
                    key={item.label}
                    className="flex items-start gap-3 rounded-lg border border-saivie-border px-3 py-2.5"
                  >
                    <span className="mt-0.5 text-[10px] font-bold text-[#6258ea]">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 text-xs text-saivie-plum">
                      {item.label}
                    </span>
                    {canAssign && item.action && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0 px-2 text-[10px] text-saivie-teal"
                        disabled={pending}
                        onClick={() => onAssign(item)}
                      >
                        {pending ? "…" : item.button || "Assign"}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
