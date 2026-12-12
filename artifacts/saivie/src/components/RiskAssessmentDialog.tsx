import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface RiskFactor {
  factor: string;
  detail?: string;
  severity?: string;
}

interface RiskAssessment {
  level: string;
  score: number | null;
  updatedAt?: string | null;
  reviewRequired?: boolean;
  summary?: string;
  originalLevel?: string;
  originalScore?: number | null;
  factors?: RiskFactor[];
  recommendations?: string[];
}

interface RiskPatient {
  id: number;
  name: string;
  riskScore?: RiskAssessment | null;
}

export function RiskAssessmentDetails({ risk, isScoring, onRescore }: {
  risk: RiskAssessment;
  isScoring: boolean;
  onRescore: () => void;
}) {
  return (
    <div className="space-y-4 mt-1">
      <div className="flex items-center gap-3">
        <div className={`text-2xl font-bold tabular-nums ${
          risk.reviewRequired ? 'text-saivie-plum' :
          risk.level === 'Critical' ? 'text-red-600' :
          risk.level === 'High' ? 'text-orange-600' :
          risk.level === 'Medium' ? 'text-amber-600' : 'text-emerald-600'
        }`}>{risk.reviewRequired ? "Review" : `${risk.score}/100`}</div>
        <div>
          <Badge className={`text-xs border-none ${
            risk.reviewRequired ? 'bg-saivie-ivory text-saivie-plum' :
            risk.level === 'Critical' ? 'bg-red-100 text-red-700' :
            risk.level === 'High' ? 'bg-orange-100 text-orange-700' :
            risk.level === 'Medium' ? 'bg-amber-100 text-amber-700' :
            'bg-emerald-100 text-emerald-700'
          }`}>{risk.reviewRequired ? "Assessment needs review" : `${risk.level} Risk`}</Badge>
          <p className="text-[10px] text-saivie-plum mt-0.5">
            Updated {risk.updatedAt ? new Date(risk.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'recently'}
          </p>
        </div>
        {risk.reviewRequired && <p role="alert" className="rounded-lg border p-3 text-xs">
          {risk.summary} Original recorded assessment: {risk.originalLevel} ({risk.originalScore}/100). It has not been deleted or changed.
        </p>}
      </div>

      {!!risk.factors?.length && (
        <div>
          <p className="text-xs font-semibold text-saivie-plum uppercase tracking-wide mb-2">Risk Factors</p>
          <div className="space-y-2">
            {risk.factors.map((factor, index) => (
              <div key={index} className={`flex items-start gap-2 p-2.5 rounded-lg text-xs ${
                factor.severity === 'high' ? 'bg-red-50 border border-red-100' :
                factor.severity === 'medium' ? 'bg-amber-50 border border-amber-100' :
                'bg-saivie-surface-muted border border-saivie-border'
              }`}>
                <span className={`mt-0.5 shrink-0 w-1.5 h-1.5 rounded-full ${
                  factor.severity === 'high' ? 'bg-red-500' :
                  factor.severity === 'medium' ? 'bg-amber-500' : 'bg-slate-400'
                }`} />
                <div>
                  <p className="font-semibold text-saivie-plum">{factor.factor}</p>
                  <p className="text-saivie-plum mt-0.5">{factor.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!!risk.recommendations?.length && (
        <div>
          <p className="text-xs font-semibold text-saivie-plum uppercase tracking-wide mb-2">Recommended Actions</p>
          <ul className="space-y-1.5">
            {risk.recommendations.map((recommendation, index) => (
              <li key={index} className="flex items-start gap-2 text-xs text-saivie-plum">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                {recommendation}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button
        size="sm"
        variant="outline"
        className="w-full text-xs mt-1"
        data-testid="btn-rescore-patient"
        onClick={onRescore}
      >
        {isScoring ? <><Loader2 className="w-3 h-3 animate-spin mr-1.5" />Scoring…</> : <><Sparkles className="w-3 h-3 mr-1.5 text-saivie-teal" />Re-score with AI</>}
      </Button>
    </div>
  );
}

export function RiskAssessmentDialog({ patient, scoringPatientId, onClose, onRescore }: {
  patient: RiskPatient | null;
  scoringPatientId: number | null;
  onClose: () => void;
  onRescore: (patientId: number) => void;
}) {
  return (
    <Dialog open={!!patient} onOpenChange={onClose}>
      <DialogContent className="max-w-lg" data-testid="dialog-risk-assessment">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            Risk Assessment — {patient?.name}
          </DialogTitle>
        </DialogHeader>
        {patient?.riskScore && (
          <RiskAssessmentDetails risk={patient.riskScore} isScoring={scoringPatientId === patient.id} onRescore={() => onRescore(patient.id)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
