import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  clearPostpartumArea,
  postpartumAreaDetail,
  postpartumAreaState,
  postpartumAreas,
  postpartumExaminationSummary,
  setPostpartumAreaStatus,
  type PostpartumAreaId,
  type PostpartumExamination as Exam,
} from "@/lib/postpartumExamination";

type ChoiceKey = "pallor" | "dressing" | "tenderness" | "infection" | "feeding" | "breastCondition" |
  "involution" | "lochia" | "legSwelling" | "calfTenderness" | "epdsCompleted";
type TextKey = "temperature" | "pulse" | "epdsScore";

const choices: Record<ChoiceKey, { label: string; options: string[] }> = {
  pallor: { label: "Pallor", options: ["Not assessed", "Absent", "Present"] },
  dressing: { label: "Dressing", options: ["Dry & intact", "Ooze", "Redness"] },
  tenderness: { label: "Tenderness", options: ["None", "Mild", "Moderate", "Severe"] },
  infection: { label: "Signs of infection", options: ["None", "Present"] },
  feeding: { label: "Feeding", options: ["Breastfeeding", "Mixed feeding", "Formula feeding", "Feeding difficulty"] },
  breastCondition: { label: "Breast condition", options: ["Soft", "Engorged", "Nipple concern", "Other"] },
  involution: { label: "Uterine involution", options: ["Appropriate", "Delayed", "Not assessed"] },
  lochia: { label: "Lochia", options: ["Normal", "Heavy", "Foul-smelling", "Not assessed"] },
  legSwelling: { label: "Leg swelling", options: ["Absent", "Present", "Not assessed"] },
  calfTenderness: { label: "Calf tenderness", options: ["Absent", "Present", "Not assessed"] },
  epdsCompleted: { label: "Mood screen", options: ["Not completed", "Completed"] },
};

const textFields: Record<TextKey, { label: string; type: "number"; min?: number; max?: number; step?: number }> = {
  temperature: { label: "Temperature (°C)", type: "number", min: 30, max: 45, step: 0.1 },
  pulse: { label: "Pulse (bpm)", type: "number", min: 0, max: 300, step: 1 },
  epdsScore: { label: "EPDS score (0–30)", type: "number", min: 0, max: 30, step: 1 },
};

const areaDescriptions: Record<PostpartumAreaId, string> = {
  general: "Record the general observations assessed today.",
  wound: "Record the wound findings assessed today. Normal does not prefill individual findings.",
  breasts: "Record feeding and breast findings assessed today.",
  uterus: "Record uterine involution and lochia findings assessed today.",
  legs: "Record leg findings assessed today.",
  mood: "Record whether EPDS was completed and enter the score only when available.",
};

const noteFields: Partial<Record<PostpartumAreaId, { key: keyof Exam; label: string; placeholder: string }>> = {
  general: { key: "generalNotes", label: "General findings", placeholder: "Additional general examination findings" },
  wound: { key: "woundNotes", label: "Wound findings", placeholder: "Additional wound findings" },
  breasts: { key: "breastNotes", label: "Breast findings", placeholder: "Additional breast findings" },
  uterus: { key: "uterusNotes", label: "Uterus and lochia findings", placeholder: "Additional findings" },
  legs: { key: "legNotes", label: "Leg findings", placeholder: "Additional leg findings" },
  mood: { key: "moodNotes", label: "Mood screening notes", placeholder: "Additional mood screening notes" },
};

