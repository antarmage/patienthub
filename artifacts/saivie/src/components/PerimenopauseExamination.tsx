import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  clearPerimenopauseArea,
  perimenopauseAreaDetail,
  perimenopauseAreaState,
  perimenopauseAreas,
  perimenopauseExaminationSummary,
  setPerimenopauseAreaStatus,
  type PerimenopauseAreaId,
  type PerimenopauseExamination as Exam,
  type PerimenopauseExaminationContext,
} from "@/lib/perimenopauseExamination";

type ChoiceKey = "thyroidEnlargement" | "breastFinding" | "abdominalFinding" | "uterusSize" |
  "adnexa" | "pelvicTenderness" | "speculumFinding" | "papAction";

const choices: Record<ChoiceKey, { label: string; options: string[] }> = {
  thyroidEnlargement: { label: "Thyroid enlargement", options: ["Absent", "Present"] },
  breastFinding: { label: "Breast findings", options: ["No lump", "Lump noted", "Other finding"] },
  abdominalFinding: { label: "Abdominal findings", options: ["Soft, non-tender", "Tender", "Other finding"] },
  uterusSize: { label: "Uterus", options: ["Normal size", "Enlarged", "Fibroid suspected"] },
  adnexa: { label: "Adnexa", options: ["Clear", "Mass"] },
  pelvicTenderness: { label: "Tenderness", options: ["None", "Present"] },
  speculumFinding: { label: "Speculum findings", options: ["No abnormality seen", "Abnormality seen", "Not performed"] },
  papAction: { label: "Pap smear", options: ["Not done today", "Sample collected today", "Result reviewed"] },
};

const areaDescriptions: Record<PerimenopauseAreaId, string> = {
  general: "Review today's recorded blood pressure and BMI; add any general examination findings.",
  thyroid: "Record whether thyroid enlargement is present or absent.",
  breasts: "Record the breast findings assessed today.",
  abdomen: "Record the abdominal findings assessed today.",
  pelvic: "Record uterine size, adnexal findings and tenderness only when examined.",
  speculumPap: "Record speculum findings and any Pap action taken. A recorded history does not mean a test was performed today.",
};

const noteFields: Partial<Record<PerimenopauseAreaId, { key: keyof Exam; label: string; placeholder: string }>> = {
  general: { key: "generalNotes", label: "General findings", placeholder: "Additional general examination findings" },
  thyroid: { key: "thyroidNotes", label: "Thyroid findings", placeholder: "Additional thyroid findings" },
  breasts: { key: "breastNotes", label: "Breast findings", placeholder: "Additional breast findings" },
  abdomen: { key: "abdomenNotes", label: "Abdominal findings", placeholder: "Additional abdominal findings" },
  pelvic: { key: "pelvicNotes", label: "Pelvic findings", placeholder: "Additional pelvic findings" },
  speculumPap: { key: "speculumNotes", label: "Speculum / Pap notes", placeholder: "Additional findings or follow-up notes" },
};

