import React from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PatientSummaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-0 min-h-0 flex-1 overflow-y-auto bg-saivie-page px-4 py-5 text-saivie-plum sm:px-7 sm:py-7 lg:px-10 lg:pt-7 lg:pb-16" data-testid="patient-summary-dashboard" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }}>
      <div className="mx-auto max-w-[1560px] space-y-5">{children}</div>
    </div>
  );
}

export function PatientConcernCard({ label, value, description, onEdit, editTestId }: {
  label: string;
  value: string;
  description?: string;
  onEdit?: () => void;
  editTestId?: string;
}) {
  return (
    <section className="flex flex-col justify-between gap-3 rounded-[28px] bg-[#252822] px-5 py-5 text-white shadow-[0_8px_24px_rgba(33,36,31,0.12)] sm:flex-row sm:items-center sm:px-8 sm:py-6">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F0D9E5]">{label}</p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-[1.5] text-white">{value}</p>
        {description && <p className="mt-1.5 text-sm leading-[1.5] text-[#F0D9E5]">{description}</p>}
      </div>
      {onEdit && (
        <Button variant="outline" aria-label="Edit chief complaint" className="h-11 shrink-0 self-end rounded-[14px] border border-white/50 bg-transparent px-[18px] text-[15px] font-semibold text-white hover:bg-white/10 hover:text-white sm:self-auto" onClick={onEdit} data-testid={editTestId}>
          Edit
        </Button>
      )}
    </section>
  );
}

export function PatientClinicalBrief({ children, onConsultation }: {
  children: React.ReactNode;
  onConsultation?: () => void;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-[28px] border border-[#EDE6D8] bg-[#FEFAF6] px-5 py-5 text-[#2A2622] shadow-[0_8px_24px_rgba(65,38,55,0.05)] sm:px-8 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#252822] text-white">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7A4A6B]">Clinical copilot · 10-second brief</p>
            <h2 className="font-[Fraunces,Georgia,serif] text-[26px] font-medium leading-[1.5] tracking-[-0.01em] text-[#2A2622]">Before you walk in</h2>
          </div>
        </div>
        {onConsultation && (
          <Button className="h-12 rounded-2xl bg-[#252822] px-7 text-[17px] font-semibold text-white hover:bg-[#3C3F3A]" onClick={onConsultation}>
            Open consultation →
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}
