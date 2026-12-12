import React from "react";
import { PregnancyVaccinesPanel } from "@/components/PregnancyVaccines";

export function PatientVaccinesSection({ pregnancy, patientId, patientName }: {
  pregnancy: boolean;
  patientId: number;
  patientName: string;
}) {
  if (!pregnancy) {
    return <p role="status" className="p-5 text-sm text-saivie-plum">Pregnancy vaccine records are available only for patients in a pregnancy care context.</p>;
  }
  return (
    <section className="flex-1 min-h-0 overflow-auto p-4" aria-label="Patient pregnancy vaccines" data-testid="patient-vaccines-tab">
      <PregnancyVaccinesPanel patientId={patientId} patientName={patientName} />
    </section>
  );
}
