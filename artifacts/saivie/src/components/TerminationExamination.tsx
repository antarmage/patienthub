import React, { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import {
  clearTerminationArea,
  setTerminationAreaStatus,
  terminationAntiDNeeded,
  terminationAreaDetail,
  terminationAreaState,
  terminationAreas,
  terminationChoices,
  terminationExaminationSummary,
  type TerminationAreaId,
  type TerminationExamination as Exam,
  type TerminationExaminationContext,
} from "@/lib/terminationExamination";

const areaDescriptions: Record<TerminationAreaId, string> = {
  scan: "Record where the pregnancy is and whether a heartbeat is seen. Normal records inside the uterus with a heartbeat.",
  general: "Review today's blood pressure and look for pallor.",
  abdomen: "Record the abdominal and pelvic findings and whether size matches dates.",
  rh: "Normal records Rh positive.",
  hb: "Record the haemoglobin band and any signs of infection.",
  history: "Note any medical history that affects the choice or safety of care.",
};

const choiceFields: Record<TerminationAreaId, string[]> = {
  scan: ["scanLocation", "heartbeat", "gestationBand"],
  general: ["bpFinding", "pallor"],
  abdomen: ["abdominalFinding", "uterusSize"],
  rh: ["rhGroup"],
  hb: ["hbLevel", "infection"],
  history: [],
};

const noteFields: Record<TerminationAreaId, { key: keyof Exam; placeholder: string }> = {
  scan: { key: "scanNotes", placeholder: "Additional scan findings" },
  general: { key: "generalNotes", placeholder: "Additional general findings" },
  abdomen: { key: "pelvicNotes", placeholder: "Additional abdominal or pelvic findings" },
  rh: { key: "rhNotes", placeholder: "Additional blood group notes" },
  hb: { key: "hbNotes", placeholder: "Additional notes" },
  history: { key: "historyNotes", placeholder: "Medical history relevant to today's decision" },
};

export function TerminationExamination({ value, onChange, bloodPressure, bloodGroup }: {
  value: Exam;
  onChange: (value: Exam) => void;
  bloodPressure?: string;
  bloodGroup?: string;
}) {
  const [active, setActive] = useState<TerminationAreaId>("scan");
  const [notesOpen, setNotesOpen] = useState(Boolean(value.details));
  const context: TerminationExaminationContext = { bloodPressure, bloodGroup };
  const areaIndex = terminationAreas.findIndex((item) => item.id === active);
  const area = terminationAreas[areaIndex];
  const status = value[`${area.id}Status`];
  const notExamined = status === "Not examined";
  const doneCount = terminationAreas.filter((item) => terminationAreaState(value, item) !== "Not recorded").length;
  const nextArea = terminationAreas[(areaIndex + 1) % terminationAreas.length];
  const note = noteFields[area.id];
  const antiD = terminationAntiDNeeded(value, context);

  const updateChoice = (key: string, option: string) => {
    const field = key as keyof Exam;
    if (status === "Normal" && value[field] === option) return;
    if (status === "Normal") {
      onChange({ ...setTerminationAreaStatus(value, area, "Abnormal"), [field]: option });
      return;
    }
    onChange({ ...value, [field]: value[field] === option ? "" : option });
  };

  return <section className="space-y-[10px]" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }} data-testid="termination-examination">
    <div className="grid gap-[14px] lg:grid-cols-[320px_minmax(0,1fr)]">
      <nav className="rounded-[22px] border border-[#EDE6D8] bg-[#FEFAF6] p-3" aria-label="Termination examination areas">
        <div className="space-y-1.5">
          {terminationAreas.map((item, index) => {
            const itemState = terminationAreaState(value, item);
            const preview = terminationAreaDetail(value, item) || itemState;
            return <button key={item.id} type="button" aria-current={active === item.id ? "step" : undefined}
              onClick={() => setActive(item.id)}
              className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-[14px] py-1 text-left ${active === item.id ? "border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C] shadow-[0_0_0_3px_#E3C7D6]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622] hover:bg-[#F8F3E8]"}`}
              data-testid={`termination-area-${item.id}`}>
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
              Area {areaIndex + 1} of {terminationAreas.length} · <span className={status === "Abnormal" ? "text-[#974946]" : "text-[#6A3B5C]"}>{terminationAreaState(value, area)}</span>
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
              onClick={() => onChange(setTerminationAreaStatus(value, area, next))}
              className={`min-h-12 min-w-[110px] flex-1 rounded-2xl border px-2 text-[18px] ${status === next ? "border-[#7A4A6B] bg-[#F4E8EE] font-semibold text-[#6A3B5C]" : "border-[#E6DECF] bg-[#FEFAF6] text-[#2A2622]"}`}>
              {next}
            </button>
          ))}
          <button type="button" onClick={() => onChange(clearTerminationArea(value, area))}
            className="min-h-12 px-3 text-[15px] font-semibold text-[#7A4A6B] underline">Clear</button>
        </div>

        <p className="text-[14px] leading-[1.4] text-[#6E655F]">{areaDescriptions[area.id]}</p>

        {area.id === "general" && (
          <div className="rounded-xl border border-[#EDE6D8] bg-white/80 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655F]">Blood pressure · today</p>
            <p className="mt-1 text-sm font-semibold text-[#2A2622]">{bloodPressure || "Not recorded"}</p>
          </div>
        )}

        <div className={`space-y-3 ${notExamined ? "opacity-60" : ""}`}>
          {choiceFields[area.id].map((key) => {
            const field = terminationChoices[key];
            return <fieldset key={key} className="min-w-0" disabled={notExamined} data-testid={`termination-${key}`}>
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

        {area.id === "rh" && antiD && (
          <p className="rounded-[14px] bg-[#F6ECF1] px-[14px] py-2 text-[15px] font-medium leading-[1.4] text-[#6A3B5C]" data-testid="termination-anti-d">
            ✦ {value.rhGroup ? "Rh negative" : `Blood group on file: ${bloodGroup}`}. Anti-D is needed, per your protocol.
          </p>
        )}

        <label className="block text-xs font-semibold text-[#6E655F]">
          {area.id === "history" ? "Medical history" : `Additional ${area.label.toLowerCase()} notes`}
          <Textarea value={value[note.key]} disabled={notExamined}
            onChange={(event) => onChange({ ...value, [note.key]: event.target.value })}
            className="mt-2 min-h-[72px] border-[#E6DECF] bg-[#FEFAF6] text-sm" placeholder={note.placeholder} />
        </label>
      </div>
    </div>

    <section className="rounded-[18px] border border-[#EDE6D8] bg-[#FEFAF6] px-4 py-2.5" aria-label="Note from your findings">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] font-bold uppercase leading-[1.4] tracking-[0.14em] text-[#7A4A6B]">Note from your findings <span className="normal-case font-medium tracking-normal text-[#6E655F]">· {doneCount} of {terminationAreas.length} areas documented · untouched means not recorded</span></p>
        <button type="button" aria-expanded={notesOpen} onClick={() => setNotesOpen((open) => !open)}
          className="min-h-10 rounded-xl border border-[#E3C7D6] bg-[#F6ECF1] px-[14px] text-[14px] font-semibold text-[#6A3B5C]">
          {notesOpen ? "Close note" : "+ Add note"}
        </button>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-[18px] gap-y-0.5 whitespace-pre-wrap text-[14px] leading-[1.4] text-[#2A2622]" data-testid="termination-examination-summary">
        {terminationExaminationSummary(value) ? <>
          {terminationAreas.map((item) => {
            const state = terminationAreaState(value, item);
            if (state === "Not recorded") return null;
            const detail = terminationAreaDetail(value, item);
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
