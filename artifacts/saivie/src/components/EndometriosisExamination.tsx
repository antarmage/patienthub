import React, { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import {
  clearEndometriosisArea,
  endometriosisAreaDetail,
  endometriosisAreaState,
  endometriosisAreas,
  endometriosisChoices,
  endometriosisExaminationHint,
  endometriosisExaminationSummary,
  setEndometriosisAreaStatus,
  type EndometriosisAreaId,
  type EndometriosisExamination as Exam,
} from "@/lib/endometriosisExamination";

const choiceFields: Record<EndometriosisAreaId, string[]> = {
  general: ["bpFinding", "pallor"],
  abdomen: ["abdomen"],
  genitalia: ["skin"],
  speculum: ["cervix", "lesions"],
  bimanual: ["uterusMobility", "nodularity", "adnexa"],
  scan: ["cyst", "cystSize", "ovaryMobility"],
};

const noteFields: Record<EndometriosisAreaId, keyof Exam> = {
  general: "generalNotes", abdomen: "abdomenNotes", genitalia: "genitaliaNotes",
  speculum: "speculumNotes", bimanual: "bimanualNotes", scan: "scanNotes",
};

const normalDescriptions: Record<EndometriosisAreaId, string> = {
  general: "BP normal and no pallor",
  abdomen: "soft, non-tender",
  genitalia: "skin normal",
  speculum: "cervix healthy and no visible lesions",
  bimanual: "a mobile uterus, no nodules and clear, non-tender adnexa",
  scan: "no cyst seen and mobile ovaries",
};

export function EndometriosisExamination({ value, onChange }: { value: Exam; onChange: (value: Exam) => void }) {
  const [active, setActive] = useState<EndometriosisAreaId>("general");
  const [notesOpen, setNotesOpen] = useState(Boolean(value.details));
  const areaIndex = endometriosisAreas.findIndex((item) => item.id === active);
  const area = endometriosisAreas[areaIndex];
  const status = value[`${area.id}Status`];
  const notExamined = status === "Not examined";
  const doneCount = endometriosisAreas.filter((item) => endometriosisAreaState(value, item) !== "Not recorded").length;
  const nextArea = endometriosisAreas[(areaIndex + 1) % endometriosisAreas.length];
  const hint = endometriosisExaminationHint(value);

  const updateChoice = (key: string, option: string) => {
    const field = key as keyof Exam;
    if (status === "Normal" && value[field] === option) return;
    if (status === "Normal") {
      onChange({ ...setEndometriosisAreaStatus(value, area, "Abnormal"), [field]: option });
      return;
    }
    onChange({ ...value, [field]: value[field] === option ? "" : option });
  };

  return <section className="space-y-[10px]" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }} data-testid="endometriosis-examination">
    <div className="grid gap-[14px] lg:grid-cols-[320px_minmax(0,1fr)]">
      <nav className="rounded-[22px] border border-[#EDE6D8] bg-[#FEFAF6] p-3" aria-label="Examination areas">
        <div className="space-y-1.5">
          {endometriosisAreas.map((item, index) => {
            const itemState = endometriosisAreaState(value, item);
            const preview = endometriosisAreaDetail(value, item) || itemState;
            return <button key={item.id} type="button" aria-current={active === item.id ? "step" : undefined}
              onClick={() => setActive(item.id)}
              className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-[14px] py-1 text-left ${active === item.id ? "border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C] shadow-[0_0_0_3px_#E3C7D6]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622] hover:bg-[#F8F3E8]"}`}
              data-testid={`endometriosis-area-${item.id}`}>
              <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-full ${itemState === "Not recorded" || itemState === "Not examined" ? "border-[1.5px] border-dashed border-[#A89F92]" : itemState === "Abnormal" ? "bg-[#E0A020]" : "bg-[#7A4A6B]"}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold leading-[1.4]">{index + 1} · {item.label}</span>
                <span className="block truncate text-[13px] leading-[1.4] text-[#6E655F]">{preview}</span>
              </span>
            </button>;
          })}
        </div>
      </nav>

      <div role="region" aria-label="Examination area" className="min-w-0 space-y-3 rounded-[22px] border border-[#EDE6D8] bg-[#FEFAF6] px-4 py-3">
        <header className="flex min-h-12 flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[12px] font-bold uppercase leading-[1.4] tracking-[0.14em] text-[#6E655F]">
              Area {areaIndex + 1} of {endometriosisAreas.length} · <span className={status === "Abnormal" ? "text-[#974946]" : "text-[#6A3B5C]"}>{endometriosisAreaState(value, area)}</span>
            </p>
            <h2 className="text-[26px] font-semibold leading-[1.4] text-[#2A2622]">{area.label}</h2>
          </div>
          <button type="button" onClick={() => setActive(nextArea.id)}
            className="min-h-[52px] rounded-2xl bg-[#252822] px-[22px] text-[17px] font-semibold text-white hover:bg-[#3A3D36]">
            Next: {nextArea.label} →
          </button>
        </header>

        <div className="flex flex-wrap gap-2" role="group" aria-label={`Status for ${area.label}`}>
          {(["Normal", "Abnormal", "Not examined"] as const).map((next) => (
            <button key={next} type="button" aria-pressed={status === next}
              onClick={() => onChange(setEndometriosisAreaStatus(value, area, next))}
              className={`min-h-12 min-w-[110px] flex-1 rounded-2xl border px-2 text-[18px] ${status === next ? "border-[#7A4A6B] bg-[#F4E8EE] font-semibold text-[#6A3B5C]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622]"}`}>
              {next}
            </button>
          ))}
          <button type="button" onClick={() => onChange(clearEndometriosisArea(value, area))}
            className="min-h-12 px-3 text-[15px] font-semibold text-[#7A4A6B] underline">Clear</button>
        </div>

        <p className="text-[14px] leading-[1.4] text-[#6E655F]">Normal records {normalDescriptions[area.id]}.</p>

        <div className={`space-y-3 ${notExamined ? "opacity-60" : ""}`}>
          {choiceFields[area.id].map((key) => {
            const field = endometriosisChoices[key];
            return <fieldset key={key} className="min-w-0" disabled={notExamined} data-testid={`endometriosis-${key}`}>
              <legend className="mb-1 text-[15px] font-semibold leading-[1.4] text-[#6E655F]">{field.label}</legend>
              <div className="flex flex-wrap gap-2">
                {field.options.map((option) => (
                  <button key={option} type="button" aria-pressed={value[key as keyof Exam] === option}
                    className={`min-h-12 min-w-[110px] flex-1 rounded-2xl border px-2 py-2 text-[17px] leading-[1.3] ${value[key as keyof Exam] === option ? "border-[#7A4A6B] bg-[#F4E8EE] font-semibold text-[#6A3B5C]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622] hover:bg-[#F8F3E8]"} disabled:cursor-not-allowed disabled:opacity-50`}
                    onClick={() => updateChoice(key, option)}>
                    {option}
                  </button>
                ))}
              </div>
            </fieldset>;
          })}
        </div>

        {hint && !notExamined && (area.id === "bimanual" || area.id === "scan") && (
          <p className="rounded-[14px] bg-[#F6ECF1] px-[14px] py-2 text-[15px] font-medium leading-[1.4] text-[#6A3B5C]" data-testid="endometriosis-hint">✦ {hint}</p>
        )}

        <label className="block text-xs font-semibold text-[#6E655F]">
          Additional {area.label.toLowerCase()} notes
          <Textarea value={value[noteFields[area.id]]} disabled={notExamined}
            onChange={(event) => onChange({ ...value, [noteFields[area.id]]: event.target.value })}
            className="mt-2 min-h-[72px] border-[#E6DECF] bg-[#FEFAF6] text-sm" placeholder={`Additional ${area.label.toLowerCase()} findings`} />
        </label>
      </div>
    </div>

    <section className="rounded-[18px] border border-[#EDE6D8] bg-[#FEFAF6] px-4 py-2.5" aria-label="Note from your findings">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] font-bold uppercase leading-[1.4] tracking-[0.14em] text-[#7A4A6B]">Note from your findings <span className="normal-case font-medium tracking-normal text-[#6E655F]">· {doneCount} of {endometriosisAreas.length} areas documented · untouched means not recorded</span></p>
        <button type="button" aria-expanded={notesOpen} onClick={() => setNotesOpen((open) => !open)}
          className="min-h-10 rounded-xl border border-[#E3C7D6] bg-[#F6ECF1] px-[14px] text-[14px] font-semibold text-[#6A3B5C]">
          {notesOpen ? "Close note" : "+ Add note"}
        </button>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-[18px] gap-y-0.5 whitespace-pre-wrap text-[14px] leading-[1.4] text-[#2A2622]" data-testid="endometriosis-examination-summary">
        {endometriosisExaminationSummary(value) ? <>
          {endometriosisAreas.map((item) => {
            const state = endometriosisAreaState(value, item);
            if (state === "Not recorded") return null;
            const detail = endometriosisAreaDetail(value, item);
            return <span key={item.id}><strong className="font-semibold">{item.label}:</strong> {state}{detail ? ` · ${detail}` : ""}</span>;
          })}
          {value.details.trim() && <span><strong className="font-semibold">Additional examination notes:</strong> {value.details.trim()}</span>}
        </> : "No examination findings recorded yet."}
      </div>
      <div hidden={!notesOpen} className="mt-3">
        <label className="block text-xs font-semibold text-[#6E655F]">
          Additional examination notes
          <Textarea value={value.details} onChange={(event) => onChange({ ...value, details: event.target.value })}
            className="mt-2 min-h-[64px] border-[#E6DECF] bg-white text-sm" placeholder="Additional examination notes" />
        </label>
      </div>
    </section>
  </section>;
}