export function PostpartumExamination({ value, onChange }: {
  value: Exam;
  onChange: (value: Exam) => void;
}) {
  const [active, setActive] = useState<PostpartumAreaId>("general");
  const [notesOpen, setNotesOpen] = useState(Boolean(value.details));
  useEffect(() => {
    if (value.details) setNotesOpen(true);
  }, [value.details]);
  const areaIndex = postpartumAreas.findIndex((area) => area.id === active);
  const area = postpartumAreas[areaIndex];
  const status = value[`${area.id}Status`];
  const notExamined = status === "Not examined";
  const doneCount = postpartumAreas.filter((item) => postpartumAreaState(value, item) !== "Not recorded").length;
  const update = (key: keyof Exam, next: string) => onChange({ ...value, [key]: next });
  const updateChoice = (key: ChoiceKey, option: string) => {
    const next = value[key] === option ? "" : option;
    const updated = { ...value, [key]: next };
    if (key === "epdsCompleted" && next !== "Completed") updated.epdsScore = "";
    onChange(updated);
  };
  const renderChoice = (key: ChoiceKey) => {
    const field = choices[key];
    return <fieldset key={key} className="min-w-0" disabled={notExamined} data-testid={`postpartum-${key}`}>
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
  const renderText = (key: TextKey) => {
    const field = textFields[key];
    return <label key={key} className="block min-w-0 text-xs font-semibold text-[#6E655F]">
      {field.label}
      <Input type={field.type} min={field.min} max={field.max} step={field.step} value={value[key]}
        disabled={notExamined || (key === "epdsScore" && value.epdsCompleted !== "Completed")}
        onChange={(event) => update(key, event.target.value)}
        className="mt-2 border-[#E6DECF] bg-[#FEFAF6] text-sm" />
    </label>;
  };
  const noteField = noteFields[area.id];
  const hasMoodScreen = area.id === "mood" && value.epdsCompleted === "Completed";
  const areaFields: Record<PostpartumAreaId, React.ReactNode> = {
    general: <div className="grid gap-4 sm:grid-cols-2">{renderText("temperature")}{renderText("pulse")}{renderChoice("pallor")}</div>,
    wound: <div className="space-y-4">{renderChoice("dressing")}{renderChoice("tenderness")}{renderChoice("infection")}</div>,
    breasts: <div className="space-y-4">{renderChoice("feeding")}{renderChoice("breastCondition")}</div>,
    uterus: <div className="space-y-4">{renderChoice("involution")}{renderChoice("lochia")}</div>,
    legs: <div className="space-y-4">{renderChoice("legSwelling")}{renderChoice("calfTenderness")}</div>,
    mood: <div className="space-y-4">{renderChoice("epdsCompleted")}{hasMoodScreen && renderText("epdsScore")}</div>,
  };
  const summary = postpartumExaminationSummary(value).replace(/^Postpartum assessment:\n/, "");
  const nextArea = postpartumAreas[(areaIndex + 1) % postpartumAreas.length];

  return <section className="space-y-3" data-testid="postpartum-examination">
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(260px,1fr)_minmax(0,1fr)]">
      <nav className="rounded-2xl border border-[#EDE6D8] bg-[#FEFAF6] p-3" aria-label="Postpartum examination areas">
        <h3 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E655F]">Areas</h3>
        <div className="space-y-1.5">
          {postpartumAreas.map((item, index) => {
            const itemState = postpartumAreaState(value, item);
            const preview = postpartumAreaDetail(value, item) || itemState;
            return <button key={item.id} type="button" aria-current={active === item.id ? "step" : undefined}
              onClick={() => setActive(item.id)}
              className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left ${active === item.id ? "border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]" : "border-transparent text-[#2A2622] hover:bg-[#F8F3E8]"}`}
              data-testid={`postpartum-area-${item.id}`}>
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
              Area {areaIndex + 1} of {postpartumAreas.length} · {status || "Not recorded"}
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
              onClick={() => onChange(setPostpartumAreaStatus(value, area, next))}
              className={`min-h-10 rounded-xl border px-3 text-xs font-semibold ${status === next ? "border-[#9B6B8C] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622]"}`}>
              {status === next && <span aria-hidden="true" className="mr-1">✓</span>}{next}
            </button>
          ))}
          <button type="button" onClick={() => onChange(clearPostpartumArea(value, area))}
            className="min-h-10 rounded-xl border border-[#E6DECF] px-3 text-xs text-[#6E655F]">Clear</button>
        </div>

        <p className="text-xs leading-relaxed text-[#6E655F]">{areaDescriptions[area.id]}</p>
        <div className={notExamined ? "space-y-4 opacity-60" : "space-y-4"}>{areaFields[area.id]}</div>
        {noteField && <label className="block text-xs font-semibold text-[#6E655F]">
          {noteField.label}
          <Textarea value={value[noteField.key]} disabled={notExamined}
            onChange={(event) => update(noteField.key, event.target.value)}
            className="mt-2 min-h-[72px] border-[#E6DECF] bg-[#FEFAF6] text-sm"
            placeholder={noteField.placeholder} />
        </label>}
        {area.id === "mood" && <p className="text-[10px] text-[#6E655F]">A score is recorded only when the screen is completed; no score is inferred.</p>}
      </div>
    </div>

    <section className="rounded-2xl border border-[#EDE6D8] bg-[#FEFAF6] p-4" aria-label="Note from your findings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E655F]">Note from your findings</p>
          <p className="mt-1 text-[10px] text-[#6E655F]">{doneCount} of {postpartumAreas.length} areas documented · untouched means not recorded</p>
        </div>
        <button type="button" aria-expanded={notesOpen} aria-controls="postpartum-examination-notes" onClick={() => setNotesOpen((open) => !open)}
          className="min-h-10 rounded-xl border border-[#E6DECF] bg-white px-3 text-xs font-semibold text-[#6A3B5C]">
          {notesOpen ? "Close note" : "+ Add note"}
        </button>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-[#2A2622]" data-testid="postpartum-examination-summary">
        {summary || "No examination findings recorded yet."}
      </p>
      <div id="postpartum-examination-notes" hidden={!notesOpen} className="mt-3" data-testid="postpartum-examination-notes">
        <label className="block text-xs font-semibold text-[#6E655F]">
          Additional examination notes
          <Textarea value={value.details} onChange={(event) => update("details", event.target.value)}
            className="mt-2 min-h-[64px] border-[#E6DECF] bg-white text-sm" placeholder="Additional postpartum examination notes" />
        </label>
      </div>
    </section>
  </section>;
}
