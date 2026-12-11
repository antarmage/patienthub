import { useState } from "react";
import { Check } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import type { TerminationSop } from "@/lib/terminationMedicineSop";
import {
  terminationDoneCount,
  terminationExplainedOptions,
  terminationMethodOptions,
  terminationPlanSteps,
  terminationReasonOptions,
  terminationScanOptions,
  type TerminationPlanState,
  type TerminationPlanStepId,
} from "@/lib/terminationPlan";

export type EligibilityRow = { label: string; value: string; note?: string; alert?: boolean };

const toggle = (list: string[], value: string) => list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

function Chip({ active, label, onClick, disabled }: { active: boolean; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-pressed={active} disabled={disabled} onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-sm transition-colors disabled:opacity-50 ${active ? "border-[#6A3B5C] bg-[#F3E9EF] font-semibold text-[#4A2A40]" : "border-[#E6DECF] bg-white text-saivie-plum hover:bg-saivie-surface-muted"}`}>
      {active && <Check className="mr-1 inline h-3.5 w-3.5" />}{label}
    </button>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#6E655F]">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function TerminationPlan({ plan, onChange, consent, onConsentChange, sop, eligibility, rhNegative }: {
  plan: TerminationPlanState;
  onChange: (next: TerminationPlanState) => void;
  consent: string;
  onConsentChange: (value: string) => void;
  sop: TerminationSop;
  eligibility: EligibilityRow[];
  rhNegative: boolean;
}) {
  const [open, setOpen] = useState<TerminationPlanStepId | null>("counselling");
  const patch = (changes: Partial<TerminationPlanState>) => onChange({ ...plan, ...changes });
  const setStep = (id: TerminationPlanStepId, status: "done" | "skipped" | undefined) =>
    onChange({ ...plan, steps: { ...plan.steps, [id]: status } });
  const kit = sop.medicines.filter((item) => item.category === "kit");
  const supportive = sop.medicines.filter((item) => item.category === "supportive");
  const medical = plan.method === "Medical";

  const body = (id: TerminationPlanStepId) => {
    switch (id) {
      case "eligibility":
        return (
          <div className="space-y-2">
            <p className="text-sm text-[#6E655F]">Filled from the Exam screen. Change it there. Gestation limit and history answers are yours to confirm.</p>
            <dl className="grid gap-2 sm:grid-cols-2">
              {eligibility.map((row) => (
                <div key={row.label} className={`rounded-xl border px-3 py-2 ${row.alert ? "border-[#E0B4A8] bg-[#FBEDE8]" : "border-[#E6DECF] bg-white"}`}>
                  <dt className="text-[10px] uppercase tracking-wide text-[#6E655F]">{row.label}</dt>
                  <dd className="text-sm font-semibold text-saivie-plum">{row.value || "Not recorded"}</dd>
                  {row.note && <dd className="text-[11px] text-[#6E655F]">{row.note}</dd>}
                </div>
              ))}
            </dl>
            <Group title="Within your clinic gestation limit (per SOP)">
              {(["Yes", "No"] as const).map((value) => <Chip key={value} label={value} active={plan.withinLimit === value} onClick={() => patch({ withinLimit: plan.withinLimit === value ? "" : value })} />)}
            </Group>
            <Group title="Bleeding disorder or blood thinners">
              {(["None", "Yes"] as const).map((value) => <Chip key={value} label={value} active={plan.bleedingDisorder === value} onClick={() => patch({ bleedingDisorder: plan.bleedingDisorder === value ? "" : value })} />)}
            </Group>
            <Group title="Heart, lung or uncontrolled illness">
              {(["None", "Yes"] as const).map((value) => <Chip key={value} label={value} active={plan.illness === value} onClick={() => patch({ illness: plan.illness === value ? "" : value })} />)}
            </Group>
          </div>
        );
      case "counselling":
        return (
          <div className="space-y-3">
            <Group title="Her reasons (optional)">
              {terminationReasonOptions.map((item) => <Chip key={item} label={item} active={plan.reasons.includes(item)} onClick={() => patch({ reasons: toggle(plan.reasons, item) })} />)}
            </Group>
            <Group title="Explained to her">
              {terminationExplainedOptions.map((item) => <Chip key={item} label={item} active={plan.explained.includes(item)} onClick={() => patch({ explained: toggle(plan.explained, item) })} />)}
            </Group>
            <Group title="Her choice">
              {terminationMethodOptions.map((item) => <Chip key={item} label={item} active={plan.method === item} onClick={() => patch({ method: plan.method === item ? "" : item })} />)}
            </Group>
            <div>
              <label htmlFor="termination-plan-note" className="text-[11px] font-semibold uppercase tracking-wide text-[#6A3B5C]">✦ Note from your taps · prints on the prescription</label>
              <Textarea id="termination-plan-note" value={consent} onChange={(event) => onConsentChange(event.target.value)}
                className="mt-1 min-h-20 text-sm" data-testid="input-termination-plan-note" />
            </div>
          </div>
        );
      case "consent":
        return (
          <div className="space-y-2">
            <p className="text-sm text-[#6E655F]">Read the wording from your SOP with her, then she signs on paper or tablet. Record it here once signed.</p>
            {sop.consentNote && <p className="rounded-xl border border-[#E6DECF] bg-white p-3 text-xs text-saivie-plum">{sop.consentNote}</p>}
            <Chip active={plan.consentSigned} disabled={!plan.method || plan.method === "Take time to decide"}
              label={plan.consentSigned ? "Consent signed" : "Mark consent as signed"} onClick={() => patch({ consentSigned: !plan.consentSigned })} />
            {(!plan.method || plan.method === "Take time to decide") && <p className="text-[11px] text-[#6E655F]">Choose a method in step 2 first.</p>}
          </div>
        );
      case "kit":
        return (
          <div className="space-y-2">
            <p className="text-sm text-[#6E655F]">Doses and timing come from your Termination Medicine SOP. Tap to add or remove; each one is added to the prescription.</p>
            {!medical && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#D9A441] bg-[#FFF8E8] p-3">
                <p className="text-sm text-[#7A4B0E]">The kit is only used for the medical method. {plan.method ? `She has chosen: ${plan.method}.` : "No method chosen yet."}</p>
                <Chip active={false} label="Choose medical method" onClick={() => patch({ method: "Medical" })} />
              </div>
            )}
            {medical && kit.length > 1 && plan.kit.length < kit.length && (
              <Chip active={false} label="Add all kit doses" onClick={() => patch({ kit: kit.map((item) => item.key) })} />
            )}
            {kit.length === 0 && <p className="text-sm text-[#6E655F]">No kit medicines in the SOP yet. Add them in Settings.</p>}
            {kit.map((item) => (
              <button key={item.key} type="button" disabled={!medical} aria-pressed={plan.kit.includes(item.key)} onClick={() => patch({ kit: toggle(plan.kit, item.key) })}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs disabled:opacity-50 ${plan.kit.includes(item.key) ? "border-[#B99AAF] bg-[#F4E8EE]" : "border-[#E6DECF] bg-white"}`}>
                <span><span className="block font-semibold text-saivie-plum">{item.name}</span>
                  <span className="text-[11px] text-[#6E655F]">{[item.dose, item.route, item.timing].filter(Boolean).join(" · ") || "Dose not set in SOP"}</span></span>
                {plan.kit.includes(item.key) && <Check className="h-4 w-4 shrink-0" />}
              </button>
            ))}
          </div>
        );
      case "supportive":
        return (
          <div className="space-y-2">
            <p className="text-sm text-[#6E655F]">Doses come from the SOP. Tap to add or remove.</p>
            {supportive.length === 0 && <p className="text-sm text-[#6E655F]">No supportive tablets in the SOP yet.</p>}
            {supportive.map((item) => (
              <button key={item.key} type="button" aria-pressed={plan.supportive.includes(item.key)} onClick={() => patch({ supportive: toggle(plan.supportive, item.key) })}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs ${plan.supportive.includes(item.key) ? "border-[#B99AAF] bg-[#F4E8EE]" : "border-[#E6DECF] bg-white"}`}>
                <span><span className="block font-semibold text-saivie-plum">{item.description || item.name}</span>
                  <span className="text-[11px] text-[#6E655F]">{[item.name, item.dose, item.timing].filter(Boolean).join(" · ")}</span></span>
                {plan.supportive.includes(item.key) && <Check className="h-4 w-4 shrink-0" />}
              </button>
            ))}
          </div>
        );
      case "hospital":
        return (
          <div className="space-y-3">
            <Group title="Printed on her card · go to hospital straight away if">
              {sop.warningSigns.map((sign) => <Chip key={sign} label={sign} active={plan.warnings.includes(sign)} onClick={() => patch({ warnings: toggle(plan.warnings, sign) })} />)}
            </Group>
            <Chip active={plan.hospitalisation} label="Immediate hospitalisation if required" onClick={() => patch({ hospitalisation: !plan.hospitalisation })} />
          </div>
        );
      case "aftercare":
        return (
          <div className="space-y-3">
            <Group title="Scan to confirm it is complete">
              {terminationScanOptions.map((item) => <Chip key={item} label={item} active={plan.scanIn === item} onClick={() => patch({ scanIn: plan.scanIn === item ? "" : item })} />)}
            </Group>
            <Group title={rhNegative ? "She is Rh negative · give anti-D per protocol" : "Anti-D injection"}>
              <Chip label={rhNegative ? "Anti-D planned" : "Anti-D needed"} active={plan.antiD} onClick={() => patch({ antiD: !plan.antiD })} />
            </Group>
            <Group title="Contraception talk before she leaves">
              <Chip label="Options and her choice discussed" active={plan.contraception} onClick={() => patch({ contraception: !plan.contraception })} />
            </Group>
          </div>
        );
    }
  };

  const current = terminationPlanSteps.find((step) => step.id === open) ?? terminationPlanSteps[0];
  const status = plan.steps[current.id];
  const subtitle = (id: TerminationPlanStepId, hint: string) => id === "counselling" ? (plan.method || "Not chosen yet") : hint;
  const pill = status === "done" ? "border-[#9CC6A5] bg-[#E4F1E6] text-[#2F6B3B]" : status === "skipped" ? "border-[#D8D0C4] bg-[#EFE9E1] text-[#6E655F]" : "border-[#D9A441] bg-[#FFF8E8] text-[#7A4B0E]";

  return (
    <div className="grid min-w-0 gap-3 lg:grid-cols-[300px_minmax(0,1fr)]" data-testid="termination-plan" aria-label="Early pregnancy termination plan">
      <nav className="space-y-2" aria-label="SOP steps">
        <div className="rounded-2xl bg-[#F3E9EF] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6A3B5C]">SOP · from your clinic</p>
          <h3 className="mt-0.5 font-serif text-lg font-semibold text-saivie-plum">Early pregnancy termination</h3>
          <p className="mt-1 text-xs text-[#6E655F]">You start each step when you choose · {terminationDoneCount(plan)} of {terminationPlanSteps.length} done</p>
        </div>
        {terminationPlanSteps.map((step, index) => {
          const state = plan.steps[step.id];
          const active = current.id === step.id;
          return (
            <button key={step.id} type="button" aria-pressed={active} onClick={() => setOpen(step.id)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-[#FFFBF7] px-3 py-2 text-left ${active ? "border-2 border-[#6A3B5C]" : "border-[#E6DECF]"}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${state === "done" ? "border-[#2F6B3B] bg-[#2F6B3B] text-white" : "border-[#D8D0C4] text-[#6E655F]"}`}>
                {state === "done" ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-saivie-plum">{step.label}</span>
                <span className="block truncate text-xs text-[#6E655F]">{state === "skipped" ? "Skipped" : subtitle(step.id, step.hint)}</span>
              </span>
            </button>
          );
        })}
      </nav>
      <section className="min-w-0 rounded-3xl border border-saivie-border bg-[#FFFBF7] p-5" aria-label="Step">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h3 className="font-serif text-2xl font-semibold text-saivie-plum">{current.label}</h3>
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${pill}`}>{status === "done" ? "Done" : status === "skipped" ? "Skipped" : "Not started"}</span>
          </div>
          <div className="flex items-center gap-3">
            {status ? (
              <button type="button" onClick={() => setStep(current.id, undefined)} className="min-h-11 px-3 text-sm font-semibold text-[#6A3B5C] underline">Undo</button>
            ) : (
              <>
                <button type="button" onClick={() => setStep(current.id, "skipped")} className="min-h-11 px-3 text-sm font-semibold text-[#6A3B5C] underline">Skip…</button>
                <button type="button" onClick={() => { setStep(current.id, "done"); const next = terminationPlanSteps[terminationPlanSteps.findIndex((step) => step.id === current.id) + 1]; if (next) setOpen(next.id); }}
                  className="min-h-11 rounded-full bg-[#252822] px-6 text-sm font-semibold text-white">Mark done</button>
              </>
            )}
          </div>
        </header>
        <div className="mt-5">{body(current.id)}</div>
      </section>
    </div>
  );
}
