import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  clearPcosArea,
  pcosAreaDetail,
  pcosAreaState,
  pcosAreas,
  pcosExaminationSummary,
  setPcosAreaStatus,
  type PcosAreaId,
  type PcosExamination as Exam,
  type PcosExaminationContext,
} from "@/lib/pcosExamination";

type ChoiceKey = "acne" | "excessHair" | "darkPatches" | "thyroidEnlargement" |
  "galactorrhoea" | "abdominalFinding" | "pelvicFinding";
type TextKey = "waistCm";

const choices: Record<ChoiceKey, { label: string; options: string[] }> = {
  acne: { label: "Acne", options: ["None", "Mild", "Moderate", "Severe"] },
  excessHair: { label: "Excess hair", options: ["None", "Mild", "Marked"] },
  darkPatches: { label: "Dark skin patches", options: ["Absent", "Present"] },
  thyroidEnlargement: { label: "Thyroid enlargement", options: ["Absent", "Present"] },
  galactorrhoea: { label: "Galactorrhoea", options: ["Absent", "Present"] },
  abdominalFinding: { label: "Abdominal findings", options: ["Soft, non-tender", "Tender", "Other finding"] },
  pelvicFinding: { label: "Pelvic findings", options: ["No abnormality detected", "Tenderness", "Other finding"] },
};

const areaDescriptions: Record<PcosAreaId, string> = {
  general: "Record the measurements and general findings assessed today.",
  skin: "Normal records no acne, no excess hair and no dark patches.",
  thyroid: "Record whether thyroid enlargement is present or absent.",
  breasts: "Record whether galactorrhoea is present or absent.",
  abdomen: "Record the abdominal findings assessed today.",
  pelvic: "Record pelvic findings only when examined; otherwise mark not examined.",
};

const noteFields: Partial<Record<PcosAreaId, { key: keyof Exam; label: string; placeholder: string }>> = {
  general: { key: "generalNotes", label: "General findings", placeholder: "Additional general examination findings" },
  skin: { key: "skinNotes", label: "Skin findings", placeholder: "Additional skin findings" },
  thyroid: { key: "thyroidNotes", label: "Thyroid findings", placeholder: "Additional thyroid findings" },
  breasts: { key: "breastNotes", label: "Breast findings", placeholder: "Additional breast findings" },
  abdomen: { key: "abdomenNotes", label: "Abdominal findings", placeholder: "Additional abdominal findings" },
  pelvic: { key: "pelvicNotes", label: "Pelvic findings", placeholder: "Additional pelvic findings" },
};