export function PerimenopauseExamination({ value, onChange, bloodPressure, bmi, lastPap }: {
  value: Exam;
  onChange: (value: Exam) => void;
  bloodPressure?: string;
  bmi?: string;
  lastPap?: string;
}) {
  const [active, setActive] = useState<PerimenopauseAreaId>("general");
  const [notesOpen, setNotesOpen] = useState(Boolean(value.details));
  useEffect(() => {
    if (value.details) setNotesOpen(true);
  }, [value.details]);

  const context: PerimenopauseExaminationContext = { bloodPressure, bmi, lastPap };
  const areaIndex = perimenopauseAreas.findIndex((area) => area.id === active);
  const area = perimenopauseAreas[areaIndex];
  const status = value[`${area.id}Status`];
  const notExamined = status === "Not examined";
  const doneCount = perimenopauseAreas.filter((item) => perimenopauseAreaState(value, item) !== "Not recorded").length;
  const update = (key: keyof Exam, next: string) => onChange({ ...value, [key]: next });
  const updateChoice = (key: ChoiceKey, option: string) => {
    if (status === "Normal" && value[key] === option) return;
    if (status === "Normal") {
      onChange({ ...setPerimenopauseAreaStatus(value, area, "Abnormal"), [key]: option });
      return;
    }
    onChange({ ...value, [key]: value[key] === option ? "" : option });
  };
  const renderChoice = (key: ChoiceKey) => {
    const field = choices[key];
    return <fieldset key={key} className="min-w-0" disabled={notExamined} data-testid={`perimenopause-${key}`}>
      <legend className="mb-2 text-xs font-semibold text-[#6E655F]">{field.label}</legend>
      <div className="flex flex-wrap gap-2">
        {field.options.map((option) => (
          <button key={option} type="button" aria-pressed={value[key] === option}
            className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-medium ${value[key] === option ? "border-[#9B6B8C] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622] hover:bg-[#F8F3E8]"} disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={() => updateChoice(key, option)}>
            {value[key] === option && <span aria-hidden="true" className="mr-1">✓</span>}{option}
          </button>
        ))}
      </div>
    </fieldset>;
  };
  const areaFields: Record<PerimenopauseAreaId, React.ReactNode> = {
    general: <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-[#EDE6D8] bg-white/80 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655F]">Blood pressure · today</p>
        <p className="mt-1 text-sm font-semibold text-[#2A2622]">{bloodPressure || "Not recorded"}</p>
      </div>
      <div className="rounded-xl border border-[#EDE6D8] bg-white/80 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655F]">BMI · recorded height and weight</p>
        <p className="mt-1 text-sm font-semibold text-[#2A2622]">{bmi ? `${bmi} kg/m²` : "Not recorded"}</p>
      </div>
    </div>,
    thyroid: <div className="space-y-4">{renderChoice("thyroidEnlargement")}</div>,
    breasts: <div className="space-y-4">{renderChoice("breastFinding")}</div>,
    abdomen: <div className="space-y-4">{renderChoice("abdominalFinding")}</div>,
    pelvic: <div className="space-y-4">{renderChoice("uterusSize")}{renderChoice("adnexa")}{renderChoice("pelvicTenderness")}</div>,
    speculumPap: <div className="space-y-4">{renderChoice("speculumFinding")}{renderChoice("papAction")}</div>,
  };
  const summary = perimenopauseExaminationSummary(value, context);
  const nextArea = perimenopauseAreas[(areaIndex + 1) % perimenopauseAreas.length];

  return <section className="space-y-3" data-testid="perimenopause-examination">
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(260px,1fr)_minmax(0,1fr)]">
      <nav className="rounded-2xl border border-[#EDE6D8] bg-[#FEFAF6] p-3" aria-label="Perimenopause examination areas">
        <h3 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E655F]">Areas</h3>
        <div className="space-y-1.5">
          {perimenopauseAreas.map((item, index) => {
            const itemState = perimenopauseAreaState(value, item);
            const preview = perimenopauseAreaDetail(value, item, context) || itemState;
            return <button key={item.id} type="button" aria-current={active === item.id ? "step" : undefined}
              onClick={() => setActive(item.id)}
              className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left ${active === item.id ? "border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]" : "border-transparent text-[#2A2622] hover:bg-[#F8F3E8]"}`}
              data-testid={`perimenopause-area-${item.id}`}>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold">{index + 1} · {item.label}</span>
                <span className="mt-0.5 block truncate text-[10px] text-[#6E655F]">{preview}</span>
              </span>
            </button>;
          })}
        </div>
      </nav>

      <div role="region" aria-label="Examination area" className="min-w-0 space-y-4 rounded-2xl border border-[#EDE6D8] bg-[#FEFAF6] p-4 sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E655F]">
              Area {areaIndex + 1} of {perimenopauseAreas.length} · {perimenopauseAreaState(value, area)}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-[#2A2622]">{area.label}</h2>
          </div>
          <button type="button" onClick={() => setActive(nextArea.id)}
            className="min-h-10 rounded-xl bg-[#252822] px-4 text-xs font-semibold text-white hover:bg-[#3A3D36]">
            Next: {nextArea.label} →
          </button>
        </header>

        <div className="flex flex-wrap gap-2" role="group" aria-label={`Status for ${area.label}`}>
          {(["Normal", "Abnormal", "Not examined"] as const).map((next) => (
            <button key={next} type="button" aria-pressed={status === next}
              onClick={() => onChange(setPerimenopauseAreaStatus(value, area, next))}
              className={`min-h-10 rounded-xl border px-3 text-xs font-semibold ${status === next ? "border-[#9B6B8C] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622]"}`}>
              {status === next && <span aria-hidden="true" className="mr-1">✓</span>}{next}
            </button>
          ))}
          <button type="button" onClick={() => onChange(clearPerimenopauseArea(value, area))}
            className="min-h-10 rounded-xl border border-[#E6DECF] px-3 text-xs text-[#6E655F]">Clear</button>
        </div>

        <p className="text-xs leading-relaxed text-[#6E655F]">{areaDescriptions[area.id]}</p>
        <div className={notExamined ? "space-y-4 opacity-60" : "space-y-4"}>{areaFields[area.id]}</div>
        {area.id === "speculumPap" && (
          <p className="rounded-xl border border-[#EDE6D8] bg-white/80 p-3 text-xs text-[#6E655F]" data-testid="perimenopause-pap-context">
            {lastPap && lastPap !== "Not recorded"
              ? `Last Pap smear on record: ${lastPap}. Review whether screening is due based on age and local guidance.`
              : "Pap smear history is not recorded. Verify the patient's screening history; no due date is inferred."}
          </p>
        )}
        {noteFields[area.id] && <label className="block text-xs font-semibold text-[#6E655F]">
          {noteFields[area.id]?.label}
          <Textarea value={value[noteFields[area.id]!.key]} disabled={notExamined}
            onChange={(event) => update(noteFields[area.id]!.key, event.target.value)}
            className="mt-2 min-h-[72px] border-[#E6DECF] bg-[#FEFAF6] text-sm"
            placeholder={noteFields[area.id]?.placeholder} />
        </label>}
      </div>
    </div>

    <section className="rounded-2xl border border-[#EDE6D8] bg-[#FEFAF6] p-4" aria-label="Note from your findings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E655F]">Note from your findings</p>
          <p className="mt-1 text-[10px] text-[#6E655F]">{doneCount} of {perimenopauseAreas.length} areas documented · untouched means not recorded</p>
        </div>
        <button type="button" aria-expanded={notesOpen} aria-controls="perimenopause-examination-notes" onClick={() => setNotesOpen((open) => !open)}
          className="min-h-10 rounded-xl border border-[#E6DECF] bg-white px-3 text-xs font-semibold text-[#6A3B5C]">
          {notesOpen ? "Close note" : "+ Add note"}
        </button>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-[#2A2622]" data-testid="perimenopause-examination-summary">
        {summary || "No examination findings recorded yet."}
      </p>
      <div id="perimenopause-examination-notes" hidden={!notesOpen} className="mt-3" data-testid="perimenopause-examination-notes">
        <label className="block text-xs font-semibold text-[#6E655F]">
          Additional examination notes
          <Textarea value={value.details} onChange={(event) => update("details", event.target.value)}
            className="mt-2 min-h-[64px] border-[#E6DECF] bg-white text-sm" placeholder="Additional perimenopause examination notes" />
        </label>
      </div>
    </section>
  </section>;
}
