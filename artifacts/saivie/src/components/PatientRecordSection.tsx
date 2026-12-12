import React from "react";
import { DiagnosisHistory } from "@/components/IcdDiagnoses";
import { PatientReportsList } from "@/components/PatientReports";
import { PatientVisitTimeline } from "@/components/PatientVisitTimeline";

export function PatientRecordSection({ patientId, pregnancy, reports, timeline, onConsultation }: {
  patientId: number;
  pregnancy: boolean;
  reports: Omit<React.ComponentProps<typeof PatientReportsList>, "patientId" | "pregnancy">;
  timeline: Omit<React.ComponentProps<typeof PatientVisitTimeline>, "pregnancy" | "onNewRecord">;
  onConsultation: () => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-saivie-surface-muted">
      <div className="px-3 pt-3">
        <PatientReportsList {...reports} pregnancy={pregnancy} patientId={patientId} />
      </div>
      <PatientVisitTimeline {...timeline} pregnancy={pregnancy} onNewRecord={onConsultation} />
      <DiagnosisHistory pregnancy={pregnancy} patientId={patientId} onAdd={onConsultation} />
    </div>
  );
}