export function PcosExamination({ value, onChange, heightCm, weightKg, bloodPressure, metabolicPrompt }: {
  value: Exam;
  onChange: (value: Exam) => void;
  heightCm?: string | number | null;
  weightKg?: string | number | null;
  bloodPressure?: string;
  metabolicPrompt?: string;
}) {
  const [active, setActive] = useState<PcosAreaId>("general");
  const [notesOpen, setNotesOpen] = useState(Boolean(value.details));
  useEffect(() => {
    if (value.details) setNotesOpen(true);
  }, [value.details]);

  const height = Number(heightCm);
  const weight = Number(weightKg);
  const bmi = Number.isFinite(height) && height > 0 && Number.isFinite(weight) && weight > 0
    ? (weight / ((height / 100) ** 2)).toFixed(1)
    : "";
  const context: PcosExaminationContext = { bmi, bloodPressure };
  const areaIndex = pcosAreas.findIndex((area) => area.id === active);
  const area = pcosAreas[areaIndex];
  const status = value[`${area.id}Status`];
  const notExamined = status === "Not examined";
  const doneCount = pcosAreas.filter((item) => pcosAreaState(value, item) !== "Not recorded").length;
  const update = (key: keyof Exam, next: string) => onChange({ ...value, [key]: next });
  const updateChoice = (key: ChoiceKey, option: string) => {
    if (status === "Normal" && value[key] === option) return;
    if (status === "Normal") {
      onChange({ ...setPcosAreaStatus(value, area, "Abnormal"), [key]: option });
      return;
    }
    onChange({ ...value, [key]: value[key] === option ? "" : option });
  };
  const setStatus = (next: "Normal" | "Abnormal" | "Not examined") => {
    onChange(setPcosAreaStatus(value, area, next));
  };
  const renderChoice = (key: ChoiceKey) => {
    const field = choices[key];
    return <fieldset key={key} className="min-w-0" disabled={notExamined} data-testid={`pcos-${key}`}>
      <legend className="mb-2 text-xs font-semibold text-[#6E655F]">{field.label}</legend>
      <div className="flex flex-wrap gap-2">
        {field.options.map((option) => (
          <button key={option} type="button" aria-pressed={value[key] === option}
            className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-medium ${value[key] === option ? "border-[#E0A124] bg-[#FFF2D3] text-[#6A4B18]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622] hover:bg-[#F8F3E8]"} disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={() => updateChoice(key, option)}>
            {value[key] === option && <span aria-hidden="true" className="mr-1">✓</span>}{option}
          </button>
        ))}
      </div>
    </fieldset>;
  };

  const areaFields: Record<PcosAreaId, React.ReactNode> = {
    general: <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-[#EDE6D8] bg-white/80 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655F]">BMI · from recorded height and weight</p>
        <p className="mt-1 text-sm font-semibold text-[#2A2622]">{bmi ? `${bmi} kg/m²` : "Not recorded"}</p>
      </div>
      <div className="rounded-xl border border-[#EDE6D8] bg-white/80 p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655F]">Blood pressure · today</p>
        <p className="mt-1 text-sm font-semibold text-[#2A2622]">{bloodPressure || "Not recorded"}</p>
      </div>
      <label className="block min-w-0 text-xs font-semibold text-[#6E655F]">
        Waist circumference (cm)
        <Input type="number" min={0} max={300} step={0.1} value={value.waistCm} disabled={notExamined}
          onChange={(event) => update("waistCm", event.target.value)}
          className="mt-2 border-[#E6DECF] bg-[#FEFAF6] text-sm" />
      </label>
    </div>,
    skin: <div className="space-y-4">{renderChoice("acne")}{renderChoice("excessHair")}{renderChoice("darkPatches")}</div>,
    thyroid: <div className="space-y-4">{renderChoice("thyroidEnlargement")}</div>,
    breasts: <div className="space-y-4">{renderChoice("galactorrhoea")}</div>,
    abdomen: <div className="space-y-4">{renderChoice("abdominalFinding")}</div>,
    pelvic: <div className="space-y-4">{renderChoice("pelvicFinding")}</div>,
  };
  const summary = pcosExaminationSummary(value, context);
  const nextArea = pcosAreas[(areaIndex + 1) % pcosAreas.length];

  return <section className="space-y-3" data-testid="pcos-examination">
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(260px,1fr)_minmax(0,1fr)]">
      <nav className="rounded-2xl border border-[#EDE6D8] bg-[#FEFAF6] p-3" aria-label="PCOS examination areas">
        <h3 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6E655F]">Areas</h3>
        <div className="space-y-1.5">
          {pcosAreas.map((item, index) => {
            const itemState = pcosAreaState(value, item);
            const preview = pcosAreaDetail(value, item, context) || itemState;
            return <button key={item.id} type="button" aria-current={active === item.id ? "step" : undefined}
              onClick={() => setActive(item.id)}
              className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left ${active === item.id ? "border-[#E0A124] bg-[#FFF2D3] text-[#6A4B18]" : "border-transparent text-[#2A2622] hover:bg-[#F8F3E8]"}`}
              data-testid={`pcos-area-${item.id}`}>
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
              Area {areaIndex + 1} of {pcosAreas.length} · {pcosAreaState(value, area)}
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
              onClick={() => setStatus(next)}
              className={`min-h-10 rounded-xl border px-3 text-xs font-semibold ${status === next ? "border-[#E0A124] bg-[#FFF2D3] text-[#6A4B18]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622]"}`}>
              {status === next && <span aria-hidden="true" className="mr-1">✓</span>}{next}
            </button>
          ))}
          <button type="button" onClick={() => onChange(clearPcosArea(value, area))}
            className="min-h-10 rounded-xl border border-[#E6DECF] px-3 text-xs text-[#6E655F]">Clear</button>
        </div>

        <p className="text-xs leading-relaxed text-[#6E655F]">{areaDescriptions[area.id]}</p>
        <div className={notExamined ? "space-y-4 opacity-60" : "space-y-4"}>{areaFields[area.id]}</div>
        {area.id === "skin" && metabolicPrompt && (
          <p className="rounded-xl border border-[#E8D8B3] bg-[#FFF9EC] p-3 text-xs leading-relaxed text-[#6A4B18]" data-testid="pcos-examination-metabolic-prompt">
            ✦ {metabolicPrompt}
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
          <p className="mt-1 text-[10px] text-[#6E655F]">{doneCount} of {pcosAreas.length} areas documented · untouched means not recorded</p>
        </div>
        <button type="button" aria-expanded={notesOpen} aria-controls="pcos-examination-notes" onClick={() => setNotesOpen((open) => !open)}
          className="min-h-10 rounded-xl border border-[#E6DECF] bg-white px-3 text-xs font-semibold text-[#6A4B18]">
          {notesOpen ? "Close note" : "+ Add note"}
        </button>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-[#2A2622]" data-testid="pcos-examination-summary">
        {summary || "No examination findings recorded yet."}
      </p>
      <div id="pcos-examination-notes" hidden={!notesOpen} className="mt-3" data-testid="pcos-examination-notes">
        <label className="block text-xs font-semibold text-[#6E655F]">
          Additional examination notes
          <Textarea value={value.details} onChange={(event) => update("details", event.target.value)}
            className="mt-2 min-h-[64px] border-[#E6DECF] bg-white text-sm" placeholder="Additional PCOS examination notes" />
        </label>
      </div>
    </section>
  </section>;
}
