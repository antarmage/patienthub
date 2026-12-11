import { DateInput } from "@/components/ui/date-input";
import { authenticatedFetch as fetch } from "@/lib/authenticatedFetch";
import { AppointmentCalendar } from "@/components/AppointmentCalendar";
import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PrescriptionPreview } from "@/components/PrescriptionPreview";
import { PrescriptionEntryDialog } from "@/components/PrescriptionEntryDialog";
import { ConsultationMedicineDialog, ConsultationTestDialog } from "@/components/ConsultationPlanOrderDialogs";
import { ReceptionPatientEdit } from "@/components/ReceptionPatientEdit";
import { ConsultationHistoryEdit } from "@/components/ConsultationHistoryEdit";
import { ReceptionVitalsDialog } from "@/components/ReceptionVitalsDialog";
import { patientAge, indiaToday } from "@/lib/pregnancyOverview";
import { presentPatientRisk } from "@/lib/riskPresentation";
import { usePregnancyFollowUps } from "@/hooks/use-pregnancy-follow-ups";
import { MedicineAutocomplete } from "@/components/MedicineAutocomplete";
import { MedicineDoseInput } from "@/components/MedicineDoseInput";
import { MedicineFrequencyInput } from "@/components/MedicineFrequencyInput";
import { ReportReadingButton } from "@/components/ReportReadingButton";
import { useToast } from "@/hooks/use-toast";
import { VaccinationScheduleSettings } from "@/components/VaccinationScheduleSettings";
import { PregnancyInvestigationSopSettings } from "@/components/PregnancyInvestigationSopSettings";
import { TerminationMedicineSopSettings } from "@/components/TerminationMedicineSopSettings";
import { readTerminationSop } from "@/lib/terminationMedicineSop";
import { emptyTerminationPlan, terminationConsentFromTaps, terminationPlanNote, terminationSopMedicine, withTerminationEdits, type TerminationPlanState } from "@/lib/terminationPlan";
import { TerminationPlan, type EligibilityRow } from "@/components/TerminationPlan";
import { ReceptionAccessSettings } from "@/components/ReceptionAccessSettings";
import { PortalNavigation } from "@/components/PortalNavigation";
import ProgramManager from "@/components/ProgramManager";
import { OnlineConsultationActions } from "@/components/OnlineConsultationActions";
import { IntakeSummaryActions } from "@/components/IntakeSummary";
import { HpvBadge } from "@/components/HpvBadge";
import { SurgeryPlanningButton, SurgeryPlanningPage } from "@/components/SurgeryPlanning";
import { SurgeryCareNetwork } from "@/components/SurgeryCareNetwork";
import { hpvProtection, hpvSurveyAnswer } from "@/lib/hpvProtection";
import { useHpvClinicStatuses } from "@/hooks/use-hpv-protection";
import { consultationSurveyForVisit, consultationHistory, consultationHistoryText, readConsultationHistory, effectiveConsultationSurvey, surveyQuestions } from "@/lib/consultationSurvey";
import { pregnancySymptomOptions } from "@/lib/consultationSurvey";
import { VitalsSparklineGrid } from "@/components/VitalsSparklineGrid";
import { PatientSummaryDashboard } from "@/components/PatientSummaryDashboard";
import { recordedLabValue } from "@/lib/labReading";
import { reasonCopilotQuestions, reasonCopilotSuggestions, toggleReasonCopilotQuestion } from "@/lib/reasonCopilot";
import { examinationCopilotPrompts, planCopilotSuggestions } from "@/lib/consultationCopilot";
import type { AreaId } from "@/lib/obstetricAreas";
import { MenopauseCare } from "@/components/MenopauseCare";
import { DoctorDashboard } from "@/components/DoctorDashboard";
import { ClinicalPatientList } from "@/components/ClinicalPatientList";
import { calendarDateValue } from "@/lib/calendarDates";
import { clinicalRequest, DiagnosisHistory, IcdDiagnosisEditor, usePatientDiagnoses } from "@/components/IcdDiagnoses";
import type { IcdDiagnosis } from "../../../../lib/db/src/icd";
import { deliveryRecordSchema } from "../../../../lib/db/src/delivery";
import { PatientVisitTimeline, visitMedicines, visitTests } from "@/components/PatientVisitTimeline";
import { readAppointmentHistory, visitTrail } from "@/lib/visitTrail";
import { clinicalVitalTrends } from "@/lib/patientSummary";
import { readApiResponse, receptionRequest } from "@/lib/authenticatedFetch";
import { ConceptionHistory } from "@/components/ConceptionHistory";
import { conceptionHistory } from "@/lib/conceptionHistory";
import { assembleEvidence, assessmentText, evidenceKey, readAssessment } from "@/lib/consultationAssessment";
import { formatConsultationDuration } from "@/lib/consultationDuration";
import { PatientReportsList, ReportViewButton, reportFileLink, reportKind } from "@/components/PatientReports";
import { RecordScenarioIllustration } from "@/components/RecordScenarioIllustration";
import { fetchDirectoryAppointments, directoryPatientIds, type DirectoryAppointment } from "@/lib/patientDirectory";
import { pregnancyDatingFromLmp } from "@/lib/pregnancyDating";
import { consultationPlanTestOptions, prescriptionTestOptions } from "@/lib/prescriptionTests";
import { pregnancyInvestigationRulesForWeek, readPregnancyInvestigationSop } from "@/lib/pregnancyInvestigationSop";
import { clinicalCareMode, menopauseRelevant, menopauseTabAllowed } from "@/lib/clinicalCareMode";
import { clinicianNavigationSearch, readClinicianNavigation, type PatientDetailTab, type ConsultationStep } from "@/lib/clinicianNavigation";
import { ObstetricExamination } from "@/components/ObstetricExamination";
import { PostpartumExamination } from "@/components/PostpartumExamination";
import { PcosExamination } from "@/components/PcosExamination";
import { PcosCycleHistory } from "@/components/PcosCycleHistory";
import { PerimenopauseExamination } from "@/components/PerimenopauseExamination";
import { TerminationExamination } from "@/components/TerminationExamination";
import { DischargeExamination } from "@/components/DischargeExamination";
import { suggestDiagnoses } from "@/lib/diagnosisSuggestions";
import { EndometriosisExamination } from "@/components/EndometriosisExamination";
import { endometriosisExaminationObjective, endometriosisVisitExamination, readEndometriosisExamination, relevantEndometriosisExamination, type EndometriosisExamination as EndometriosisExam } from "@/lib/endometriosisExamination";
import { dischargeExaminationObjective, dischargeVisitExamination, readDischargeExamination, relevantDischargeExamination, type DischargeExamination as DischargeExam } from "@/lib/dischargeExamination";
import { readTerminationExamination, relevantTerminationExamination, terminationExaminationObjective, terminationVisitExamination, type TerminationExamination as TerminationExam } from "@/lib/terminationExamination";
import { PregnancyMedicationIllustration } from "@/components/PregnancyMedicationIllustration";
import { ReportedMedicationHistory, reportedMedicationHistory } from "@/components/ReportedMedicationHistory";
import { PregnancyVaccinesPanel } from "@/components/PregnancyVaccines";
import { examinationRecord, readObstetricExamination, relevantObstetricExamination, obstetricExaminationError, obstetricNotes, obstetricObjective, obstetricVisitExamination, type ObstetricExamination as ObstetricExam } from "@/lib/obstetricExamination";
import { postpartumExaminationError, postpartumExaminationObjective, readPostpartumExamination, relevantPostpartumExamination, postpartumVisitExamination, type PostpartumExamination as PostpartumExam } from "@/lib/postpartumExamination";
import { pcosExaminationError, pcosExaminationObjective, readPcosExamination, relevantPcosExamination, pcosVisitExamination, type PcosExamination as PcosExam, type PcosExaminationContext } from "@/lib/pcosExamination";
import { perimenopauseExaminationObjective, readPerimenopauseExamination, relevantPerimenopauseExamination, perimenopauseVisitExamination, type PerimenopauseExamination as PerimenopauseExam, type PerimenopauseExaminationContext } from "@/lib/perimenopauseExamination";
import { 
  LayoutDashboard, 
  Users, 
  User,
  Calendar as CalendarIcon, 
  Activity, 
  ArrowRight,
  Circle,
  Eye,
  Search, 
  Bell, 
  AlertCircle, 
  CheckCircle2, 
  TrendingUp, 
  Dna, 
  FileText,
  ChevronRight,
  ArrowUpRight,
  Sparkles,
  Baby,
  Heart,
  Brain,
  Stethoscope,
  ClipboardList,
  Pill,
  Syringe,
  FlaskConical,
  MessageSquare,
  History,
  PlayCircle,
  Timer,
  Microscope,
  CalendarCheck,
  Scale,
  Thermometer,
  Printer,
  Download,
  Send,
  Plus,
  AlertTriangle,
  Clock,
  Briefcase,
  Settings,
  CreditCard,
  MapPin,
  X,
  ExternalLink,
  Loader2,
  Upload,
  Pencil,
  Trash2,
  Check,
  Shield,
  Milestone,
  ChevronDown,
  ChevronUp,
  Flag,
  LogOut,
  Mic,
  MessageCircle,
  Save,
  Video
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer,
  ReferenceLine,
  Line,
  BarChart,
  Bar,
  ComposedChart,
  LineChart
} from "recharts";

interface ClinicianWeightLog {
  id: number;
  patientId: number;
  weight: number;
  unit: string;
  date: string;
  week: number | null;
  loggedAt: string;
}

interface ClinicianBpLog {
  id: number;
  patientId: number;
  systolic: number;
  diastolic: number;
  pulse: number | null;
  date: string;
  loggedAt: string;
}

const consultationSteps: { id: ConsultationStep; label: string }[] = [
  { id: 'reason', label: 'Reason' },
  { id: 'explore', label: 'History' },
  { id: 'examine', label: 'Examination' },
  { id: 'evidence', label: 'Assessment' },
  { id: 'plan', label: 'Plan' },
];

const consultationScreens: { id: ConsultationStep; label: string; matches: ConsultationStep[] }[] = [
  { id: 'reason', label: 'Reason', matches: ['reason', 'explore'] },
  { id: 'examine', label: 'Exam', matches: ['examine'] },
  { id: 'evidence', label: 'Plan', matches: ['evidence', 'plan'] },
];

const consultationCopilotRoles: Record<ConsultationStep, { title: string; description: string }> = {
  reason: {
    title: "Clarify the concern",
    description: "Offer record-backed questions. Add only the questions you choose to the visit note.",
  },
  explore: {
    title: "Clarify the history",
    description: "Use patient answers and chart context to identify details that may need confirmation.",
  },
  examine: {
    title: "Focus the examination",
    description: "Use chart cues to choose an area. Copilot never fills examination findings.",
  },
  evidence: {
    title: "Build a reviewable plan",
    description: "Use the diagnosis and plan controls to document decisions. Chart information remains available in the patient record.",
  },
  plan: {
    title: "Build a reviewable plan",
    description: "Offer matching test options and follow-up prompts. No medicines are prescribed.",
  },
};

function displayHistoryValue(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(displayHistoryValue).filter(Boolean).join(', ');
  return '';
}


import pregnancyGrowthBg from "../assets/images/pregnancy-growth-bg.png";
import postpartumRecoveryBg from "../assets/images/postpartum-recovery-bg.png";
import follicleTrackingBg from "../assets/images/follicle-tracking-bg.png";
import iuiTimelineBg from "../assets/images/iui-timeline-bg.png";
import fetalBiometryBg from "../assets/images/fetal-biometry-bg.png";

import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";

function PostOpObservationsCard({ patientId: _patientId }: { patientId: number }) {
  return (
    <Card className="shadow-sm border-sky-200 bg-sky-50/30">
      <CardHeader className="py-3 border-b border-sky-100">
        <CardTitle className="text-sm font-bold text-saivie-plum flex items-center gap-2">
          <Stethoscope className="w-4 h-4 text-sky-500" /> Post-Op Observations
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 flex items-center justify-between gap-4">
        <p className="text-xs text-saivie-plum">Post-op vitals are recorded by nursing staff on the SaivieRecover ward tablet. Open the full Post-Op tab to review or go to SaivieRecover directly.</p>
        <a
          href="/recover/"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 bg-saivie-ivory border border-sky-200 px-3 py-1.5 rounded-lg hover:bg-sky-50 transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3 h-3" /> SaivieRecover
        </a>
      </CardContent>
    </Card>
  );
}

function PostOpDetailedView({ patientId: _patientId, patientName }: { patientId: number; patientName: string }) {
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-saivie-plum">Post-Op Observations</h2>
          <p className="text-sm text-saivie-plum mt-0.5">{patientName} — nursing ward record</p>
        </div>
        <a
          href="/recover/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-4 py-2 rounded-xl hover:bg-sky-100 transition-colors"
        >
          <ExternalLink className="w-4 h-4" /> Open SaivieRecover
        </a>
      </div>

      <Card className="shadow-sm border-saivie-border">
        <CardContent className="p-10 text-center">
          <div className="w-16 h-16 bg-sky-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Stethoscope className="w-8 h-8 text-sky-400" />
          </div>
          <p className="text-saivie-plum font-semibold text-base mb-2">Post-op data lives in SaivieRecover</p>
          <p className="text-saivie-plum text-sm mb-6 max-w-sm mx-auto">
            Post-operative observations are recorded by nursing staff on the dedicated ward tablet. Open SaivieRecover to view vitals, pain scores, and wound assessments for {patientName}.
          </p>
          <a
            href="/recover/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 px-6 py-3 rounded-xl transition-colors shadow-sm"
          >
            <ExternalLink className="w-4 h-4" /> Open SaivieRecover Tablet App
          </a>
        </CardContent>
      </Card>
    </div>
  );
}

function GenomeInsightsBadge({ patientId }: { patientId: number }) {
  const { data } = useQuery({
    queryKey: [`/api/genome/results/patient`, patientId],
    queryFn: async () => {
      const res = await fetch(`/api/genome/results/patient`, {
        headers: { "X-Patient-Id": String(patientId) },
      });
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  if (!data) return null;
  return (
    <Badge
      variant="outline"
      className="text-[10px] h-[18px] border-yellow-400 text-yellow-700 bg-yellow-50 font-semibold px-1.5 flex items-center gap-1"
    >
      <Dna className="w-2.5 h-2.5" /> Genome Insights
    </Badge>
  );
}

function GenomeInsightsPanel({ patientId, patientName }: { patientId: number; patientName: string }) {
  const { data, isLoading } = useQuery({
    queryKey: [`/api/genome/results/patient`, patientId],
    queryFn: async () => {
      const res = await fetch(`/api/genome/results/patient`, {
        headers: { "X-Patient-Id": String(patientId) },
      });
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-saivie-plum">
        <div className="text-center space-y-2">
          <Dna className="w-8 h-8 mx-auto animate-pulse text-yellow-500" />
          <p className="text-sm">Loading genome data…</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center py-16 text-saivie-plum">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-saivie-sage flex items-center justify-center mx-auto">
            <Dna className="w-7 h-7 text-saivie-plum" />
          </div>
          <p className="text-sm font-medium text-saivie-plum">No genome data on file</p>
          <p className="text-xs text-saivie-plum max-w-xs">{patientName} has not yet uploaded a genome file through the SaivieGene app.</p>
        </div>
      </div>
    );
  }

  const riskBadge = (risk: string) => {
    if (risk === "high") return "bg-red-100 text-red-700";
    if (risk === "moderate") return "bg-amber-100 text-amber-700";
    return "bg-emerald-100 text-emerald-700";
  };
  const likeliBadge = (l: string) => {
    if (l === "elevated") return "bg-rose-100 text-rose-700";
    if (l === "reduced") return "bg-emerald-100 text-emerald-700";
    return "bg-saivie-sage text-saivie-plum";
  };
  const pgxBadge = (r: string) => {
    if (r === "poor") return "bg-red-100 text-red-700";
    if (r === "sensitive") return "bg-orange-100 text-orange-700";
    if (r === "rapid") return "bg-blue-100 text-blue-700";
    return "bg-saivie-sage text-saivie-plum";
  };

  const highRisks = (data.healthRisks ?? []).filter((r: any) => r.risk === "high");

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Summary header */}
      <Card className="shadow-sm border-yellow-200 bg-gradient-to-r from-yellow-50 to-amber-50">
        <CardContent className="py-4 px-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center">
                <Dna className="w-5 h-5 text-yellow-700" />
              </div>
              <div>
                <p className="text-sm font-bold text-saivie-plum">Genome Analysis on File</p>
                <p className="text-xs text-saivie-plum">{(data.snpCount ?? 0).toLocaleString()} SNPs analysed · {data.fileName}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-center">
              <div><p className="text-lg font-bold text-red-600">{highRisks.length}</p><p className="text-[10px] text-saivie-plum uppercase tracking-wide">High Risks</p></div>
              <div><p className="text-lg font-bold text-saivie-teal">{(data.pharmacogenomics ?? []).filter((p: any) => p.response !== "normal").length}</p><p className="text-[10px] text-saivie-plum uppercase tracking-wide">Drug Flags</p></div>
              <div><p className="text-lg font-bold text-saivie-plum">{(data.predispositions ?? []).length}</p><p className="text-[10px] text-saivie-plum uppercase tracking-wide">Predispositions</p></div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Health Risks */}
      {(data.healthRisks ?? []).length > 0 && (
        <Card className="shadow-sm border-saivie-border">
          <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
            <CardTitle className="text-xs font-bold text-saivie-plum uppercase tracking-wide">🛡 Health Risks</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {(data.healthRisks ?? []).map((r: any, i: number) => (
              <div key={i} className="flex items-start justify-between px-4 py-3 border-b border-saivie-border last:border-0 gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-saivie-plum">{r.name}</p>
                  <p className="text-xs text-saivie-plum mt-0.5 line-clamp-2">{r.description}</p>
                </div>
                <Badge className={`shrink-0 text-[10px] border-none font-semibold ${riskBadge(r.risk)}`}>{r.risk?.toUpperCase()}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Pharmacogenomics flags */}
      {(data.pharmacogenomics ?? []).length > 0 && (
        <Card className="shadow-sm border-saivie-border">
          <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
            <CardTitle className="text-xs font-bold text-saivie-plum uppercase tracking-wide">💊 Pharmacogenomic Flags</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {(data.pharmacogenomics ?? []).map((pgx: any, i: number) => (
              <div key={i} className="px-4 py-3 border-b border-saivie-border last:border-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-sm font-semibold text-saivie-plum">{pgx.drug}</p>
                  <Badge className={`shrink-0 text-[10px] border-none font-semibold ${pgxBadge(pgx.response)}`}>{pgx.response?.toUpperCase()}</Badge>
                </div>
                <p className="text-[11px] font-mono text-blue-600 mb-1">Gene: {pgx.gene}</p>
                <p className="text-xs text-saivie-plum italic">{pgx.recommendation}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Predispositions */}
      {(data.predispositions ?? []).length > 0 && (
        <Card className="shadow-sm border-saivie-border">
          <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
            <CardTitle className="text-xs font-bold text-saivie-plum uppercase tracking-wide">🧬 Predispositions</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {(data.predispositions ?? []).map((p: any, i: number) => (
              <div key={i} className="flex items-start justify-between px-4 py-3 border-b border-saivie-border last:border-0 gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-saivie-plum">{p.name}</p>
                  <p className="text-[11px] font-mono text-blue-600">{p.gene}</p>
                  <p className="text-xs text-saivie-plum mt-0.5 line-clamp-2">{p.description}</p>
                </div>
                <Badge className={`shrink-0 text-[10px] border-none font-semibold ${likeliBadge(p.likelihood)}`}>{p.likelihood?.toUpperCase()}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <p className="text-[10px] text-saivie-plum text-center pb-2">For informational purposes only. Not a substitute for clinical judgement.</p>
    </div>
  );
}

export default function ClinicianPortal() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const patientSearchParams = useSearch();
  const [initialLocation] = useState(() => ({
    ...readClinicianNavigation(window.location.search),
    patientId: new URLSearchParams(window.location.search).get("patientId"),
  }));
  const openedPatientLink = React.useRef<string | null>(null);
  const restoringPatientLocation = React.useRef<{ patientId: string; tab: PatientDetailTab; step: ConsultationStep } | null>(
    initialLocation.view === "patient_detail" && initialLocation.patientId
      ? { patientId: initialLocation.patientId, tab: initialLocation.tab, step: initialLocation.step } : null,
  );
  const [activeView, setActiveView] = useState<string>(initialLocation.view);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [patientDirectorySearch, setPatientDirectorySearch] = useState('');
  const [patientDirectoryDateFrom, setPatientDirectoryDateFrom] = useState('');
  const [patientDirectoryDateTo, setPatientDirectoryDateTo] = useState('');
  const [careModeOverride, setCareModeOverride] = useState<{ key: string; mode: string } | null>(null);
  const careModeKey = `${selectedPatient?.id ?? ''}:${selectedPatient?.appointmentId ?? ''}:${selectedPatient?.type ?? ''}:${selectedPatient?.pregnancyStatus ?? ''}`;
  const showMenopauseTab = (mode: string) => menopauseTabAllowed(mode) && menopauseRelevant(selectedPatient || {}, [selectedPatient?.appointmentChiefComplaint].join(' '));
  const careMode = careModeOverride?.key === careModeKey ? careModeOverride.mode : clinicalCareMode(selectedPatient || {});
  const setCareMode = (mode: string) => setCareModeOverride({ key: careModeKey, mode });
  const [showPastRecords, setShowPastRecords] = useState(true);
  const [selectedTrailVisitId, setSelectedTrailVisitId] = useState<number | string | null>(null);
  const [pregnancyProfileOpen, setPregnancyProfileOpen] = useState(false);
  const [consultationHistoryOpen, setConsultationHistoryOpen] = useState(false);
  const [pregnancyVitalsOpen, setPregnancyVitalsOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState("profile");
  const [patientDetailTab, setPatientDetailTab] = useState<PatientDetailTab>(initialLocation.tab);
  const isPatientOverview = patientDetailTab !== 'postop' && patientDetailTab !== 'genome';
  const [consultationStep, setConsultationStep] = useState<ConsultationStep>(initialLocation.step);
  const [consultationClockNow, setConsultationClockNow] = useState(() => Date.now());
  useEffect(() => {
    if (patientDetailTab === 'menopause' && !showMenopauseTab(careMode)) {
      setPatientDetailTab('summary');
    }
  }, [careMode, patientDetailTab]);
  const [notePreviewOpen, setNotePreviewOpen] = useState(false);
  const [consultationReviewOpen, setConsultationReviewOpen] = useState(false);
  const [consultationReviewTab, setConsultationReviewTab] = useState<"prescription" | "summary">("prescription");
  const [examinationFocusRequest, setExaminationFocusRequest] = useState<{ area: AreaId; requestId: number } | null>(null);
  const [acceptedExaminationPrompts, setAcceptedExaminationPrompts] = useState<Set<string>>(() => new Set());
  const [savedConsultationSnapshot, setSavedConsultationSnapshot] = useState<string[] | null>(null);

  useEffect(() => {
    if (patientDetailTab !== 'consultation' || consultationStep !== 'plan') setConsultationReviewOpen(false);
  }, [consultationStep, patientDetailTab]);
  useEffect(() => {
    setConsultationReviewOpen(false);
  }, [selectedPatient?.id]);

  const clinicianProvider = useMemo(() => {
    try {
      const stored = localStorage.getItem("clinicianProvider");
      if (stored) return JSON.parse(stored);
    } catch {}
    return null;
  }, []);
  const providerName = clinicianProvider?.name || "Doctor";
  const providerFirstName = providerName.replace(/^Dr\.?\s*/i, '').split(' ')[0] || 'Doctor';
  const providerSpecialty = clinicianProvider?.specialty || "Clinician";
  const providerInitials = providerName.split(" ").filter((w: string) => w[0]?.match(/[A-Z]/)).map((w: string) => w[0]).join("").slice(0, 2) || "DR";
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [queueDateFrom, setQueueDateFrom] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const [queueDateTo, setQueueDateTo] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const [queueTriageSort, setQueueTriageSort] = useState(true);
  const [queueStatusFilter, setQueueStatusFilter] = useState<'all' | 'waiting' | 'in-consultation' | 'scheduled' | 'completed'>('all');
  const [patientSearch, setPatientSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [soapTranscript, setSoapTranscript] = useState<{subjective: string; objective: string; assessment: string; plan: string; rawTranscript: string} | null>(null);
  const [soapSubjectiveDraft, setSoapSubjectiveDraft] = useState("");
  const [pregnancySymptomSelections, setPregnancySymptomSelections] = useState<string[]>([]);
  const [pregnancySymptomDetails, setPregnancySymptomDetails] = useState("");
  const [reasonDuration, setReasonDuration] = useState("");
  const [pcosPregnancyPlan, setPcosPregnancyPlan] = useState("");
  const [menopauseSymptomRatings, setMenopauseSymptomRatings] = useState<Record<string, string>>({});
  const [menopausePeriodPatterns, setMenopausePeriodPatterns] = useState<string[]>([]);
  const [selectedReasonRedFlags, setSelectedReasonRedFlags] = useState<string[]>([]);
  const [noReasonRedFlags, setNoReasonRedFlags] = useState(false);
  const [dischargeAttributes, setDischargeAttributes] = useState<Record<string, string>>({});
  const [dischargeRisks, setDischargeRisks] = useState<string[]>([]);
  const [pregnancyPlanChoice, setPregnancyPlanChoice] = useState<'continue' | 'terminate' | null>(null);
  const [endoAttributes, setEndoAttributes] = useState<Record<string, string>>({});
  const [endoHistory, setEndoHistory] = useState<string[]>([]);
  const [endometriosisEdits, setEndometriosisEdits] = useState<{ key: string; value: EndometriosisExam } | null>(null);
  const [terminationWish, setTerminationWish] = useState("");
  const [terminationConsent, setTerminationConsent] = useState('');
  const [terminationPlan, setTerminationPlan] = useState<TerminationPlanState>(emptyTerminationPlan);
  const [terminationCounselling, setTerminationCounselling] = useState<string[]>([]);
  const [terminationPrivacy, setTerminationPrivacy] = useState<string[]>([]);
  const [reasonConfirmed, setReasonConfirmed] = useState(false);
  const [historyConfirmed, setHistoryConfirmed] = useState(false);
  const seededReasonKeyRef = React.useRef<string | null>(null);
  const [treatmentResponseDraft, setTreatmentResponseDraft] = useState('');
  const [objectiveEdits, setObjectiveEdits] = useState<{ key: string; value: string } | null>(null);
  const [obstetricEdits, setObstetricEdits] = useState<{ key: string; value: ObstetricExam } | null>(null);
  const [postpartumEdits, setPostpartumEdits] = useState<{ key: string; value: PostpartumExam } | null>(null);
  const [pcosEdits, setPcosEdits] = useState<{ key: string; value: PcosExam } | null>(null);
  const [terminationEdits, setTerminationEdits] = useState<{ key: string; value: TerminationExam } | null>(null);
  const [dischargeEdits, setDischargeEdits] = useState<{ key: string; value: DischargeExam } | null>(null);
  const [perimenopauseEdits, setPerimenopauseEdits] = useState<{ key: string; value: PerimenopauseExam } | null>(null);
  const [soapAssessmentDraft, setSoapAssessmentDraft] = useState("");
  const [soapPlanDraft, setSoapPlanDraft] = useState("");
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const audioChunksRef = React.useRef<Blob[]>([]);
  const [postVisitSummarySending, setPostVisitSummarySending] = useState(false);
  const [postVisitSummaryResult, setPostVisitSummaryResult] = useState<string | null>(null);
  const [soapSaving, setSoapSaving] = useState(false);
  const [soapSavedMsg, setSoapSavedMsg] = useState<string | null>(null);
  const [fundalHeightVal, setFundalHeightVal] = useState('');
  const [fetalHeartRateVal, setFetalHeartRateVal] = useState('');

  const queryClient = useQueryClient();
  const deletePatientReport = async (patientId: number, reportId: number) => {
    const response = await fetch(`/api/patients/${patientId}/reports/${reportId}`, { method: "DELETE" });
    if (!response.ok) {
      await readApiResponse(response);
      throw new Error("Could not delete the report. Try again.");
    }
    await queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/documents`] });
    toast({ title: "Report deleted", description: "Any S3 file deletion is queued." });
  };
  const updateAppointmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, unknown> }) => {
      const res = await fetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update appointment');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/appointments'] });
    },
    onError: (err: Error) => {
      toast({
        title: "Update failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const formatWaitTime = (checkedInAt?: string) => {
    if (!checkedInAt) return null;
    const diffMs = Date.now() - new Date(checkedInAt).getTime();
    if (diffMs < 0 || isNaN(diffMs)) return null;
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "< 1m wait";
    if (mins < 60) return `${mins}m wait`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m wait`;
  };

  const handleStartConsultation = async (patient: any) => {
    const aptId = patient.appointmentId;
    if (aptId) {
      try {
        await updateAppointmentMutation.mutateAsync({
          id: aptId,
          data: {
            status: 'in-consultation',
            seenAt: new Date().toISOString(),
          },
        });
      } catch (e) {
        console.error("Failed to set appointment in-consultation", e);
        return;
      }
    }
    navigateToPatient(patient);
  };

  const handleCompleteConsultation = async (patient: any) => {
    const aptId = patient?.appointmentId || activeAppointment?.id;
    if (aptId) {
      try {
        await updateAppointmentMutation.mutateAsync({
          id: aptId,
          data: {
            status: 'completed',
            completedAt: new Date().toISOString(),
          },
        });
        toast({
          title: "Consultation Completed",
          description: "Visit marked completed. Post-visit summary generated.",
        });
      } catch (e: any) {
        toast({
          title: "Completion error",
          description: e?.message || "Failed to complete appointment",
          variant: "destructive"
        });
      }
    } else {
      toast({
        title: "Visit Completed",
        description: "Patient consultation finalized.",
      });
    }
  };


  const patientsQuery = useQuery({
    queryKey: ['/api/patients', clinicianProvider?.id],
    queryFn: async () => {
      const url = clinicianProvider?.id ? `/api/patients?providerId=${clinicianProvider.id}` : '/api/patients';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch patients');
      return res.json();
    },
    refetchInterval: 30000,
  });
  const pregnancyFollowUps = usePregnancyFollowUps((patientsQuery.data || []).map((patient: { id: number }) => patient.id),
    true, patientsQuery.isSuccess);
  const patients = useMemo(() => (patientsQuery.data || []).map((patient: Record<string, unknown>) =>
    ({ ...patient, riskScore: presentPatientRisk(patient.riskScore),
      pregnancyFollowUp: pregnancyFollowUps.data?.[String(patient.id)] })), [patientsQuery.data, pregnancyFollowUps.data]);

  const hormoneQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/hormones`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/hormones`);
      if (!res.ok) throw new Error('Failed to fetch hormone data');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const hormoneData = hormoneQuery.data || [];

  const pregnancyQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/pregnancy-metrics`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/pregnancy-metrics`);
      if (!res.ok) throw new Error('Failed to fetch pregnancy data');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const pregnancyData = pregnancyQuery.data || [];

  const follicleQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/follicle-data`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/follicle-data`);
      if (!res.ok) throw new Error('Failed to fetch follicle data');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const follicleData = follicleQuery.data || [];

  const usgQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/usg-data`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/usg-data`);
      if (!res.ok) throw new Error('Failed to fetch USG data');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const usgData = usgQuery.data || [];

  const visitHistoryQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/visit-history`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/visit-history`);
      if (!res.ok) throw new Error('Failed to fetch visit history');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const visitHistory = visitHistoryQuery.data || [];
  const appointmentHistoryQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/appointment-history`],
    queryFn: async ({ signal }) => readAppointmentHistory(
      await receptionRequest<unknown>(`/api/patients/${selectedPatient.id}/appointment-history`, { signal }), selectedPatient.id,
    ),
    enabled: !!selectedPatient,
    refetchInterval: 30_000,
  });
  const sortedVisitHistory = [...visitHistory].sort((a: any, b: any) =>
    new Date(a.date).getTime() - new Date(b.date).getTime() || a.id - b.id
  );
  const latestVisit = sortedVisitHistory.length > 0 ? sortedVisitHistory[sortedVisitHistory.length - 1] : null;
  const latestVisitMatchesAppointment = Boolean(
    selectedPatient?.appointmentId && latestVisit?.appointmentId &&
    String(latestVisit.appointmentId) === String(selectedPatient.appointmentId)
  );
  const currentEncounterVisit = latestVisitMatchesAppointment ? latestVisit : null;
  const previousVisit = latestVisitMatchesAppointment
    ? sortedVisitHistory[sortedVisitHistory.length - 2] || null
    : latestVisit;
  const isFollowUpVisit = Boolean(previousVisit);

  const pregnancyContext = useMemo(() => {
    const lmpValue = selectedPatient?.lmp;
    if (!lmpValue) return null;
    const match = String(lmpValue).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const [, year, month, day] = match;
    const lmpUtc = Date.UTC(Number(year), Number(month) - 1, Number(day));
    const today = new Date();
    const asOf = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (!pregnancyDatingFromLmp(`${year}-${month}-${day}`, asOf)) return null;
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const elapsedDays = Math.floor((todayUtc - lmpUtc) / 86_400_000);
    if (!Number.isFinite(elapsedDays) || elapsedDays < 0) return null;
    const weeks = Math.floor(elapsedDays / 7);
    const days = elapsedDays % 7;
    const trimester = weeks < 14 ? 'First trimester' : weeks < 28 ? 'Second trimester' : 'Third trimester';
    const dueDate = new Date(lmpUtc + 280 * 86_400_000);
    return {
      weeks,
      days,
      trimester,
      dueDate: dueDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }),
      dueDateShort: dueDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit', timeZone: 'UTC' }),
    };
  }, [selectedPatient?.lmp]);

  const showPregnancyContext = careMode === 'pregnancy' ||
    String(selectedPatient?.pregnancyStatus || '').toLowerCase() === 'pregnant' ||
    String(selectedPatient?.type || '').toLowerCase().includes('pregnan');
  const patientOverviewTabs: { id: PatientDetailTab; label: string }[] = [
    { id: 'consultation', label: 'Consultation' },
    { id: 'record', label: 'Record' },
    { id: 'medicine', label: 'Medicine' },
    ...(showMenopauseTab(careMode) ? [{ id: 'menopause' as const, label: 'Menopause' }] : []),
    ...(showPregnancyContext ? [{ id: 'vaccines' as const, label: 'Vaccines' }] : []),
    { id: 'investigations', label: 'Investigations' },
    { id: 'postop', label: 'Post-Op' },
    { id: 'genome', label: 'Genome' },
  ];

  const clinicalNotesQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/clinical-notes`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/clinical-notes`);
      if (!res.ok) throw new Error('Failed to fetch clinical notes');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const clinicalNotes: any[] = clinicalNotesQuery.data || [];
  const postVisitSummaryNotes = clinicalNotes.filter((n: any) => n.type === 'visit_summary');

  React.useEffect(() => {
    setFundalHeightVal((latestVisit?.vitals as any)?.fundalHeight || '');
    setFetalHeartRateVal((latestVisit?.vitals as any)?.fetalHeartRate || '');
  }, [latestVisit?.id]);

  const medicationsQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/medications`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/medications`);
      if (!res.ok) throw new Error('Failed to fetch medications');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const medications = medicationsQuery.data || [];
  const postpartumDeliveryQuery = useQuery({
    queryKey: ["/api/patients", selectedPatient?.id, "deliveries"],
    queryFn: async () => {
      const response = await fetch(`/api/patients/${selectedPatient?.id}/deliveries`);
      if (!response.ok) throw new Error("Unable to load postpartum delivery details");
      const body: unknown = await response.json();
      if (!Array.isArray(body)) throw new Error("Delivery record API returned invalid data");
      return body.map((record: unknown) => deliveryRecordSchema.parse(record));
    },
    enabled: Boolean(selectedPatient && careMode === "postpartum" && patientDetailTab === "consultation" && consultationStep === "reason"),
    retry: false,
  });
  const pregnancyEpisodesQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/pregnancy-episodes`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/pregnancy-episodes`);
      if (!res.ok) throw new Error("Unable to load saved pregnancy episodes");
      const body: unknown = await res.json();
      if (!Array.isArray(body)) {
        throw new Error("Pregnancy episode API returned invalid data");
      }
      return body.map((item: unknown) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Pregnancy episode API returned invalid data");
        const record = item as Record<string, unknown>;
        if (!Number.isSafeInteger(record.id) || !record.details || typeof record.details !== "object" || Array.isArray(record.details)) {
          throw new Error("Pregnancy episode API returned invalid data");
        }
        const details = record.details as Record<string, unknown>;
        if (!Number.isSafeInteger(details.number) || !["current", "past"].includes(String(details.status))) {
          throw new Error("Pregnancy episode API returned invalid data");
        }
        return { id: record.id as number, details: { number: details.number as number, status: details.status as "current" | "past" } };
      });
    },
    enabled: Boolean(selectedPatient && showPregnancyContext && patientDetailTab === "medicine"),
    retry: false,
  });
  const currentPregnancyEpisode = pregnancyEpisodesQuery.data?.find((episode) => episode.details.status === "current") || null;
  const savedPregnancyMedicationReconciliation = currentPregnancyEpisode
    ? selectedPatient?.history?.pregnancyMedicationReconciliations?.[String(currentPregnancyEpisode.id)]
    : null;
  const pregnancyMedicationReconciliation = savedPregnancyMedicationReconciliation &&
    typeof savedPregnancyMedicationReconciliation === "object" &&
    savedPregnancyMedicationReconciliation.status === "no-medicines" &&
    savedPregnancyMedicationReconciliation.episodeId === currentPregnancyEpisode?.id &&
    typeof savedPregnancyMedicationReconciliation.recordedAt === "string"
    ? savedPregnancyMedicationReconciliation as { status: "no-medicines"; episodeId: number; recordedAt: string }
    : null;
  const previousVisitPrescriptionItems: any[] = Array.isArray(previousVisit?.prescriptions) ? previousVisit.prescriptions : [];
  const prescriptionVisitRecords = visitHistory
    .map((visit: any) => ({
      visitId: visit.id,
      appointmentId: visit.appointmentId,
      date: String(visit.date || "").slice(0, 10),
      visitType: String(visit.visitType || "Visit"),
      medicines: visitMedicines(visit),
    }))
    .filter((visit: { medicines: ReturnType<typeof visitMedicines> }) => visit.medicines.length > 0)
    .sort((a: { date: string; visitId: number }, b: { date: string; visitId: number }) =>
      b.date.localeCompare(a.date) || b.visitId - a.visitId);
  const prescriptionMedicineCount = prescriptionVisitRecords.reduce((count: number, visit: { medicines: ReturnType<typeof visitMedicines> }) =>
    count + visit.medicines.length, 0);
  const activeMedicationRecords = medications.filter((med: any) => String(med.status || "active").toLowerCase() === "active");
  const pastMedicationRecords = medications.filter((med: any) => String(med.status || "active").toLowerCase() !== "active");
  const datedMedicationRecords = [...medications]
    .filter((med: any) => med.startDate)
    .sort((a: any, b: any) => String(b.startDate).localeCompare(String(a.startDate)));
  const latestMedicationDate = datedMedicationRecords[0]?.startDate;
  const latestMedicationRecords = latestMedicationDate
    ? datedMedicationRecords.filter((med: any) => med.startDate === latestMedicationDate)
    : medications.filter((med: any) => String(med.status || '').toLowerCase() === 'active');
  const lastPrescriptionItems = previousVisitPrescriptionItems.length > 0
    ? previousVisitPrescriptionItems.map((item: any) => typeof item === 'string'
      ? item
      : [item.name || item.medication || item.drug, item.dose, item.frequency].filter(Boolean).join(' · ')).filter(Boolean)
    : latestMedicationRecords.slice(0, 5).map((med: any) => [med.name, med.dose, med.frequency].filter(Boolean).join(' · '));
  const lastPrescriptionDate = previousVisitPrescriptionItems.length > 0 ? previousVisit?.date : latestMedicationDate;
  const lastPrescriptionLabel = previousVisitPrescriptionItems.length > 0
    ? 'Prescription from previous visit'
    : latestMedicationDate
      ? 'Most recently recorded medication'
      : latestMedicationRecords.length > 0
        ? 'Active medication list · prescription date unavailable'
      : 'No prior prescription recorded';
  const priorVisitContext = [
    previousVisit?.date ? `Previous visit date: ${previousVisit.date}` : '',
    previousVisit?.chiefComplaint || previousVisit?.subjective ? `Previous concern: ${previousVisit.chiefComplaint || previousVisit.subjective}` : '',
    previousVisit?.assessment || previousVisit?.diagnosis ? `Previous assessment: ${previousVisit.assessment || previousVisit.diagnosis}` : '',
    previousVisit?.planNotes ? `Previous plan: ${previousVisit.planNotes}` : '',
    lastPrescriptionItems.length ? `${lastPrescriptionLabel}${lastPrescriptionDate ? ` (${lastPrescriptionDate})` : ''}: ${lastPrescriptionItems.join('; ')}` : '',
    showPregnancyContext && pregnancyContext ? `LMP-derived gestational age: ${pregnancyContext.weeks} weeks ${pregnancyContext.days} days; ${pregnancyContext.trimester}.` : '',
  ].filter(Boolean).join('\n').slice(0, 4000);

  const labResultsQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/lab-results`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/lab-results`);
      if (!res.ok) throw new Error('Failed to fetch lab results');
      return res.json();
    },
    enabled: !!selectedPatient
  });
  const labResults = labResultsQuery.data || [];
  const flaggedLabResults = labResults.filter((result: { status?: string }) =>
    /low|high|abnormal|critical/i.test(result.status || ''),
  );
  const activeContextMedications = medications.filter((medication: { status?: string }) =>
    !medication.status || medication.status.toLowerCase() === 'active',
  );
  const flaggedCopilotLabs = flaggedLabResults.map((result: { id: number; testName?: string; status?: string; value?: number | null; unit?: string | null; results?: unknown }) => ({
      id: result.id,
      testName: result.testName,
      status: result.status,
      value: recordedLabValue(result),
    }));
  const reasonCopilotSuggestionsForVisit = reasonCopilotSuggestions(
    flaggedCopilotLabs,
    medicationsQuery.isSuccess
      ? pastMedicationRecords.map((medication: { id: number; name?: string; status?: string }) => ({
        id: medication.id,
        name: medication.name,
        status: medication.status,
      }))
      : [],
    medicationsQuery.isSuccess
      ? previousVisitPrescriptionItems.map((item: any) => typeof item === 'string'
        ? item
        : String(item.name || item.medication || item.drug || '')).filter((name: string) => name.trim())
      : [],
    medicationsQuery.isSuccess
      ? activeContextMedications.map((medication: { name?: string }) => medication.name || '')
      : [],
  );
  const addedCopilotQuestions = new Set(reasonCopilotQuestions(soapSubjectiveDraft));
  const activeConsultationScreenIndex = consultationScreens.findIndex((screen) =>
    screen.matches.includes(consultationStep),
  );
  const goBackOneScreen = () => {
    if (patientDetailTab !== 'consultation') { setPatientDetailTab('consultation'); return; }
    if (activeConsultationScreenIndex > 0) { setConsultationStep(consultationScreens[activeConsultationScreenIndex - 1].id); return; }
    setActiveView('patient_list');
  };

  const weightLogsQuery = useQuery<ClinicianWeightLog[]>({
    queryKey: [`/api/patients/${selectedPatient?.id}/weight-logs`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/weight-logs`);
      if (!res.ok) throw new Error('Failed to fetch weight logs');
      return res.json() as Promise<ClinicianWeightLog[]>;
    },
    enabled: !!selectedPatient
  });
  const weightLogs: ClinicianWeightLog[] = weightLogsQuery.data || [];
  const latestWeight: ClinicianWeightLog | null = weightLogs[0] ?? null;

  const bpLogsQuery = useQuery<ClinicianBpLog[]>({
    queryKey: [`/api/patients/${selectedPatient?.id}/bp-logs`],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/bp-logs`);
      if (!res.ok) throw new Error('Failed to fetch BP logs');
      return res.json() as Promise<ClinicianBpLog[]>;
    },
    enabled: !!selectedPatient
  });
  const bpLogsData: ClinicianBpLog[] = bpLogsQuery.data || [];
  const latestBP: ClinicianBpLog | null = bpLogsData[0] ?? null;

  const patientDocumentsQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/documents`, 'all'],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/documents`);
      if (!res.ok) throw new Error('Failed to fetch documents');
      return res.json();
    },
    enabled: !!selectedPatient && (patientDetailTab === 'summary' || patientDetailTab === 'record' || patientDetailTab === 'consultation' || patientDetailTab === 'investigations')
  });

  const labDocumentsQuery = useQuery({
    queryKey: [`/api/patients/${selectedPatient?.id}/documents`, 'lab'],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${selectedPatient?.id}/documents`);
      if (!res.ok) throw new Error('Failed to fetch documents');
      const docs = await res.json();
      return docs.filter((d: any) => d.category === 'Lab Report');
    },
    enabled: !!selectedPatient
  });
  const labDocuments = labDocumentsQuery.data || [];

  const fertilityAnalyticsQuery = useQuery({
    queryKey: ['/api/analytics/fertility'],
    queryFn: async () => {
      const res = await fetch('/api/analytics/fertility');
      if (!res.ok) throw new Error('Failed to fetch fertility analytics');
      return res.json();
    }
  });
  const fertilityAnalyticsData = fertilityAnalyticsQuery.data || [];

  const follicleDistributionQuery = useQuery({
    queryKey: ['/api/analytics/follicle-distribution'],
    queryFn: async () => {
      const res = await fetch('/api/analytics/follicle-distribution');
      if (!res.ok) throw new Error('Failed to fetch follicle distribution');
      return res.json();
    }
  });
  const follicleSizeDistribution = follicleDistributionQuery.data || [];

  const pregnancyRiskQuery = useQuery({
    queryKey: ['/api/analytics/pregnancy-risk'],
    queryFn: async () => {
      const res = await fetch('/api/analytics/pregnancy-risk');
      if (!res.ok) throw new Error('Failed to fetch pregnancy risk data');
      return res.json();
    }
  });
  const pregnancyRiskData = pregnancyRiskQuery.data || [];

  const postpartumQuery = useQuery({
    queryKey: ['/api/analytics/postpartum'],
    queryFn: async () => {
      const res = await fetch('/api/analytics/postpartum');
      if (!res.ok) throw new Error('Failed to fetch postpartum data');
      return res.json();
    }
  });
  const postpartumScoreData = postpartumQuery.data || [];

  const medicineCatalogQuery = useQuery({
    queryKey: ['/api/medicine-catalog'],
    queryFn: async () => {
      const res = await fetch('/api/medicine-catalog');
      if (!res.ok) throw new Error('Failed to fetch medicine catalog');
      return res.json();
    }
  });
  const medicineCatalog = medicineCatalogQuery.data || [];
  const [newMedName, setNewMedName] = useState('');
  const [newMedGeneric, setNewMedGeneric] = useState('');
  const [newMedDose, setNewMedDose] = useState('');
  const [newMedFrequency, setNewMedFrequency] = useState('');
  const [newMedRoute, setNewMedRoute] = useState('Oral');
  const [newMedCategory, setNewMedCategory] = useState('');
  const [catalogFilter, setCatalogFilter] = useState('');

  const addCatalogMutation = useMutation({
    mutationFn: async (entry: any) => {
      const res = await fetch('/api/medicine-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });
      if (!res.ok) throw new Error('Failed to add medicine');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-catalog'] });
      setNewMedName(''); setNewMedGeneric(''); setNewMedDose(''); setNewMedFrequency(''); setNewMedRoute('Oral'); setNewMedCategory('');
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-suggestions'] });
    },
  });

  const deleteCatalogMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/medicine-catalog/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to remove medicine');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-catalog'] });
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-suggestions'] });
    },
  });

  const [editingCatalogId, setEditingCatalogId] = useState<number | null>(null);
  const [editCatalogData, setEditCatalogData] = useState<any>({});

  const [riskDialogPatient, setRiskDialogPatient] = useState<any>(null);
  useEffect(() => {
    const refreshRisk = (previous: { id: number; riskScore?: unknown; type?: unknown; pregnancyStatus?: unknown; nextReview?: unknown } | null) => {
      const current = previous && patients.find((patient: Record<string, unknown>) => patient.id === previous.id);
      return current && (current.riskScore !== previous.riskScore ||
        (["type", "pregnancyStatus", "nextReview"] as const).some((key) => current[key] !== previous[key]))
        ? { ...previous, riskScore: current.riskScore, type: current.type, pregnancyStatus: current.pregnancyStatus, nextReview: current.nextReview } : previous;
    };
    setSelectedPatient(refreshRisk);
    setRiskDialogPatient(refreshRisk);
  }, [patients]);
  const [scoringPatientId, setScoringPatientId] = useState<number | null>(null);

  const updateCatalogMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await fetch(`/api/medicine-catalog/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update medicine');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-catalog'] });
      setEditingCatalogId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-suggestions'] });
    },
  });

  const [editingMedId, setEditingMedId] = useState<number | null>(null);
  const [editMedData, setEditMedData] = useState<any>({});

  const updateMedMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await fetch(`/api/medications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, startDate: data.startDate || null }),
      });
      if (!res.ok) throw new Error('Failed to update medication');
      return res.json();
    },
    onSuccess: () => {
      if (selectedPatient) queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient.id}/medications`] });
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-suggestions'] });
      setEditingMedId(null);
    },
    onError: (error: Error) => toast({ title: "Could not update medication", description: error.message, variant: "destructive" }),
  });

  const deleteMedMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/medications/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete medication');
    },
    onSuccess: () => {
      if (selectedPatient) queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient.id}/medications`] });
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-suggestions'] });
    },
    onError: (error: Error) => toast({ title: "Could not delete medication", description: error.message, variant: "destructive" }),
  });

  const [editingHistory, setEditingHistory] = useState(false);
  const [editHistoryData, setEditHistoryData] = useState<{ medical: string[]; surgical: string[]; drug: string[]; allergies: string[] }>({ medical: [], surgical: [], drug: [], allergies: [] });
  const [newHistoryItem, setNewHistoryItem] = useState({ medical: '', surgical: '', drug: '', allergies: '' });

  const updateHistoryMutation = useMutation({
    mutationFn: async (history: any) => {
      const res = await fetch(`/api/patients/${selectedPatient!.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ history }),
      });
      if (!res.ok) throw new Error('Failed to update history');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/patients'] });
      setEditingHistory(false);
    },
  });

  const [customInvestigations, setCustomInvestigations] = useState<{ name: string; description: string }[]>([]);
  const [newInvestigationName, setNewInvestigationName] = useState('');
  const [showAddInvestigation, setShowAddInvestigation] = useState(false);

  const toggleInvestigation = (name: string) => {
    setConsultationTests((current) => {
      const selected = current ?? visitTests(assessmentVisit);
      return selected.includes(name) ? selected.filter((test) => test !== name) : [...selected, name];
    });
  };

  const getCompletedInvestigations = () => {
    const completed = new Map<string, { date: string; source: string }>();

    (labResults || []).forEach((lr: any) => {
      const name = (lr.testName || '').toLowerCase().trim();
      if (name) completed.set(name, { date: lr.date, source: 'Lab Result' });
    });

    (usgData || []).forEach((u: any) => {
      if (u.week) {
        const weekNum = Number(u.week);
        if (weekNum <= 10) completed.set('usg - dating scan', { date: '', source: `USG Week ${u.week}` });
        else if (weekNum <= 14) completed.set('usg - nt scan', { date: '', source: `USG Week ${u.week}` });
        else if (weekNum <= 20) completed.set('usg - anomaly scan (tiffa)', { date: '', source: `USG Week ${u.week}` });
        else if (weekNum <= 28) completed.set('usg - fetal echocardiography', { date: '', source: `USG Week ${u.week}` });
        else if (weekNum <= 32) completed.set('usg - growth scan', { date: '', source: `USG Week ${u.week}` });
        else if (weekNum <= 36) completed.set('usg - growth scan (repeat)', { date: '', source: `USG Week ${u.week}` });
        else completed.set('usg - efw & doppler', { date: '', source: `USG Week ${u.week}` });
      }
    });

    (labDocuments || []).forEach((doc: any) => {
      const docName = (doc.name || '').toLowerCase().trim();
      if (docName) completed.set(docName, { date: doc.date, source: 'Uploaded Report' });
    });

    return completed;
  };

  const investigationAliases: Record<string, string[]> = {
    'cbc (complete blood count)': ['cbc', 'complete blood count', 'hemogram', 'haemogram', 'hemoglobin', 'haemoglobin', 'wbc', 'platelet', 'rbc count', 'hematocrit', 'blood count'],
    'cbc (repeat)': ['cbc', 'complete blood count', 'hemogram', 'haemogram', 'hemoglobin', 'haemoglobin'],
    'cbc + coagulation profile': ['cbc', 'coagulation', 'pt inr', 'aptt', 'prothrombin', 'bleeding time', 'clotting time'],
    'blood group & rh typing': ['blood group', 'rh typing', 'abo', 'rh factor', 'blood type'],
    'tsh (thyroid stimulating hormone)': ['tsh', 'thyroid stimulating', 'thyroid function'],
    'tsh (repeat if abnormal)': ['tsh', 'thyroid stimulating'],
    'tsh (repeat)': ['tsh', 'thyroid stimulating'],
    'random blood sugar (rbs)': ['rbs', 'random blood sugar', 'blood sugar', 'glucose random', 'blood glucose'],
    'ogtt (75g glucose tolerance test)': ['ogtt', 'glucose tolerance', 'gtt', 'oral glucose', 'fasting glucose', 'post prandial'],
    'glucose tolerance test': ['ogtt', 'glucose tolerance', 'gtt', 'oral glucose'],
    'hiv, hbsag, vdrl': ['hiv', 'hbsag', 'vdrl', 'hepatitis', 'hbv', 'hcv', 'syphilis'],
    'urine routine & microscopy': ['urine routine', 'urine microscopy', 'urinalysis', 'urine analysis', 'urine examination', 'urine test'],
    'urine routine': ['urine routine', 'urine microscopy', 'urinalysis', 'urine analysis', 'proteinuria'],
    'urine culture': ['urine culture', 'urine c/s', 'bacteriuria'],
    'rubella igg': ['rubella', 'rubella igg', 'german measles'],
    'blood pressure': ['blood pressure', 'bp recording'],
    'hormonal panel': ['fsh', 'lh', 'estradiol', 'e2', 'progesterone'],
    'day 2/3 hormonal panel': ['fsh', 'lh', 'amh', 'estradiol', 'anti mullerian'],
    'nt scan (nuchal translucency)': ['nt scan', 'nuchal translucency', 'nuchal fold'],
    'dual marker (papp-a + free β-hcg)': ['dual marker', 'papp-a', 'papp a', 'free beta hcg', 'double marker', 'first trimester screening'],
    'quadruple marker': ['quadruple marker', 'quad marker', 'afp', 'quad screen', 'triple marker'],
    'anti-d injection': ['anti-d', 'anti d', 'rhogam', 'rh immunoglobulin'],
    'gbs screening (vaginal swab)': ['gbs', 'group b strep', 'vaginal swab', 'streptococcus'],
    'nst (non-stress test)': ['nst', 'non-stress', 'non stress', 'cardiotocograph', 'ctg'],
    'nst (weekly)': ['nst', 'non-stress', 'non stress', 'ctg'],
    'bpp (biophysical profile)': ['bpp', 'biophysical profile'],
    'bishop score assessment': ['bishop score', 'cervical readiness'],
    'lipid profile': ['lipid', 'cholesterol', 'triglycerides', 'hdl', 'ldl', 'vldl'],
    'lft, kft': ['lft', 'kft', 'liver function', 'kidney function', 'sgot', 'sgpt', 'creatinine', 'bilirubin', 'albumin', 'ast', 'alt', 'bun', 'urea'],
    'vitamin d, b12': ['vitamin d', 'vitamin b12', '25 hydroxy'],
    'vitamin d, b12, ferritin': ['vitamin d', 'vitamin b12', 'ferritin', '25 hydroxy'],
    'day 21 progesterone': ['progesterone', 'day 21'],
    'semen analysis': ['semen analysis', 'sperm count', 'sperm motility'],
    'hsg (hysterosalpingography)': ['hsg', 'hysterosalpingography', 'tubal patency'],
    'karyotype': ['karyotype', 'chromosomal analysis'],
    'fasting insulin + glucose': ['fasting insulin', 'fasting glucose', 'homa-ir', 'insulin resistance'],
    'prolactin': ['prolactin', 'prl'],
    'tsh, free t3, free t4': ['tsh', 'free t3', 'free t4', 'ft3', 'ft4', 'triiodothyronine', 'thyroxine'],
  };

  const isInvestigationCompleted = (testName: string, completedMap: Map<string, { date: string; source: string }>) => {
    const lower = testName.toLowerCase().trim();
    if (completedMap.has(lower)) return completedMap.get(lower);

    const aliases = investigationAliases[lower] || [];
    const entries = Array.from(completedMap.entries());
    for (const [key, val] of entries) {
      if (key === lower) return val;
      if (aliases.some(alias => key.includes(alias))) return val;
    }
    return null;
  };

  const [showAddMedRow, setShowAddMedRow] = useState(false);
  const [medicineFilter, setMedicineFilter] = useState<"active" | "past" | "prescriptions">("active");
  const [confirmNoMedicines, setConfirmNoMedicines] = useState(false);
  const [prescriptionEntryOpen, setPrescriptionEntryOpen] = useState(false);
  const savedEncounterId = React.useRef<number | null>(null);
  const [consultationTests, setConsultationTests] = useState<string[] | null>(null);
  const [consultationTestPriority, setConsultationTestPriority] = useState<"Routine" | "Urgent" | null>(null);
  const [consultationMedicines, setConsultationMedicines] = useState<ReturnType<typeof visitMedicines> | null>(null);
  const [consultationTestDialogOpen, setConsultationTestDialogOpen] = useState(false);
  const [consultationMedicineDialogOpen, setConsultationMedicineDialogOpen] = useState(false);
  const [newMed, setNewMed] = useState({ name: '', dose: '', frequency: '', duration: '', instructions: '', route: '', startDate: '', status: 'Active', notes: '' });

  const addMedMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch(`/api/patients/${selectedPatient!.id}/medications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, startDate: data.startDate || null }),
      });

      if (!res.ok) throw new Error('Failed to add medication');
      return res.json();
    },
    onSuccess: () => {
      if (selectedPatient) queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient.id}/medications`] });
      queryClient.invalidateQueries({ queryKey: ['/api/medicine-suggestions'] });
      setShowAddMedRow(false);
      setNewMed({ name: '', dose: '', frequency: '', duration: '', instructions: '', route: '', startDate: '', status: 'Active', notes: '' });
    },
    onError: (error: Error) => toast({ title: "Could not add medication", description: error.message, variant: "destructive" }),
  });

  const recordNoMedicinesMutation = useMutation({
    mutationFn: async () => {
      if (!currentPregnancyEpisode || !selectedPatient) throw new Error("A saved current pregnancy is required.");
      const response = await fetch(`/api/patients/${selectedPatient.id}/pregnancy-episodes/${currentPregnancyEpisode.id}/medication-reconciliation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "no-medicines" }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `Could not save confirmation (HTTP ${response.status}).`);
      }
      const body = await response.json();
      if (!body?.reconciliation || body.reconciliation.episodeId !== currentPregnancyEpisode.id) {
        throw new Error("Medication reconciliation response did not match the current pregnancy.");
      }
      return body.reconciliation;
    },
    onSuccess: (reconciliation) => {
      const episodeId = String(reconciliation.episodeId);
      setSelectedPatient((patient: any) => patient ? {
        ...patient,
        history: {
          ...(patient.history || {}),
          pregnancyMedicationReconciliations: {
            ...(patient.history?.pregnancyMedicationReconciliations || {}),
            [episodeId]: reconciliation,
          },
        },
      } : patient);
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setConfirmNoMedicines(false);
    },
    onError: (error: Error) => toast({ title: "Could not record medication status", description: error.message, variant: "destructive" }),
  });

  const dashboardStatsQuery = useQuery({
    queryKey: ['/api/dashboard/stats'],
    queryFn: async () => {
      const res = await fetch('/api/dashboard/stats');
      if (!res.ok) throw new Error('Failed to fetch dashboard stats');
      return res.json();
    },
    refetchInterval: 60000,
  });
  const dashStats = dashboardStatsQuery.data;

  const pcosQuery = useQuery({
    queryKey: ['/api/analytics/pcos'],
    queryFn: async () => {
      const res = await fetch('/api/analytics/pcos');
      if (!res.ok) throw new Error('Failed to fetch PCOS data');
      return res.json();
    }
  });
  const pcosSymptomData = pcosQuery.data || [];

  // The unfiltered list needs a staff token, so fetch each day in the selected range instead.
  const appointmentsQuery = useQuery({
    queryKey: ['/api/appointments', queueDateFrom, queueDateTo],
    queryFn: async () => {
      const days: string[] = [];
      const cursor = new Date(`${queueDateFrom}T00:00:00`);
      const end = new Date(`${queueDateTo}T00:00:00`);
      while (cursor <= end && days.length < 31) {
        days.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`);
        cursor.setDate(cursor.getDate() + 1);
      }
      const results = await Promise.all(days.map(async (day) => {
        const res = await fetch(`/api/appointments?date=${day}`);
        if (!res.ok) throw new Error('Failed to fetch');
        return res.json();
      }));
      return results.flat();
    },
    refetchInterval: 30000,
  });
  const appointments = appointmentsQuery.data || [];

  const directoryAppointmentsQuery = useQuery<DirectoryAppointment[]>({
    queryKey: ['/api/appointments', 'directory', patientDirectoryDateFrom, patientDirectoryDateTo],
    enabled: Boolean(patientDirectoryDateFrom || patientDirectoryDateTo),
    queryFn: ({ signal }) => fetchDirectoryAppointments(patientDirectoryDateFrom, patientDirectoryDateTo, signal),
    refetchInterval: 30000,
  });
  const directoryToday = calendarDateValue(new Date());
  const upcomingDirectoryAppointmentsQuery = useQuery<DirectoryAppointment[]>({
    queryKey: ['/api/appointments', 'directory', directoryToday, ''],
    enabled: activeView === 'patient_list',
    queryFn: ({ signal }) => fetchDirectoryAppointments(directoryToday, '', signal),
    refetchInterval: 30000,
  });

  const activeAppointment = useMemo(() => {
    if (!selectedPatient) return null;
    if ((selectedPatient as any).appointmentId) {
      const found = appointments.find((a: any) => a.id === (selectedPatient as any).appointmentId)
        || appointmentHistoryQuery.data?.find((a) => a.id === selectedPatient.appointmentId);
      if (found) return found;
    }
    const todayStr = indiaToday();
    return [...appointments, ...(appointmentHistoryQuery.data || [])].find((a) => a.patientId === selectedPatient.id && a.date === todayStr && a.status !== 'cancelled' && a.status !== 'Cancelled') || null;
  }, [selectedPatient, appointments, appointmentHistoryQuery.data]);

  const activeAppointmentStatus = String(activeAppointment?.status || '').toLowerCase();
  const isConsultationInProgress = ['in-consultation', 'with-doctor'].includes(activeAppointmentStatus) && !activeAppointment?.completedAt;
  const isConsultationCompleted = activeAppointmentStatus === 'completed' || Boolean(activeAppointment?.completedAt);
  const consultationTimerEnd = activeAppointment?.completedAt
    || (isConsultationInProgress ? new Date(consultationClockNow).toISOString() : null);
  const consultationDuration = formatConsultationDuration(activeAppointment?.seenAt, consultationTimerEnd);

  useEffect(() => {
    if (patientDetailTab !== 'consultation' || !isConsultationInProgress || !activeAppointment?.seenAt) return;

    setConsultationClockNow(Date.now());
    const timerId = window.setInterval(() => setConsultationClockNow(Date.now()), 15_000);
    return () => window.clearInterval(timerId);
  }, [patientDetailTab, isConsultationInProgress, activeAppointment?.id, activeAppointment?.seenAt]);

  useEffect(() => {
    if (!showPregnancyContext) return;
    const report = [
      activeAppointment?.chiefComplaint,
      selectedPatient?.appointmentChiefComplaint,
      activeAppointment?.reason,
    ].filter((value): value is string => typeof value === "string").join("\n");
    const match = report.match(/Pregnancy symptoms:\s*([^\n]+)/i);
    if (!match) return;
    const known = pregnancySymptomOptions(pregnancyContext?.weeks ?? null);
    const selected = known.filter((symptom) => match[1].split(",").some((value) => value.trim().toLowerCase() === symptom.toLowerCase()));
    if (selected.length) setPregnancySymptomSelections((current) => [...new Set([...current, ...selected])]);
  }, [activeAppointment?.chiefComplaint, activeAppointment?.reason, selectedPatient?.appointmentChiefComplaint, showPregnancyContext, pregnancyContext?.weeks]);

  const measurementAppointments = useMemo(() => {
    const history = appointmentHistoryQuery.data || [];
    if (!activeAppointment) return history;
    return [...history.filter((appointment) => appointment.id !== activeAppointment.id), activeAppointment];
  }, [appointmentHistoryQuery.data, activeAppointment]);
  const vitalTrends = useMemo(() => clinicalVitalTrends(visitHistory, measurementAppointments, bpLogsData, weightLogs, []),
    [visitHistory, measurementAppointments, bpLogsData, weightLogs]);
  const trendBpLogs = vitalTrends.bp.flatMap((point) => point.secondary == null ? [] : [{
    date: point.date, systolic: point.value, diastolic: point.secondary,
    pulse: bpLogsData.find((log) => log.date.slice(0, 10) === point.date && log.systolic === point.value && log.diastolic === point.secondary)?.pulse,
  }]);
  const trendWeightLogs = vitalTrends.weight.map((point) => ({ date: point.date, weight: point.value, unit: "kg" }));

  const surveyPatient = patients.find((patient: any) => patient.id === selectedPatient?.id) || selectedPatient;
  const contextAppointmentId = activeAppointment?.id || selectedPatient?.appointmentId;
  const currentSurveyComplaint = contextAppointmentId != null &&
    String(surveyPatient?.history?.onboardingAppointmentId) === String(contextAppointmentId)
    ? surveyPatient?.history?.onboarding?.chiefComplaint
    : undefined;
  const consultationReason = [
    activeAppointment?.chiefComplaint,
    selectedPatient?.appointmentChiefComplaint,
    activeAppointment?.reason,
    currentSurveyComplaint,
  ].find((value): value is string => typeof value === 'string' && value.trim().length > 0) || 'Not recorded';
  const recordHistory = surveyPatient?.history || {};
  const reportedHealthHistory = recordHistory.onboarding?.health || {};
  const recordedPlanAllergies = displayHistoryValue(recordHistory.allergies);
  const reportedPlanAllergies = displayHistoryValue(reportedHealthHistory.allergies);
  const planAllergies = [
    recordedPlanAllergies && `Recorded: ${recordedPlanAllergies}`,
    reportedPlanAllergies && `Patient-reported: ${reportedPlanAllergies}`,
  ].filter(Boolean).join(' · ');
  const recordedGravida = displayHistoryValue(recordHistory.obstetric?.gravida);
  const recordedParity = displayHistoryValue(recordHistory.obstetric?.parity);
  const reasonHistorySummary = [
    [recordedGravida, recordedParity && !recordedGravida.includes(recordedParity) ? recordedParity : ''].filter(Boolean).join(' '),
    displayHistoryValue(recordHistory.surgical ?? recordHistory.obstetric?.surgicalHistory ?? reportedHealthHistory.surgeries).replace(/^/u, 'Surgical: '),
    displayHistoryValue(recordHistory.medical ?? reportedHealthHistory.conditions).replace(/^/u, 'Medical: '),
    displayHistoryValue(recordHistory.drug ?? reportedHealthHistory.medications).replace(/^/u, 'Medicines: '),
    displayHistoryValue(recordHistory.allergies ?? reportedHealthHistory.allergies).replace(/^/u, 'Allergies: '),
  ].filter((value) => !/^(?:Surgical|Medical|Medicines|Allergies):\s*$/.test(value)).join(' · ');
  const latestPostpartumDelivery = [...(postpartumDeliveryQuery.data || [])]
    .sort((left, right) => right.deliveryDate.localeCompare(left.deliveryDate))[0];
  const postpartumDeliverySummary = latestPostpartumDelivery ? [
    `${latestPostpartumDelivery.deliveryMode === "Caesarean" ? "LSCS" : latestPostpartumDelivery.deliveryMode} · ${new Date(`${latestPostpartumDelivery.deliveryDate}T12:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}`,
    latestPostpartumDelivery.babies.map((baby) => [
      baby.sex === "Female" ? "baby girl" : baby.sex === "Male" ? "baby boy" : "baby",
      baby.birthWeightGrams == null ? "" : `${(baby.birthWeightGrams / 1000).toFixed(baby.birthWeightGrams % 1000 === 0 ? 0 : 1)} kg`,
    ].filter(Boolean).join(" ")).join(", "),
  ].filter(Boolean).join(" · ") : "";
  const postpartumFeedingHistory = ({
    exclusive: "Exclusive breastfeeding",
    partial: "Partial breastfeeding",
    no: "Not breastfeeding",
  } as Record<string, string>)[String(recordHistory.onboarding?.breastfeeding || "").toLowerCase()] || "";
  const postpartumReasonHistorySummary = [
    postpartumDeliverySummary,
    postpartumFeedingHistory,
    reasonHistorySummary,
  ].filter(Boolean).join(" · ");
  const patientVitals = activeAppointment?.vitals || selectedPatient?.appointmentVitals || {};
  const pcosHeightCm = Number(selectedPatient?.height);
  const pcosWeightKg = Number(selectedPatient?.weight);
  const pcosBmi = Number.isFinite(pcosHeightCm) && pcosHeightCm > 0 && Number.isFinite(pcosWeightKg) && pcosWeightKg > 0
    ? (pcosWeightKg / ((pcosHeightCm / 100) ** 2)).toFixed(1)
    : "";
  const pcosExaminationContext: PcosExaminationContext = {
    bmi: pcosBmi,
    bloodPressure: typeof patientVitals.bp === "string" ? patientVitals.bp : "",
  };
  const patientProfileHistory = surveyPatient?.history || {};
  const patientIntakeHistory = patientProfileHistory.onboarding || {};
  const patientLifestyleHistory = patientIntakeHistory.lifestyle || {};
  const patientGynecologyHistory = patientIntakeHistory.gyn || {};
  const perimenopausePapHistory = displayHistoryValue(patientGynecologyHistory.lastPap);
  const railLmpDate = selectedPatient?.lmp ? new Date(`${String(selectedPatient.lmp).slice(0, 10)}T12:00:00`) : null;
  const railLastPeriod = railLmpDate && Number.isFinite(railLmpDate.getTime())
    ? railLmpDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
    : '—';
  const perimenopauseExaminationContext: PerimenopauseExaminationContext = {
    ...pcosExaminationContext,
    lastPap: perimenopausePapHistory === 'Not recorded' ? '' : perimenopausePapHistory,
  };
  const relationshipStatus = displayHistoryValue(patientLifestyleHistory.relationship);
  const marriedSince = displayHistoryValue(
    patientProfileHistory.obstetric?.marriedSince ||
      patientLifestyleHistory.marriedSince ||
      patientProfileHistory.marriedSince,
  );
  const maritalSummary = relationshipStatus.toLowerCase() === 'married' && marriedSince
    ? `Married · since ${marriedSince}`
    : relationshipStatus || marriedSince || 'Not recorded';
  const pcosFamilyHistory = displayHistoryValue(recordHistory.family || patientIntakeHistory.health?.familyHistory);
  const pcosReasonHistorySummary = [
    maritalSummary !== 'Not recorded' ? maritalSummary : '',
    reasonHistorySummary,
    pcosFamilyHistory && `Family history: ${pcosFamilyHistory}`,
  ].filter(Boolean).join(' · ');
  const summaryPatientFields = [
    {
      label: 'LMP',
      value: selectedPatient?.lmp
        ? new Date(selectedPatient.lmp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : 'Not recorded',
    },
    {
      label: 'CYCLE LENGTH',
      value: selectedPatient?.cycleLength
        ? `${selectedPatient.cycleLength} days`
        : displayHistoryValue(patientIntakeHistory.cycle?.cycleLength) || 'Not recorded',
    },
    ...(showPregnancyContext ? [{
      label: 'POG · LMP ESTIMATE',
      value: pregnancyContext
        ? `${pregnancyContext.weeks}w ${pregnancyContext.days}d · EDD ${pregnancyContext.dueDate}`
        : 'Valid LMP required',
    }] : []),
    {
      label: 'BLOOD GROUP',
      value: displayHistoryValue(
        selectedPatient?.bloodGroup ||
          patientProfileHistory.obstetric?.bloodGroup ||
          patientProfileHistory.medical?.bloodGroup,
      ) || 'Not recorded',
    },
    {
      label: 'ALLERGIES',
      value: displayHistoryValue(patientProfileHistory.allergies) || 'Not recorded',
    },
    { label: 'MARRIED SINCE', value: maritalSummary },
    {
      label: 'CONTRACEPTION',
      value: displayHistoryValue(selectedPatient?.contraception || patientGynecologyHistory.birthControl) || 'Not recorded',
    },
  ];
  const displayedPatientAge = patientAge(surveyPatient || {}, indiaToday(), [...visitHistory, ...(appointmentHistoryQuery.data || [])]);
  const hpvClinicStatus = useHpvClinicStatuses([selectedPatient?.id]);
  const selectedHpvClinicStatus = hpvClinicStatus(selectedPatient?.id);
  const selectedHpvStatus = hpvProtection(hpvSurveyAnswer(surveyPatient), selectedHpvClinicStatus);
  const consultationSurvey = consultationSurveyForVisit(
    surveyPatient?.history, activeAppointment?.id || (selectedPatient as any)?.appointmentId,
  );
  const consultationSurveyKey = `${selectedPatient?.id ?? ''}:${activeAppointment?.id || (selectedPatient as any)?.appointmentId || ''}`;
  const consultationAppointmentId = activeAppointment?.id || selectedPatient?.appointmentId;
  useEffect(() => {
    if (patientDetailTab !== 'consultation' || !selectedPatient || consultationReason === 'Not recorded') return;
    if (seededReasonKeyRef.current === consultationSurveyKey) return;
    seededReasonKeyRef.current = consultationSurveyKey;
    setSoapSubjectiveDraft((current) => current.trim() ? current : consultationReason);
  }, [patientDetailTab, selectedPatient?.id, consultationReason, consultationSurveyKey]);
  const assessmentVisit = currentEncounterVisit || visitHistory.find(
    (visit: { id: number; appointmentId?: number }) => visit.id === savedEncounterId.current ||
      (consultationAppointmentId && String(visit.appointmentId) === String(consultationAppointmentId)),
  );
  const savedHistory = readConsultationHistory(examinationRecord(assessmentVisit?.examination).consultationHistory);
  const effectiveSurvey = effectiveConsultationSurvey(
    consultationSurvey, { answers: {} }, showPregnancyContext ? ['Pregnancy-related concern'] : [], savedHistory,
  );
  const selectedPaths = effectiveSurvey.paths;
  const selectedDirections = effectiveSurvey.directions;
  const guidedAnswers = effectiveSurvey.answers;
  const isPostpartumConsultation = careMode === "postpartum" && !showPregnancyContext;
  const isPcosConsultation = !showPregnancyContext && !isPostpartumConsultation &&
    /pcos/i.test([selectedPatient?.type, selectedPatient?.mode, activeAppointment?.reason, activeAppointment?.chiefComplaint, selectedPatient?.appointmentChiefComplaint].join(' '));
  const isPerimenopauseConsultation = !showPregnancyContext && !isPostpartumConsultation && !isPcosConsultation &&
    /peri.?menopaus|menopaus|climacteric/i.test([selectedPatient?.type, selectedPatient?.mode, activeAppointment?.reason, activeAppointment?.chiefComplaint, selectedPatient?.appointmentChiefComplaint].join(' '));
  const isTerminationConsultation = !isPostpartumConsultation && !isPcosConsultation && !isPerimenopauseConsultation &&
    (pregnancyPlanChoice === 'terminate' || (pregnancyPlanChoice !== 'continue' &&
    /terminat|(?:end|ending) (?:the|her) pregnancy|abortion|\bMTP\b/i.test([selectedPatient?.appointmentChiefComplaint, activeAppointment?.reason, activeAppointment?.chiefComplaint, soapSubjectiveDraft].join(' '))));
  const isDischargeConsultation = !showPregnancyContext && !isPostpartumConsultation && !isPcosConsultation && !isPerimenopauseConsultation && !isTerminationConsultation &&
    /discharge|leucorrh/i.test([selectedPatient?.appointmentChiefComplaint, activeAppointment?.reason, activeAppointment?.chiefComplaint, soapSubjectiveDraft].join(' '));
  const isEndometriosisConsultation = !showPregnancyContext && !isPostpartumConsultation && !isPcosConsultation && !isPerimenopauseConsultation && !isTerminationConsultation && !isDischargeConsultation &&
    /endometrio|dysmenorrh|painful (?:period|menses)/i.test([selectedPatient?.appointmentChiefComplaint, activeAppointment?.reason, activeAppointment?.chiefComplaint, soapSubjectiveDraft].join(' '));
  const attentionNotes: string[] = (() => {
    if (!isDischargeConsultation && !isTerminationConsultation) return [];
    type LabLike = { testName?: string; value?: number | null; unit?: string | null; results?: unknown; status?: string };
    const latestLab = (pattern: RegExp): LabLike | undefined => labResults.find((result: LabLike) => pattern.test(result.testName || ''));
    const labNote = (label: string, result?: LabLike) => result
      ? [[label || result.testName || 'Lab result', recordedLabValue(result), result.status ? String(result.status).toLowerCase() : ''].filter(Boolean).join(' ')]
      : [];
    const antibiotic = medications.find((medication: { name?: string; medicineName?: string }) =>
      /antibiotic|cillin|mycin|floxacin|cef|cycline|nidazole|azole|sulfa|cotrimox/i.test(medication.name || medication.medicineName || ''));
    return [
      ...labNote('Urine pregnancy test', latestLab(/pregnan|\bupt\b|hcg/i)),
      ...(isDischargeConsultation && perimenopausePapHistory !== 'Not recorded' ? [`Pap smear ${perimenopausePapHistory}`] : []),
      ...(isDischargeConsultation ? labNote('', latestLab(/glucose|\bfbs\b|\bfbg\b/i)) : []),
      ...(isDischargeConsultation && (antibiotic || dischargeRisks.includes('Antibiotics recently'))
        ? [antibiotic ? `Antibiotic on record: ${antibiotic.name || antibiotic.medicineName}` : 'Antibiotics recently'] : []),
    ];
  })();
  const perimenopauseContraception = displayHistoryValue(
    surveyPatient?.contraception || patientGynecologyHistory.birthControl,
  );
  const perimenopauseHistorySummary = [
    perimenopauseContraception !== 'Not recorded' ? `Contraception: ${perimenopauseContraception}` : '',
    reasonHistorySummary,
  ].filter(Boolean).join(' · ');
  const pcosGlucoseResult = isPcosConsultation
    ? flaggedLabResults.find((result: { testName?: string; status?: string }) =>
      /fasting(?:\s+blood)?\s+glucose|glucose\s+fasting/i.test(result.testName || ''))
    : undefined;
  const pcosMetabolicPrompt = pcosGlucoseResult
    ? `Fasting glucose${pcosGlucoseResult.value == null ? "" : ` ${pcosGlucoseResult.value}${pcosGlucoseResult.unit ? ` ${pcosGlucoseResult.unit}` : ""}`} flagged ${pcosGlucoseResult.status}. Consider checking the neck and underarms for dark patches.`
    : "";
  const pcosLmp = [selectedPatient?.lmp, patientIntakeHistory.cycle?.lastPeriod]
    .find((value): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value.trim())) || '';
  const pcosTypicalCycleLength = displayHistoryValue(
    selectedPatient?.cycleLength || patientIntakeHistory.cycle?.cycleLength,
  );
  const pcosCycleRegularity = displayHistoryValue(patientIntakeHistory.cycle?.regularity);
  const reasonDurationOptions = isTerminationConsultation
    ? ['Just found out', '1 week', '2 weeks', '3 weeks +']
    : isDischargeConsultation
      ? ['Few days', '1 week', '3 weeks', '1 month +']
    : isEndometriosisConsultation
      ? ['6 months', '1 year', '3 years', '5 years +']
    : isPcosConsultation
    ? ['3 months', '6 months', '8 months +', '1 year +']
    : isPerimenopauseConsultation
      ? ['3 months', '6 months', '1 year +']
    : isPostpartumConsultation
    ? ['Today', 'Few days', '1 week', '2 weeks']
    : ['Today', 'Few days', '1 week', '2 weeks', '1 month+'];
  const terminationWishOptions = ['Wants to end the pregnancy', 'Unsure', 'Wants to continue'];
  const terminationCounsellingOptions = ['All options explained', 'Risks explained', 'Her reasons noted (optional)', 'Support person with her'];
  const terminationPrivacyOptions = ['No SMS or app messages', 'Paper summary only', 'Share with family: No'];
  const reasonRedFlagOptions = isTerminationConsultation
    ? ['Severe one-sided pain', 'Shoulder-tip pain', 'Heavy bleeding', 'Dizzy or faint']
    : isDischargeConsultation
    ? ['Lower tummy pain', 'Fever with pain']
    : isEndometriosisConsultation
    ? ['Sudden severe pain', 'Fainting', 'Fever', 'Heavy bleeding']
    : showPregnancyContext
    ? ['Headache / blurred vision', 'Bleeding / leaking', 'Less fetal movement', 'Contractions']
    : isPostpartumConsultation
      ? ['Heavy bleeding', 'Fever', 'Breast lump or pain', 'Calf pain or swelling', 'Chest pain or breathless', 'Low mood or self-harm thoughts']
      : isPcosConsultation
        ? ['Very heavy bleeding', 'Severe pelvic pain', 'Fainting or dizziness']
      : isPerimenopauseConsultation
        ? ['Bleeding after sex', 'Bleeding between periods', 'Very heavy bleeding', 'Pelvic pain', 'Thoughts of self-harm']
      : ['Severe pain', 'Heavy bleeding', 'Fever', 'Fainting'];
  const dischargeAttributeGroups = [
    { key: 'Colour', options: ['White', 'Yellow', 'Green', 'Grey', 'Brown or bloody'] },
    { key: 'Smell', options: ['None', 'Fishy', 'Foul'] },
    { key: 'Looks like', options: ['Thick, curdy', 'Watery', 'Sticky', 'Frothy'] },
    { key: 'Amount', options: ['Little', 'Moderate', 'Heavy'] },
  ];
  const dischargeRiskOptions = ['New partner', 'Antibiotics recently', 'Partner has symptoms'];
  const endoAttributeGroups = [
    { key: 'Pain score', options: ['1-3 mild', '4-6 moderate', '7-8 severe', '9-10 worst'] },
    { key: 'Missed work or college', options: ['None', '1-2 days a month', '3+ days a month'] },
    { key: 'Painkillers', options: ['Work well', 'Partly', 'Barely help'] },
    { key: 'Trying to conceive', options: ['Not trying', 'Under 6 months', '6-12 months', '12 months +'] },
  ];
  const endoHistoryOptions = ['Earlier scan', 'Laparoscopy before', 'Hormone treatment before', 'Family history of endometriosis'];
  const reasonSymptomOptions = isEndometriosisConsultation
    ? ['Painful periods', 'Pain during sex', 'Pain passing stool or urine in periods', 'Pain between periods', 'Lower back pain']
    : isDischargeConsultation
    ? ['Itching', 'Burning on passing urine', 'Pain during sex', 'Sore or blisters', 'Bleeding after sex']
    : showPregnancyContext
    ? [...new Set([...pregnancySymptomOptions(pregnancyContext?.weeks ?? null), 'Tiredness', 'Swelling', 'Breathlessness', 'Palpitations'])]
    : isPostpartumConsultation
      ? ['Wound pain', 'Poor sleep', 'Tired', 'Feeding trouble', 'Mood low', 'Dizziness']
      : isPcosConsultation
        ? ['Acne', 'Excess hair', 'Hair thinning', 'Weight gain', 'Low mood', 'Tired']
      : ['Pelvic pain', 'Bleeding', 'Discharge', 'Tiredness', 'Nausea', 'Other'];
  const menopauseReasonSymptoms = [
    { key: 'hotFlushes', label: 'Hot flushes' },
    { key: 'nightSweats', label: 'Night sweats' },
    { key: 'sleep', label: 'Sleep' },
    { key: 'mood', label: 'Mood or anxiety' },
    { key: 'vaginal', label: 'Vaginal dryness' },
    { key: 'physical', label: 'Joint aches' },
  ] as const;
  const menopauseReasonSeverityOptions = ['None', 'Mild', 'Moderate', 'Severe'];
  const ratedMenopauseSymptoms = Object.values(menopauseSymptomRatings).filter(Boolean);
  const menopauseSymptomScore = ratedMenopauseSymptoms.reduce((total, rating) =>
    total + Math.max(0, menopauseReasonSeverityOptions.indexOf(rating)), 0);
  const historyDraft = consultationHistory(effectiveSurvey);
  const historyDirty = JSON.stringify(historyDraft) !== JSON.stringify(consultationHistory(effectiveConsultationSurvey(
    consultationSurvey, { answers: {} }, showPregnancyContext ? ['Pregnancy-related concern'] : [], savedHistory,
  )));
  const recordedObstetric = readObstetricExamination(examinationRecord(assessmentVisit?.examination).obstetric);
  const obstetricDraft = obstetricEdits?.key === consultationSurveyKey ? obstetricEdits.value : recordedObstetric;
  const obstetricDirty = obstetricEdits?.key === consultationSurveyKey &&
    JSON.stringify(relevantObstetricExamination(obstetricDraft)) !== JSON.stringify(relevantObstetricExamination(recordedObstetric));
  const hasObstetricRecord = Object.values(recordedObstetric).some((value) => value.trim());
  const recordedPostpartum = readPostpartumExamination(examinationRecord(assessmentVisit?.examination).postpartum);
  const postpartumDraft = postpartumEdits?.key === consultationSurveyKey ? postpartumEdits.value : recordedPostpartum;
  const postpartumDirty = postpartumEdits?.key === consultationSurveyKey &&
    JSON.stringify(relevantPostpartumExamination(postpartumDraft)) !== JSON.stringify(relevantPostpartumExamination(recordedPostpartum));
  const hasPostpartumRecord = Object.values(recordedPostpartum).some((value) => value.trim());
  const showObstetricPanel = showPregnancyContext && !isTerminationConsultation;
  const showPostpartumPanel = isPostpartumConsultation;
  const recordedPcos = readPcosExamination(examinationRecord(assessmentVisit?.examination).pcos);
  const pcosDraft = pcosEdits?.key === consultationSurveyKey ? pcosEdits.value : recordedPcos;
  const pcosDirty = pcosEdits?.key === consultationSurveyKey &&
    JSON.stringify(relevantPcosExamination(pcosDraft)) !== JSON.stringify(relevantPcosExamination(recordedPcos));
  const hasPcosRecord = Object.values(recordedPcos).some((value) => value.trim());
  const showPcosPanel = isPcosConsultation;
  const recordedPerimenopause = readPerimenopauseExamination(examinationRecord(assessmentVisit?.examination).perimenopause);
  const perimenopauseDraft = perimenopauseEdits?.key === consultationSurveyKey ? perimenopauseEdits.value : recordedPerimenopause;
  const perimenopauseDirty = perimenopauseEdits?.key === consultationSurveyKey &&
    JSON.stringify(relevantPerimenopauseExamination(perimenopauseDraft)) !== JSON.stringify(relevantPerimenopauseExamination(recordedPerimenopause));
  const hasPerimenopauseRecord = Object.values(recordedPerimenopause).some((value) => value.trim());
  const showPerimenopausePanel = isPerimenopauseConsultation;
  const recordedTermination = readTerminationExamination(examinationRecord(assessmentVisit?.examination).termination);
  const terminationDraft = terminationEdits?.key === consultationSurveyKey ? terminationEdits.value : recordedTermination;
  const terminationDirty = terminationEdits?.key === consultationSurveyKey &&
    JSON.stringify(relevantTerminationExamination(terminationDraft)) !== JSON.stringify(relevantTerminationExamination(recordedTermination));
  const hasTerminationRecord = Object.values(recordedTermination).some((value) => value.trim());
  const showTerminationPanel = isTerminationConsultation;
  const recordedDischarge = readDischargeExamination(examinationRecord(assessmentVisit?.examination).discharge);
  const dischargeDraft = dischargeEdits?.key === consultationSurveyKey ? dischargeEdits.value : recordedDischarge;
  const dischargeDirty = dischargeEdits?.key === consultationSurveyKey &&
    JSON.stringify(relevantDischargeExamination(dischargeDraft)) !== JSON.stringify(relevantDischargeExamination(recordedDischarge));
  const hasDischargeRecord = Object.values(recordedDischarge).some((value) => value.trim());
  const showDischargePanel = isDischargeConsultation;
  const recordedEndometriosis = readEndometriosisExamination(examinationRecord(assessmentVisit?.examination).endometriosis);
  const endometriosisDraft = endometriosisEdits?.key === consultationSurveyKey ? endometriosisEdits.value : recordedEndometriosis;
  const endometriosisDirty = endometriosisEdits?.key === consultationSurveyKey &&
    JSON.stringify(relevantEndometriosisExamination(endometriosisDraft)) !== JSON.stringify(relevantEndometriosisExamination(recordedEndometriosis));
  const hasEndometriosisRecord = Object.values(recordedEndometriosis).some((value) => value.trim());
  const showEndometriosisPanel = isEndometriosisConsultation;
  const savedObjectiveNotes = obstetricNotes(assessmentVisit?.examination, assessmentVisit?.objective);
  const soapObjectiveDraft = objectiveEdits?.key === consultationSurveyKey ? objectiveEdits.value : savedObjectiveNotes;
  const consultationObjective = showTerminationPanel
    ? terminationExaminationObjective(soapObjectiveDraft, terminationDraft)
    : showDischargePanel
    ? dischargeExaminationObjective(soapObjectiveDraft, dischargeDraft)
    : showEndometriosisPanel
    ? endometriosisExaminationObjective(soapObjectiveDraft, endometriosisDraft)
    : showPostpartumPanel
    ? postpartumExaminationObjective(soapObjectiveDraft, postpartumDraft)
    : showPcosPanel
      ? pcosExaminationObjective(soapObjectiveDraft, pcosDraft, pcosExaminationContext)
      : showPerimenopausePanel
        ? perimenopauseExaminationObjective(soapObjectiveDraft, perimenopauseDraft, perimenopauseExaminationContext)
      : obstetricObjective(soapObjectiveDraft, obstetricDraft);
  const setSoapObjectiveDraft = (update: React.SetStateAction<string>) => {
    setObjectiveEdits((current) => {
      const value = current?.key === consultationSurveyKey ? current.value : savedObjectiveNotes;
      return { key: consultationSurveyKey, value: typeof update === "function" ? update(value) : update };
    });
  };
  const orderedConsultationTests = consultationTests ?? visitTests(assessmentVisit);
  const consultationVisitMedicines = consultationMedicines ?? visitMedicines(assessmentVisit);
  const savedTestPriority = Array.isArray(assessmentVisit?.labsOrdered)
    ? assessmentVisit.labsOrdered.find((test: unknown) => test && typeof test === "object" &&
      ((test as { priority?: string }).priority === "Urgent" || (test as { priority?: string }).priority === "Routine"))?.priority
    : null;
  const activeTestPriority = consultationTestPriority || savedTestPriority || "Routine";
  const stoppedFolicAcidMedication = medicationsQuery.isSuccess
    ? pastMedicationRecords.find((medication: { name?: string; status?: string }) =>
      /folic acid|folate/i.test(medication.name || "") &&
      /stopped|discontinued|inactive/i.test(medication.status || ""))
    : undefined;
  const folicAcidIncludedInVisitPrescription = consultationVisitMedicines.some((medicine) => /folic acid|folate/i.test(medicine.name));
  const examinationCopilotPromptsForVisit = visitHistoryQuery.isSuccess && labResultsQuery.isSuccess
    ? examinationCopilotPrompts(flaggedCopilotLabs, obstetricDraft, {
      pregnancy: showPregnancyContext,
      weeks: pregnancyContext?.weeks,
      days: pregnancyContext?.days,
      bloodPressure: typeof patientVitals.bp === "string" ? patientVitals.bp : "",
      complaint: consultationReason,
    })
    : [];
  const isPregnancyPlan = careMode === "pregnancy";
  const planAvailableTestOptions = consultationPlanTestOptions(
    careMode, selectedPatient?.type || "", pregnancyContext?.weeks ?? null,
  ).tests.map((test) => test.name);
  const planCopilotSuggestionsForVisit = labResultsQuery.isSuccess
    ? planCopilotSuggestions(flaggedCopilotLabs, planAvailableTestOptions, orderedConsultationTests, soapPlanDraft)
    : [];
  const planTestSuggestions = planCopilotSuggestionsForVisit.filter((suggestion) => suggestion.kind === "test");
  const planFollowUpSuggestions = planCopilotSuggestionsForVisit.filter((suggestion) => suggestion.kind === "follow-up");
  const planAdviceItemCount = soapPlanDraft.split(/\r?\n/).filter((line) => line.trim()).length;
  const consultationPlanItemCount = orderedConsultationTests.length + consultationVisitMedicines.length + planAdviceItemCount;
  const selectedInvestigations = new Set(orderedConsultationTests);
  const assessmentDraft = readAssessment(assessmentVisit?.assessmentDetails, soapAssessmentDraft || assessmentVisit?.assessment || assessmentVisit?.diagnosis || "");
  const consultationAssessmentText = assessmentText(assessmentDraft);
  const conception = conceptionHistory(surveyPatient?.history, selectedPatient?.lmp, activeAppointment?.id || selectedPatient?.appointmentId);
  const evidenceFacts = [...(showPregnancyContext && conception.method ? [{
    id: 'conception', label: 'How conceived', value: [conception.method, conception.details].filter(Boolean).join(' · '),
    source: conception.source, date: null, relevant: true,
  }] : []), ...assembleEvidence({
    answers: guidedAnswers, fromPatient: effectiveSurvey.fromPatient, questions: surveyQuestions(selectedDirections),
    subjective: soapSubjectiveDraft || assessmentVisit?.subjective || "",
    objective: consultationObjective,
    appointmentDate: activeAppointment?.date || assessmentVisit?.date,
    lmp: selectedPatient?.lmp, fertility: selectedPaths.includes('Fertility evaluation'),
    visits: visitHistory.filter((visit: { id: number }) => visit.id !== assessmentVisit?.id),
    labs: labResults, documents: patientDocumentsQuery.data || [],
  })].map((fact) => {
    if (!fact.id.startsWith('document:')) return fact;
    const document = (patientDocumentsQuery.data || []).find((item: { id: number }) => `document:${item.id}` === fact.id);
    const link = document && reportFileLink(selectedPatient.id, document);
    return link ? { ...fact, href: link.url } : { ...fact, value: "Report record only; original file not available" };
  });
  const reviewedFlaggedResultCount = flaggedLabResults.filter((result: { id: number }) => {
    const fact = evidenceFacts.find((item) => item.id === `lab:${result.id}`);
    return fact && assessmentDraft.evidence.some((review) => review.reviewed && evidenceKey(review) === evidenceKey(fact));
  }).length;
  const copilotHasMedicationReview = Boolean(stoppedFolicAcidMedication && !folicAcidIncludedInVisitPrescription);
  const folicAcidFollowUpText = stoppedFolicAcidMedication
    ? `Review whether ${stoppedFolicAcidMedication.name} should be included in this visit's plan; confirm the previous discontinuation with the patient.`
    : "";
  const folicAcidFollowUpAdded = Boolean(folicAcidFollowUpText && soapPlanDraft.split(/\r?\n/).some((line) => line.trim() === folicAcidFollowUpText));
  const copilotSuggestionCount = consultationStep === "reason" || consultationStep === "explore"
    ? reasonCopilotSuggestionsForVisit.length
    : consultationStep === "examine"
      ? examinationCopilotPromptsForVisit.length
      : planCopilotSuggestionsForVisit.length + Number(copilotHasMedicationReview);
  useEffect(() => {
    setSavedConsultationSnapshot(null);
    setSoapSavedMsg(null);
    setConsultationTests(null);
    setConsultationTestPriority(null);
    setConsultationMedicines(null);
    setConsultationTestDialogOpen(false);
    setConsultationMedicineDialogOpen(false);
    setExaminationFocusRequest(null);
    setAcceptedExaminationPrompts(new Set());
    savedEncounterId.current = null;
    setShowAddMedRow(false);
    setEditingMedId(null);
    setEditMedData({});
    setCustomInvestigations([]);
    setNewInvestigationName('');
    setShowAddInvestigation(false);
    setNewMed({ name: '', dose: '', frequency: '', duration: '', instructions: '', route: '', startDate: '', status: 'Active', notes: '' });
  }, [consultationSurveyKey]);

  const invoicesQuery = useQuery({
    queryKey: ['/api/invoices'],
    queryFn: async () => {
      const results: any[] = [];
      for (const p of patients) {
        try {
          const res = await fetch(`/api/patients/${p.id}/invoices`);
          if (res.ok) {
            const data = await res.json();
            results.push(...data.map((inv: any) => ({ ...inv, patientName: p.name })));
          }
        } catch {}
      }
      return results;
    },
    enabled: patients.length > 0
  });
  const invoices = invoicesQuery.data || [];
  const inr = (n: number) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
  const billingStats = useMemo(() => {
    const isPaid = (inv: any) => inv.paymentStatus === 'paid';
    const sum = (list: any[]) => list.reduce((acc, inv) => acc + (Number(inv.total) || 0), 0);
    const months: { key: string; month: string; total: number }[] = [];
    const now = new Date();
    for (let k = 5; k >= 0; k--) {
      const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
      months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, month: d.toLocaleString('en-IN', { month: 'short' }), total: 0 });
    }
    invoices.forEach((inv: any) => {
      const m = months.find((x) => String(inv.date || '').startsWith(x.key));
      if (m) m.total += Number(inv.total) || 0;
    });
    return {
      total: sum(invoices),
      paid: sum(invoices.filter(isPaid)),
      paidCount: invoices.filter(isPaid).length,
      pending: sum(invoices.filter((i: any) => !isPaid(i))),
      pendingCount: invoices.filter((i: any) => !isPaid(i)).length,
      discount: invoices.reduce((acc: number, inv: any) => acc + (Number(inv.discountTotal) || 0), 0),
      monthly: months,
    };
  }, [invoices]);

  const riskAlerts = useMemo(() => {
    return patients
      .filter((p: any) => p.riskScore && (p.riskScore.level === 'High' || p.riskScore.level === 'Critical'))
      .sort((a: any, b: any) => (b.riskScore?.score || 0) - (a.riskScore?.score || 0))
      .slice(0, 8);
  }, [patients]);

  const queuePatients = useMemo(() => {
    const dateAppts = appointments.filter((a: any) =>
      a.date >= queueDateFrom && a.date <= queueDateTo &&
      a.status !== 'cancelled' && a.status !== 'Cancelled'
    );
    if (!queueTriageSort) {
      dateAppts.sort((a: any, b: any) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));
    }
    const mapped = dateAppts.map((apt: any) => {
      const patient = patients.find((p: any) => p.id === apt.patientId);
      if (!patient) return null;
      const riskScore = (patient as any).riskScore;
      const riskNum = riskScore?.score || 0;
      const riskLevel = riskScore?.level || 'Low';
      // Compute days since last visit for triage
      const lastVisit = patient.lastVisit;
      const daysSince = lastVisit ? Math.floor((Date.now() - new Date(lastVisit).getTime()) / (1000*60*60*24)) : 999;
      const lmpDate = patient.lmp ? new Date(patient.lmp) : null;
      const gestWeeks = lmpDate ? Math.floor((Date.now() - lmpDate.getTime()) / (1000*60*60*24*7)) : null;
      let triageScore = riskNum;
      if (daysSince > 30) triageScore += 20;
      if (daysSince > 60) triageScore += 10;
      if (gestWeeks !== null && (gestWeeks >= 36 || gestWeeks <= 10)) triageScore += 15;
      const triageReasons: string[] = [];
      if (riskLevel === 'Critical' || riskLevel === 'High') triageReasons.push(`${riskLevel} risk`);
      if (daysSince > 30 && daysSince < 999) triageReasons.push(`${daysSince}d no visit`);
      if (gestWeeks !== null) triageReasons.push(`${gestWeeks}w pregnant`);
      if (riskScore?.factors?.[0]?.factor) triageReasons.push(riskScore.factors[0].factor);
      return {
        ...patient,
        appointmentDate: apt.date,
        appointmentTime: apt.time,
        appointmentType: apt.type,
        appointmentId: apt.id,
        appointmentStatus: apt.status,
        appointmentVisitMode: apt.visitMode,
        appointmentTelemedicineLink: apt.telemedicineLink,
        appointmentCheckedInAt: apt.checkedInAt,
        appointmentSeenAt: apt.seenAt,
        appointmentCompletedAt: apt.completedAt,
        appointmentVitals: apt.vitals,
        appointmentChiefComplaint: apt.chiefComplaint || apt.reason,
        appointmentNotes: apt.notes,
        triageScore,
        triageReason: triageReasons.slice(0, 2).join(', ') || 'Routine visit',
      };
    }).filter(Boolean);
    if (queueTriageSort) {
      mapped.sort((a: any, b: any) => b.triageScore - a.triageScore);
    }
    return mapped;
  }, [appointments, patients, queueDateFrom, queueDateTo, queueTriageSort]);

  const waitingPatientsCount = useMemo(() => {
    return queuePatients.filter((p: any) => (p.appointmentStatus || '').toLowerCase() === 'checked-in').length;
  }, [queuePatients]);

  const inConsultPatientsCount = useMemo(() => {
    return queuePatients.filter((p: any) => {
      const s = (p.appointmentStatus || '').toLowerCase();
      return s === 'in-consultation' || s === 'with-doctor';
    }).length;
  }, [queuePatients]);

  const scheduledPatientsCount = useMemo(() => {
    return queuePatients.filter((p: any) => {
      const s = (p.appointmentStatus || '').toLowerCase();
      return !s || s === 'scheduled' || s === 'confirmed';
    }).length;
  }, [queuePatients]);

  const completedPatientsCount = useMemo(() => {
    return queuePatients.filter((p: any) => (p.appointmentStatus || '').toLowerCase() === 'completed').length;
  }, [queuePatients]);

  const filteredQueuePatients = useMemo(() => {
    if (queueStatusFilter === 'waiting') {
      return queuePatients.filter((p: any) => (p.appointmentStatus || '').toLowerCase() === 'checked-in');
    }
    if (queueStatusFilter === 'in-consultation') {
      return queuePatients.filter((p: any) => {
        const s = (p.appointmentStatus || '').toLowerCase();
        return s === 'in-consultation' || s === 'with-doctor';
      });
    }
    if (queueStatusFilter === 'scheduled') {
      return queuePatients.filter((p: any) => {
        const s = (p.appointmentStatus || '').toLowerCase();
        return !s || s === 'scheduled' || s === 'confirmed';
      });
    }
    if (queueStatusFilter === 'completed') {
      return queuePatients.filter((p: any) => (p.appointmentStatus || '').toLowerCase() === 'completed');
    }
    return queuePatients;
  }, [queuePatients, queueStatusFilter]);

  const searchResults = useMemo(() => {
    if (!patientSearch.trim()) return [];
    const q = patientSearch.toLowerCase().trim();
    const dateFilteredPatients = queueDateFrom && queueDateTo ? queuePatients : patients;
    return dateFilteredPatients
      .filter((p: any) =>
        p.name?.toLowerCase().includes(q) ||
        p.phone?.includes(q) ||
        p.email?.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [patients, patientSearch, queueDateFrom, queueDateTo, queuePatients]);

  const filteredDirectoryPatients = useMemo(() => {
    const query = patientDirectorySearch.trim().toLowerCase();
    const matchingIds = directoryPatientIds(directoryAppointmentsQuery.data || [], patientDirectoryDateFrom, patientDirectoryDateTo);
    return [...patients]
      .filter((patient: any) => {
        const matchesSearch = !query || [patient.name, patient.phone, patient.email, patient.type, patient.condition]
          .some((value) => String(value || '').toLowerCase().includes(query));
        const hasDateFilter = Boolean(patientDirectoryDateFrom || patientDirectoryDateTo);
        const matchesAppointmentDate = !hasDateFilter || matchingIds.has(String(patient.id));
        return matchesSearch && matchesAppointmentDate;
      })
      .sort((a: any, b: any) => (a.name || '').localeCompare(b.name || ''));
  }, [patients, directoryAppointmentsQuery.data, patientDirectorySearch, patientDirectoryDateFrom, patientDirectoryDateTo]);

  const getInitials = (name?: string) => {
    if (!name) return '??';
    return name.split(' ').map((n: string) => n[0]).join('');
  };

  useEffect(() => {
    if (patients.length > 0 && !selectedPatient && !new URLSearchParams(patientSearchParams).get("patientId")) {
      setSelectedPatient(patients[0]);
    }
  }, [patients, selectedPatient, patientSearchParams]);

  // Set the theme attribute on mount
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'clinician');
    return () => {
      document.documentElement.removeAttribute('data-theme');
    };
  }, []);

  const navigateToPatient = (patient: typeof patients[0]) => {
    queryClient.invalidateQueries({ queryKey: ['/api/patients'] });
    setSelectedPatient(patient);
    setPregnancyProfileOpen(false);
    setConsultationHistoryOpen(false);
    setPregnancyVitalsOpen(false);
    setCareModeOverride(null);
    setMedicineFilter("active");
    setShowAddMedRow(false);
    setConfirmNoMedicines(false);
    setPrescriptionEntryOpen(false);
    setSelectedTrailVisitId(null);
    setActiveView("patient_detail");
    setPatientDetailTab('summary');
    setConsultationStep('reason');
    setSavedConsultationSnapshot(null);
    setSoapSavedMsg(null);
    setNotePreviewOpen(false);
    // Reset voice SOAP drafts when switching patients
    setSoapTranscript(null);
    setSoapSubjectiveDraft("");
    setPregnancySymptomSelections([]);
    setPregnancySymptomDetails("");
    setReasonDuration("");
    setPcosPregnancyPlan("");
    setMenopauseSymptomRatings({});
    setMenopausePeriodPatterns([]);
    setSelectedReasonRedFlags([]);
    setNoReasonRedFlags(false);
    setDischargeAttributes({});
    setDischargeRisks([]);
    setTerminationWish("");
    setTerminationCounselling([]);
    setTerminationPrivacy([]);
    setReasonConfirmed(false);
    setHistoryConfirmed(false);
    setTreatmentResponseDraft('');
    setObjectiveEdits(null);
    setObstetricEdits(null);
    setPostpartumEdits(null);
    setPcosEdits(null);
    setPerimenopauseEdits(null);
    setTerminationEdits(null);
    setDischargeEdits(null);
    setPregnancyPlanChoice(null);
    setTerminationConsent('');
    setTerminationPlan(emptyTerminationPlan);
    setEndoAttributes({});
    setEndoHistory([]);
    setEndometriosisEdits(null);
    setSoapAssessmentDraft("");
    setSoapPlanDraft("");
    setPostVisitSummaryResult(null);
  };

  useEffect(() => {
    const params = new URLSearchParams(patientSearchParams);
    const patientId = params.get('patientId');
    const appointmentId = params.get('appointmentId');
    if (openedPatientLink.current !== null && openedPatientLink.current !== patientSearchParams) {
      const location = readClinicianNavigation(patientSearchParams);
      if (!patientId) {
        openedPatientLink.current = patientSearchParams;
        setActiveView(location.view);
        return;
      }
      if (activeView === 'patient_detail' && String(selectedPatient?.id) === patientId) {
        openedPatientLink.current = patientSearchParams;
        setPatientDetailTab(location.tab);
        setConsultationStep(location.step);
        return;
      }
    }
    if (!patientId || openedPatientLink.current === patientSearchParams || !patientsQuery.isSuccess) return;
    if (appointmentId && !appointmentsQuery.isSuccess) return;
    openedPatientLink.current = patientSearchParams;
    const patient = patients.find((item: { id: number }) => String(item.id) === patientId);
    const appointment = appointmentId ? appointments.find((item: { id: number; patientId: number }) =>
      String(item.id) === appointmentId && String(item.patientId) === patientId,
    ) : null;
    if (!patient || (appointmentId && !appointment)) {
      restoringPatientLocation.current = null;
      setActiveView("patient_list");
      toast({ title: 'Unable to open details', description: !patient ? 'Patient not found in your directory.' : 'Appointment not found in the loaded schedule.', variant: 'destructive' });
      return;
    }
    const location = readClinicianNavigation(patientSearchParams);
    restoringPatientLocation.current = { patientId, tab: location.tab, step: location.step };
    navigateToPatient(appointment ? {
      ...patient,
      appointmentId: appointment.id,
      appointmentDate: appointment.date,
      appointmentTime: appointment.time,
      appointmentStatus: appointment.status,
      appointmentVitals: appointment.vitals,
      appointmentChiefComplaint: appointment.chiefComplaint,
    } : patient);
    setPatientDetailTab(location.tab);
    setConsultationStep(location.step);
  }, [patientSearchParams, patientsQuery.isSuccess, appointmentsQuery.isSuccess, patients, appointments]);

  useEffect(() => {
    const restoring = restoringPatientLocation.current;
    if (restoring) {
      if (openedPatientLink.current !== patientSearchParams ||
        String(selectedPatient?.id) !== restoring.patientId || activeView !== "patient_detail" ||
        patientDetailTab !== restoring.tab || consultationStep !== restoring.step) return;
      restoringPatientLocation.current = null;
    }
    if (activeView === "patient_detail" && !selectedPatient) return;
    const search = clinicianNavigationSearch(patientSearchParams, {
      view: activeView, patientId: selectedPatient?.id, appointmentId: selectedPatient?.appointmentId,
      tab: patientDetailTab, step: consultationStep,
    });
    if (search === new URLSearchParams(patientSearchParams).toString()) return;
    const firstSync = openedPatientLink.current === null;
    openedPatientLink.current = search;
    navigate(`${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`, firstSync ? { replace: true } : undefined);
  }, [activeView, selectedPatient?.id, selectedPatient?.appointmentId, patientDetailTab, consultationStep, patientSearchParams, navigate]);

  const toggleVoiceCapture = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const reader = new FileReader();
        reader.onloadend = async () => {
          const audioData = (reader.result as string).split(',')[1];
          setIsTranscribing(true);
          try {
            const response = await fetch('/api/voice/soap-transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioData,
                mimeType: 'audio/webm',
                patientContext: `${selectedPatient?.name}, ${selectedPatient?.age}y, ${selectedPatient?.type || ''}`,
                priorVisitContext,
              }),
            });
            const data = await response.json();
            if (data.soap) {
              setSoapTranscript(data.soap);
              setSoapSubjectiveDraft(data.soap.subjective || '');
              setSoapObjectiveDraft(data.soap.objective || '');
              setSoapAssessmentDraft(data.soap.assessment || '');
              setSoapPlanDraft(data.soap.plan || '');
            }
          } finally {
            setIsTranscribing(false);
          }
        };
        reader.readAsDataURL(new Blob(audioChunksRef.current, { type: 'audio/webm' }));
      };
      recorder.start();
      setIsRecording(true);
    } catch {
      alert('Microphone access denied');
    }
  };

  const addFollowUpResponseToNote = () => {
    if (!treatmentResponseDraft.trim()) return;
    const responseSection = `Follow-up treatment response:\n${treatmentResponseDraft.trim()}`;
    setSoapSubjectiveDraft((current) => [current.trim(), responseSection].filter(Boolean).join('\n\n'));
    setTreatmentResponseDraft('');
  };

  const updateReasonNoteSection = (section: string, value: string) => {
    const marker = `${section}:`;
    setSoapSubjectiveDraft((current) => {
      const existing = current.split('\n').filter((line) => !line.startsWith(marker)).join('\n').trim();
      return [existing, value.trim() ? `${marker} ${value.trim()}` : ''].filter(Boolean).join('\n');
    });
  };

  const toggleCopilotQuestion = (question: string) => {
    setSoapSubjectiveDraft((current) => toggleReasonCopilotQuestion(current, question));
  };
  const toggleCopilotFollowUp = (text: string) => {
    setSoapPlanDraft((current) => {
      const lines = current.split(/\r?\n/);
      return lines.some((line) => line.trim() === text)
        ? lines.filter((line) => line.trim() !== text).join("\n").trim()
        : [current.trim(), text].filter(Boolean).join("\n");
    });
  };
  const focusExaminationCopilotArea = (area: AreaId | "vitals") => {
    setConsultationStep("examine");
    if (area !== "vitals") setExaminationFocusRequest((current) => ({ area, requestId: (current?.requestId ?? 0) + 1 }));
    requestAnimationFrame(() => {
      const selector = area === "vitals" ? '[data-testid="consultation-patient-rail-vitals"]' : '[data-testid="obstetric-examination"]';
      document.querySelector(selector)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };
  const toggleExaminationCopilotPrompt = (prompt: (typeof examinationCopilotPromptsForVisit)[number]) => {
    const alreadyAccepted = acceptedExaminationPrompts.has(prompt.id);
    setAcceptedExaminationPrompts((current) => {
      const next = new Set(current);
      if (next.has(prompt.id)) next.delete(prompt.id);
      else next.add(prompt.id);
      return next;
    });
    if (!alreadyAccepted) focusExaminationCopilotArea(prompt.area);
  };

  const focusConsultationDiagnosis = () => {
    setConsultationStep('plan');
    requestAnimationFrame(() => {
      const diagnosisInput = document.querySelector<HTMLInputElement>('[aria-label="Search ICD-10 code or diagnosis"]');
      diagnosisInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      diagnosisInput?.focus();
    });
  };

  const toggleReasonFlag = (flag: string) => {
    const next = selectedReasonRedFlags.includes(flag)
      ? selectedReasonRedFlags.filter((item) => item !== flag)
      : [...selectedReasonRedFlags, flag];
    setSelectedReasonRedFlags(next);
    setNoReasonRedFlags(false);
    updateReasonNoteSection('Red flags selected', next.join(', '));
  };

  const chooseNoReasonFlags = () => {
    const next = !noReasonRedFlags;
    setNoReasonRedFlags(next);
    setSelectedReasonRedFlags([]);
    updateReasonNoteSection('Red flags selected', next ? isPcosConsultation || isPerimenopauseConsultation ? 'None reported' : 'None of these' : '');
  };

  const chooseEndoAttribute = (group: string, option: string) => {
    const next = { ...endoAttributes, [group]: endoAttributes[group] === option ? '' : option };
    setEndoAttributes(next);
    updateReasonNoteSection(group, next[group]);
  };

  const chooseDischargeAttribute = (group: string, option: string) => {
    const next = { ...dischargeAttributes, [group]: dischargeAttributes[group] === option ? '' : option };
    setDischargeAttributes(next);
    updateReasonNoteSection('Discharge', dischargeAttributeGroups.flatMap(({ key }) => next[key] ? [`${key.toLowerCase()}: ${next[key]}`] : []).join(', '));
  };

  const chooseTerminationWish = (wish: string) => {
    const next = terminationWish === wish ? '' : wish;
    setTerminationWish(next);
    updateReasonNoteSection('Her wish', next);
    if (next === 'Wants to end the pregnancy' && !terminationConsent.trim()) {
      const note = readTerminationSop().consentNote;
      if (note) { setTerminationConsent(note); updateReasonNoteSection('Consent', note); }
    }
  };

  const applyTerminationPlan = (next: TerminationPlanState, consentText = terminationConsent) => {
    const sop = readTerminationSop();
    const tapsChanged = next.reasons !== terminationPlan.reasons || next.explained !== terminationPlan.explained || next.method !== terminationPlan.method;
    let consent = consentText;
    if (tapsChanged) {
      consent = terminationConsentFromTaps(next);
      setTerminationConsent(consent);
      updateReasonNoteSection('Consent', consent);
    }
    const selected = new Set([...(next.method === 'Medical' ? next.kit : []), ...next.supportive]);
    const sopNames = new Set(sop.medicines.map((item) => item.name));
    const kept = consultationVisitMedicines.filter((medicine) => !sopNames.has(medicine.name));
    const added = sop.medicines.filter((item) => selected.has(item.key)).map((item) => terminationSopMedicine(withTerminationEdits(item, next)));
    if (next.edits !== terminationPlan.edits || next.kit !== terminationPlan.kit || next.supportive !== terminationPlan.supportive || next.method !== terminationPlan.method) {
      setConsultationMedicines([...kept, ...added]);
    }
    const note = terminationPlanNote(next, consent);
    setSoapPlanDraft((current) => {
      const at = current.indexOf('Termination plan:');
      const base = (at >= 0 ? current.slice(0, at) : current).trimEnd();
      return [base, note ? `Termination plan:\n${note}` : ''].filter(Boolean).join('\n\n');
    });
    setTerminationPlan(next);
  };

  const toggleTerminationItem = (
    item: string, selections: string[], setSelections: (next: string[]) => void, section: string,
  ) => {
    const next = selections.includes(item) ? selections.filter((value) => value !== item) : [...selections, item];
    setSelections(next);
    updateReasonNoteSection(section, next.join(', '));
  };

  const toggleReasonSymptom = (symptom: string) => {
    const next = pregnancySymptomSelections.includes(symptom)
      ? pregnancySymptomSelections.filter((item) => item !== symptom)
      : [...pregnancySymptomSelections, symptom];
    setPregnancySymptomSelections(next);
    updateReasonNoteSection(
      'Symptoms selected',
      [next.join(', '), pregnancySymptomDetails.trim() ? `Details: ${pregnancySymptomDetails.trim()}` : ''].filter(Boolean).join(' · '),
    );
  };

  const setMenopauseSymptomRating = (key: string, rating: string) => {
    const nextRating = menopauseSymptomRatings[key] === rating ? '' : rating;
    const next = { ...menopauseSymptomRatings, [key]: nextRating };
    if (!nextRating) delete next[key];
    setMenopauseSymptomRatings(next);
    updateReasonNoteSection('Menopause symptoms', menopauseReasonSymptoms
      .flatMap((symptom) => next[symptom.key] ? [`${symptom.label}: ${next[symptom.key]}`] : [])
      .join(', '));
  };

  const toggleMenopausePeriodPattern = (pattern: string) => {
    const next = pattern === 'Regular'
      ? menopausePeriodPatterns.includes(pattern) ? [] : ['Regular']
      : menopausePeriodPatterns.includes(pattern)
        ? menopausePeriodPatterns.filter((item) => item !== pattern)
        : [...menopausePeriodPatterns.filter((item) => item !== 'Regular'), pattern];
    setMenopausePeriodPatterns(next);
    updateReasonNoteSection('Periods lately', next.join(', '));
  };

  const diagnosisHistoryQuery = usePatientDiagnoses(selectedPatient?.id ?? null);
  const [icdEdits, setIcdEdits] = useState<{ key: string; items: IcdDiagnosis[] } | null>(null);
  const diagnosisAppointmentId = activeAppointment?.id || selectedPatient?.appointmentId;
  const diagnosisVisitId = currentEncounterVisit?.id || savedEncounterId.current;
  const diagnosisKey = `${selectedPatient?.id}:${diagnosisAppointmentId ? `a${diagnosisAppointmentId}` : diagnosisVisitId ? `v${diagnosisVisitId}` : "new"}`;
  const savedDiagnoses = diagnosisHistoryQuery.data?.find((encounter) => diagnosisAppointmentId
    ? encounter.appointmentId === diagnosisAppointmentId : encounter.visitId === diagnosisVisitId)?.diagnoses || [];
  const selectedDiagnoses = icdEdits?.key === diagnosisKey ? icdEdits.items : savedDiagnoses;
  const diagnosesDirty = JSON.stringify(selectedDiagnoses) !== JSON.stringify(savedDiagnoses);
  const diagnosisSuggestions = suggestDiagnoses({
    mode: isTerminationConsultation ? 'termination' : showPregnancyContext ? 'pregnancy' : isPostpartumConsultation ? 'postpartum' : isPcosConsultation ? 'pcos' : isPerimenopauseConsultation ? 'perimenopause'
      : isDischargeConsultation ? 'discharge' : isEndometriosisConsultation ? 'endometriosis' : 'general',
    text: [soapSubjectiveDraft, consultationObjective].join('\n'),
    discharge: showDischargePanel ? dischargeDraft : null,
    endometriosis: showEndometriosisPanel ? endometriosisDraft : null,
    endometriosisHistory: endoAttributes,
    reasonText: soapSubjectiveDraft,
  });

  const saveConsultationNote = async () => {
    if (!visitHistoryQuery.isSuccess) {
      setSoapSavedMsg("Cannot save examination until this patient's visit history is loaded. Retry visit history.");
      return false;
    }
    const obstetricError = showObstetricPanel ? obstetricExaminationError(relevantObstetricExamination(obstetricDraft)) : null;
    if (obstetricError) {
      setSoapSavedMsg(obstetricError);
      setConsultationStep('examine');
      return false;
    }
    const postpartumError = showPostpartumPanel ? postpartumExaminationError(relevantPostpartumExamination(postpartumDraft)) : null;
    if (postpartumError) {
      setSoapSavedMsg(postpartumError);
      setConsultationStep('examine');
      return false;
    }
    const pcosError = showPcosPanel ? pcosExaminationError(relevantPcosExamination(pcosDraft)) : null;
    if (pcosError) {
      setSoapSavedMsg(pcosError);
      setConsultationStep('examine');
      return false;
    }
    if (diagnosesDirty && (diagnosisHistoryQuery.isLoading || diagnosisHistoryQuery.isError)) {
      setSoapSavedMsg("Cannot confirm consultation until saved diagnoses are loaded. Retry diagnosis history.");
      return false;
    }
    const snapshot = [soapSubjectiveDraft, consultationObjective, consultationAssessmentText, soapPlanDraft, JSON.stringify(orderedConsultationTests), activeTestPriority, JSON.stringify(consultationVisitMedicines), JSON.stringify(assessmentDraft), JSON.stringify(historyDraft)];
    const examination = {
      ...(showTerminationPanel && (terminationEdits?.key === consultationSurveyKey || hasTerminationRecord)
        ? terminationVisitExamination(assessmentVisit?.examination, soapObjectiveDraft, terminationDraft)
        : showDischargePanel && (dischargeEdits?.key === consultationSurveyKey || hasDischargeRecord)
        ? dischargeVisitExamination(assessmentVisit?.examination, soapObjectiveDraft, dischargeDraft)
        : showEndometriosisPanel && (endometriosisEdits?.key === consultationSurveyKey || hasEndometriosisRecord)
        ? endometriosisVisitExamination(assessmentVisit?.examination, soapObjectiveDraft, endometriosisDraft)
        : showPostpartumPanel && (postpartumEdits?.key === consultationSurveyKey || hasPostpartumRecord)
        ? postpartumVisitExamination(assessmentVisit?.examination, soapObjectiveDraft, postpartumDraft)
        : showPcosPanel && (pcosEdits?.key === consultationSurveyKey || hasPcosRecord)
        ? pcosVisitExamination(assessmentVisit?.examination, soapObjectiveDraft, pcosDraft, pcosExaminationContext)
        : showPerimenopausePanel && (perimenopauseEdits?.key === consultationSurveyKey || hasPerimenopauseRecord)
        ? perimenopauseVisitExamination(assessmentVisit?.examination, soapObjectiveDraft, perimenopauseDraft, perimenopauseExaminationContext)
        : obstetricEdits?.key === consultationSurveyKey || hasObstetricRecord
        ? obstetricVisitExamination(assessmentVisit?.examination, soapObjectiveDraft, obstetricDraft)
        : { ...examinationRecord(assessmentVisit?.examination), findings: consultationObjective }),
      consultationHistory: historyDraft,
    };
    setSoapSaving(true);
    setSoapSavedMsg(null);
    try {
      let response: Response;
      const encounterId = assessmentVisit?.id;
      if (encounterId) {
        response = await fetch(`/api/visit-history/${encounterId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(soapSubjectiveDraft || savedConsultationSnapshot?.[0] ? { subjective: soapSubjectiveDraft } : {}),
            ...(objectiveEdits?.key === consultationSurveyKey || obstetricEdits?.key === consultationSurveyKey || postpartumEdits?.key === consultationSurveyKey || pcosEdits?.key === consultationSurveyKey || perimenopauseEdits?.key === consultationSurveyKey ? { objective: consultationObjective } : {}),
            examination,
            ...(!assessmentVisit?.providerId ? { providerId: activeAppointment?.providerId || clinicianProvider?.id || null } : {}),
            ...(consultationAssessmentText || savedConsultationSnapshot?.[2] ? {
              assessment: consultationAssessmentText, assessmentDetails: assessmentDraft,
            } : {}),
            ...(soapPlanDraft || savedConsultationSnapshot?.[3] ? { planNotes: soapPlanDraft } : {}),
            ...(consultationTests !== null ? { labsOrdered: orderedConsultationTests.map((name) => ({ name, priority: activeTestPriority })) } : {}),
            ...(consultationMedicines !== null ? {
              prescriptions: {
                ...(assessmentVisit?.prescriptions && typeof assessmentVisit.prescriptions === "object" && !Array.isArray(assessmentVisit.prescriptions)
                  ? assessmentVisit.prescriptions : {}),
                medicines: consultationVisitMedicines,
              },
            } : {}),
          }),
        });
      } else {
        response = await fetch(`/api/patients/${selectedPatient.id}/visit-history`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: new Date().toISOString().split('T')[0],
            visitType: 'consultation',
            providerId: activeAppointment?.providerId || clinicianProvider?.id || null,
            ...((activeAppointment?.id || selectedPatient.appointmentId) ? { appointmentId: activeAppointment?.id || selectedPatient.appointmentId } : {}),
            subjective: soapSubjectiveDraft,
            objective: consultationObjective,
            examination,
            assessment: consultationAssessmentText,
            assessmentDetails: assessmentDraft,
            planNotes: soapPlanDraft,
            labsOrdered: orderedConsultationTests.map((name) => ({ name, priority: activeTestPriority })),
            ...(consultationMedicines !== null ? { prescriptions: { medicines: consultationVisitMedicines } } : {}),
          }),
        });
      }
      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error || `Server error ${response.status}`);
      }
      const savedVisit = await response.json();
      savedEncounterId.current = savedVisit.id;
      queryClient.setQueryData([`/api/patients/${selectedPatient.id}/visit-history`], (current: Record<string, unknown>[] | undefined) =>
        [...(current || []).filter((visit) => visit.id !== savedVisit.id), savedVisit]);
      if (diagnosesDirty) {
        await clinicalRequest(`/api/patients/${selectedPatient.id}/diagnoses`, {
          method: "PUT",
          body: JSON.stringify({
            ...(diagnosisAppointmentId ? { appointmentId: diagnosisAppointmentId } : { visitId: savedVisit.id }),
            diagnoses: selectedDiagnoses.map(({ code, primary, certainty }) => ({ code, primary, ...(certainty ? { certainty } : {}) })),
          }),
        });
        await queryClient.invalidateQueries({ queryKey: ["confirmed-diagnoses", selectedPatient.id] });
        setIcdEdits(null);
      }
      setSoapSavedMsg('Clinician-reviewed note saved to visit record.');
      setSavedConsultationSnapshot(snapshot);
      await queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient.id}/visit-history`] });
      return true;
    } catch (error: any) {
      setSoapSavedMsg(`Failed to save: ${error.message || 'Please try again.'}`);
      return false;
    } finally {
      setSoapSaving(false);
    }
  };

  const consultationHasContent = historyDirty || selectedDirections.length > 0 || diagnosesDirty || obstetricDirty || postpartumDirty || pcosDirty || perimenopauseDirty || terminationDirty || dischargeDirty || endometriosisDirty || objectiveEdits?.key === consultationSurveyKey || consultationTests !== null || consultationMedicines !== null || [soapSubjectiveDraft, consultationObjective, consultationAssessmentText, soapPlanDraft].some((value) => value.trim());
  const consultationCanSave = consultationHasContent || Boolean(savedConsultationSnapshot?.some((value) => value.trim()));
  const consultationNoteSaved = !historyDirty && !diagnosesDirty && !obstetricDirty && !postpartumDirty && !pcosDirty && !perimenopauseDirty && !terminationDirty && !dischargeDirty && !endometriosisDirty && (JSON.stringify(savedConsultationSnapshot) === JSON.stringify([soapSubjectiveDraft, consultationObjective, consultationAssessmentText, soapPlanDraft, JSON.stringify(orderedConsultationTests), activeTestPriority, JSON.stringify(consultationVisitMedicines), JSON.stringify(assessmentDraft), JSON.stringify(historyDraft)]) ||
    (!savedConsultationSnapshot && Boolean(assessmentVisit) &&
      objectiveEdits?.key !== consultationSurveyKey && pcosEdits?.key !== consultationSurveyKey && perimenopauseEdits?.key !== consultationSurveyKey && consultationTests === null && consultationMedicines === null && ![soapSubjectiveDraft, soapAssessmentDraft, soapPlanDraft].some((value) => value.trim())));
  const saveAndContinueConsultation = async () => {
    if (await saveConsultationNote()) {
      if (activeConsultationScreenIndex < consultationScreens.length - 1) setConsultationStep(consultationScreens[activeConsultationScreenIndex + 1].id);
      else setNotePreviewOpen(true);
    }
  };
  const addFolicAcidReviewToPlan = () => {
    if (!folicAcidFollowUpText) return;
    setSoapPlanDraft((current) => current.split(/\r?\n/).some((line) => line.trim() === folicAcidFollowUpText)
      ? current
      : [current.trim(), folicAcidFollowUpText].filter(Boolean).join("\n"));
  };
  const signAndFinishConsultation = async () => {
    if (soapSaving || updateAppointmentMutation.isPending) return;
    if (consultationCanSave && !consultationNoteSaved && !(await saveConsultationNote())) return;
    await handleCompleteConsultation(selectedPatient);
  };
  const openPlanTests = () => setConsultationTestDialogOpen(true);
  const openPlanMedicine = () => setConsultationMedicineDialogOpen(true);
  const displayedMedications = showPregnancyContext
    ? medicineFilter === "active" ? activeMedicationRecords : pastMedicationRecords
    : medications;
  const medicineListTitle = !showPregnancyContext ? "Medications"
    : medicineFilter === "active" ? "Active medications" : "Past medications";
  const medicineListCount = !showPregnancyContext ? activeMedicationRecords.length : displayedMedications.length;
  const medicineListCountLabel = showPregnancyContext && medicineFilter === "past" ? "past" : "active";
  const pregnancyMedicineRecordsReady = medicationsQuery.isSuccess && (!showPregnancyContext || visitHistoryQuery.isSuccess);
  const hasReportedMedicationHistory = reportedMedicationHistory(selectedPatient?.history).length > 0;
  const medicationAllergiesKnown = Array.isArray(selectedPatient?.history?.allergies) && selectedPatient.history.allergies.length > 0;
  const medicationBloodGroup = selectedPatient?.bloodGroup || selectedPatient?.history?.obstetric?.bloodGroup || selectedPatient?.history?.bloodGroup;
  const missingMedicationSafetyDetails = !medicationAllergiesKnown || !medicationBloodGroup;
  const pregnancyNoMedicinesAction = (
    <>
      {!pregnancyMedicationReconciliation ? (
        <Button type="button" size="sm" variant="outline" disabled={!currentPregnancyEpisode || recordNoMedicinesMutation.isPending}
          onClick={() => setConfirmNoMedicines(true)}>
          Mark “takes no medicines”
        </Button>
      ) : (
        <p className="rounded-full border border-saivie-border px-3 py-2 text-xs text-saivie-plum" role="status">
          No medicines reported for Pregnancy {currentPregnancyEpisode?.details.number} · {new Date(pregnancyMedicationReconciliation.recordedAt).toLocaleDateString("en-IN")}
        </p>
      )}
      {!currentPregnancyEpisode && !pregnancyEpisodesQuery.isLoading && <p className="text-xs text-saivie-plum">Confirm a saved current pregnancy episode before recording “takes no medicines.”</p>}
      {confirmNoMedicines && <div className="w-full rounded-xl border border-saivie-border bg-saivie-surface-muted p-3 text-left" role="alert">
        <p className="text-xs text-saivie-plum">Confirm that the patient reports taking no medicines during this saved pregnancy. This will be recorded with the clinician and date; it does not prescribe or discontinue anything.</p>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setConfirmNoMedicines(false)}>Cancel</Button>
          <Button type="button" size="sm" disabled={recordNoMedicinesMutation.isPending}
            onClick={() => recordNoMedicinesMutation.mutate()}>
            {recordNoMedicinesMutation.isPending ? "Saving…" : "Confirm for this pregnancy"}
          </Button>
        </div>
      </div>}
    </>
  );
  const addCustomInvestigation = () => {
    const name = newInvestigationName.trim();
    if (!name) return;
    setCustomInvestigations((current) => current.some((test) => test.name.toLowerCase() === name.toLowerCase())
      ? current : [...current, { name, description: 'Custom investigation' }]);
    setConsultationTests((current) => {
      const selected = current ?? visitTests(assessmentVisit);
      return selected.some((test) => test.toLowerCase() === name.toLowerCase()) ? selected : [...selected, name];
    });
    setNewInvestigationName('');
  };

  const renderMedicineTab = () => (
    <div id="patient-medications" className="scroll-mt-3 rounded-xl border bg-card p-3">
    {/* Dynamic medications table */}
    {(displayedMedications.length > 0 || showAddMedRow) && medicineFilter !== "prescriptions" && (
      <div className="mb-3">
         <div className="flex items-center justify-between mb-2">
           <span className="text-[10px] text-saivie-plum uppercase font-bold">{medicineListTitle}</span>
           <Badge className="text-[9px] bg-saivie-sage text-saivie-teal border-saivie-border">{medicineListCount} {medicineListCountLabel}</Badge>
         </div>
         <div className={`border border-saivie-border rounded-md overflow-x-auto ${showAddMedRow || editingMedId !== null ? 'min-h-[420px]' : ''}`}>
            <table className="w-full min-w-[900px] text-xs text-left">
               <thead className="bg-saivie-surface-muted text-saivie-plum border-b border-saivie-border">
                  <tr>
                     <th className="px-3 py-1.5 font-medium">Drug</th>
                     <th className="px-3 py-1.5 font-medium">Dose</th>
                     <th className="px-3 py-1.5 font-medium">Frequency</th>
                     <th className="px-3 py-1.5 font-medium">Date</th>
                     <th className="px-3 py-1.5 font-medium">Status</th>
                     <th className="px-3 py-1.5 font-medium">Notes</th>
                     <th className="px-2 py-1.5 font-medium w-16"></th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                  {displayedMedications.map((med: any) => (
                    <tr key={med.id}>
                      {editingMedId === med.id ? (
                        <>
                          <td className="px-1 py-1 relative">
                            <MedicineAutocomplete value={editMedData.name || ''} onChange={(name) => setEditMedData({...editMedData, name})}
                              onSelect={(medicine) => setEditMedData({...editMedData, name: medicine.name, dose: medicine.dose, frequency: medicine.frequency, duration: medicine.duration, instructions: medicine.instructions, route: medicine.route})}
                              className="h-7 text-xs" />
                          </td>
                          <td className="px-1 py-1"><MedicineDoseInput value={editMedData.dose || ''} onChange={dose => setEditMedData({...editMedData, dose})} /></td>
                          <td className="px-1 py-1"><MedicineFrequencyInput value={editMedData.frequency || ''} onChange={frequency => setEditMedData({...editMedData, frequency})} label="Edit medicine frequency" /></td>
                          <td className="px-1 py-1"><DateInput value={editMedData.startDate || ''} onValueChange={(value) => setEditMedData({...editMedData, startDate: value})} className="h-7 text-xs" /></td>
                          <td className="px-1 py-1">
                            <Select value={editMedData.status || 'Active'} onValueChange={v => setEditMedData({...editMedData, status: v})}>
                              <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Active">Active</SelectItem>
                                <SelectItem value="Completed">Completed</SelectItem>
                                <SelectItem value="Discontinued">Discontinued</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-1 py-1 space-y-1">
                            <Input aria-label="Duration" placeholder="Duration" value={editMedData.duration || ''} onChange={e => setEditMedData({...editMedData, duration: e.target.value})} className="h-7 text-xs" />
                            <Input aria-label="Medicine instructions" placeholder="Instructions (shared for reuse)" value={editMedData.instructions || ''} onChange={e => setEditMedData({...editMedData, instructions: e.target.value})} className="h-7 text-xs" />
                            <Input aria-label="Route" placeholder="Route" value={editMedData.route || ''} onChange={e => setEditMedData({...editMedData, route: e.target.value})} className="h-7 text-xs" />
                            <Input aria-label="Patient-specific notes" placeholder="Patient-specific notes (not shared)" value={editMedData.notes || ''} onChange={e => setEditMedData({...editMedData, notes: e.target.value})} className="h-7 text-xs" />
                          </td>
                          <td className="px-1 py-1">
                            <div className="flex gap-1">
                              <Button aria-label={`Save ${med.name}`} variant="ghost" size="sm" className="h-6 w-6 p-0 text-emerald-600 hover:text-emerald-700" disabled={!editMedData.name?.trim() || updateMedMutation.isPending} onClick={() => updateMedMutation.mutate({ id: med.id, data: editMedData })}>
                                <Check className="w-3 h-3" />
                              </Button>
                              <Button aria-label="Cancel medicine edit" variant="ghost" size="sm" className="h-6 w-6 p-0 text-saivie-plum hover:text-saivie-plum" onClick={() => setEditingMedId(null)}>
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-3 py-2 font-medium text-saivie-plum">{med.name}</td>
                          <td className="px-3 py-2 text-saivie-plum">{med.dose || '—'}</td>
                          <td className="px-3 py-2 text-saivie-plum">{med.frequency || '—'}</td>
                          <td className="px-3 py-2 text-saivie-plum">{med.startDate ? new Date(med.startDate + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                          <td className="px-3 py-2">
                            <Badge variant="outline" className={`text-[10px] ${med.status === 'active' || med.status === 'Active' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-saivie-plum bg-saivie-surface-muted border-saivie-border'}`}>
                              {med.status || 'Active'}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-saivie-plum">{[med.duration, med.instructions, med.route, med.notes].filter(Boolean).join(' · ') || '—'}</td>
                          <td className="px-1 py-2">
                            <div className="flex gap-1">
                              <Button aria-label={`Edit ${med.name}`} variant="ghost" size="sm" className="h-6 w-6 p-0 text-saivie-plum hover:text-blue-600" onClick={() => { setEditingMedId(med.id); setEditMedData({ name: med.name, dose: med.dose || '', frequency: med.frequency || '', duration: med.duration || '', instructions: med.instructions || '', route: med.route || '', startDate: med.startDate || '', status: med.status || 'Active', notes: med.notes || '' }); }} data-testid={`button-edit-med-${med.id}`}>
                                <Pencil className="w-3 h-3" />
                              </Button>
                              <Button aria-label={`Delete ${med.name}`} disabled={deleteMedMutation.isPending} variant="ghost" size="sm" className="h-6 w-6 p-0 text-saivie-plum hover:text-rose-600" onClick={() => deleteMedMutation.mutate(med.id)} data-testid={`button-delete-med-${med.id}`}>
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {showAddMedRow && (
                    <tr className="bg-blue-50/30">
                      <td className="px-1 py-1 relative">
                        <MedicineAutocomplete value={newMed.name} onChange={(name) => setNewMed({...newMed, name})}
                          onSelect={(medicine) => setNewMed({...newMed, name: medicine.name, dose: medicine.dose, frequency: medicine.frequency, duration: medicine.duration, instructions: medicine.instructions, route: medicine.route})}
                          className="h-7 text-xs" testId="input-new-med-name" />
                      </td>
                      <td className="px-1 py-1"><MedicineDoseInput value={newMed.dose} onChange={dose => setNewMed({...newMed, dose})} /></td>
                      <td className="px-1 py-1"><MedicineFrequencyInput value={newMed.frequency} onChange={frequency => setNewMed({...newMed, frequency})} label="New medicine frequency" testId="input-new-med-frequency" /></td>
                      <td className="px-1 py-1"><DateInput value={newMed.startDate} onValueChange={(value) => setNewMed({...newMed, startDate: value})} className="h-7 text-xs" /></td>
                      <td className="px-1 py-1">
                        <Select value={newMed.status} onValueChange={v => setNewMed({...newMed, status: v})}>
                          <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Active">Active</SelectItem>
                            <SelectItem value="Completed">Completed</SelectItem>
                            <SelectItem value="Discontinued">Discontinued</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-1 py-1 space-y-1">
                        <Input aria-label="Duration" placeholder="Duration" value={newMed.duration} onChange={e => setNewMed({...newMed, duration: e.target.value})} className="h-7 text-xs" />
                        <Input aria-label="Medicine instructions" placeholder="Instructions (shared for reuse)" value={newMed.instructions} onChange={e => setNewMed({...newMed, instructions: e.target.value})} className="h-7 text-xs" />
                        <Input aria-label="Route" placeholder="Route" value={newMed.route} onChange={e => setNewMed({...newMed, route: e.target.value})} className="h-7 text-xs" />
                        <Input aria-label="Patient-specific notes" placeholder="Patient-specific notes (not shared)" value={newMed.notes} onChange={e => setNewMed({...newMed, notes: e.target.value})} className="h-7 text-xs" />
                      </td>
                      <td className="px-1 py-1">
                        <div className="flex gap-1">
                          <Button aria-label="Save medication" variant="ghost" size="sm" className="h-6 w-6 p-0 text-emerald-600 hover:text-emerald-700" disabled={!newMed.name.trim() || addMedMutation.isPending} onClick={() => addMedMutation.mutate(newMed)} data-testid="button-save-new-med">
                            <Check className="w-3 h-3" />
                          </Button>
                          <Button aria-label="Cancel new medication" variant="ghost" size="sm" className="h-6 w-6 p-0 text-saivie-plum hover:text-saivie-plum" onClick={() => { setShowAddMedRow(false); setNewMed({ name: '', dose: '', frequency: '', duration: '', instructions: '', route: '', startDate: '', status: 'Active', notes: '' }); }}>
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )}
               </tbody>
            </table>
         </div>
         {!showAddMedRow && (
           <Button variant="ghost" size="sm" className="mt-1.5 h-7 text-xs text-blue-600 hover:text-blue-700 gap-1" onClick={() => setShowAddMedRow(true)} data-testid="button-add-med-manual">
             <Plus className="w-3 h-3" /> Add Medication
           </Button>
         )}
      </div>
    )}

    {!displayedMedications.length && !showAddMedRow && medicineFilter === "active" && (
      <div className="mb-3">
        <p className="mb-2 text-center text-sm text-saivie-plum">No active medicines recorded.</p>
        <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 border-dashed border-saivie-border text-saivie-teal hover:bg-saivie-surface-muted w-full" onClick={() => setShowAddMedRow(true)} data-testid="button-add-first-med">
          <Plus className="w-3.5 h-3.5" /> Add Medication
        </Button>
      </div>
    )}
    {!displayedMedications.length && !showAddMedRow && medicineFilter === "past" && <p className="py-8 text-center text-sm text-saivie-plum">No past medicines recorded.</p>}
    </div>
  );

  const renderInvestigationsTab = () => {
   const pregnancyWeek = pregnancyContext?.weeks ?? 0;
   const pregnancySopRules = showPregnancyContext && pregnancyWeek > 0
     ? pregnancyInvestigationRulesForWeek(readPregnancyInvestigationSop(), pregnancyWeek)
     : [];

   const investigationsByWeek: Record<string, { tests: { name: string; description: string }[]; weekRange: string }> = {
     'booking': {
       weekRange: '6-10 weeks (Booking Visit)',
       tests: [
         { name: 'CBC (Complete Blood Count)', description: 'Hemoglobin, WBC, platelets' },
         { name: 'Blood Group & Rh Typing', description: 'ABO and Rh factor' },
         { name: 'Random Blood Sugar (RBS)', description: 'Screen for diabetes' },
         { name: 'TSH (Thyroid Stimulating Hormone)', description: 'Thyroid function' },
         { name: 'Urine Routine & Microscopy', description: 'UTI screening, proteinuria' },
         { name: 'HIV, HBsAg, VDRL', description: 'Infectious disease screening' },
         { name: 'Rubella IgG', description: 'Immunity check' },
         { name: 'Blood Pressure', description: 'Baseline BP recording' },
         { name: 'USG - Dating Scan', description: 'Confirm gestational age, viability, location' },
       ]
     },
     'first_trimester': {
       weekRange: '11-14 weeks (First Trimester Screening)',
       tests: [
         { name: 'NT Scan (Nuchal Translucency)', description: 'Down syndrome screening with nuchal translucency measurement & CRL' },
         { name: 'Dual Marker (PAPP-A + Free β-hCG)', description: 'Combined first trimester screening' },
         { name: 'Urine Culture', description: 'Asymptomatic bacteriuria' },
         { name: 'TSH (repeat if abnormal)', description: 'Thyroid recheck' },
       ]
     },
     'second_trimester_early': {
       weekRange: '16-20 weeks',
       tests: [
         { name: 'Quadruple Marker', description: 'AFP, hCG, uE3, Inhibin A (if dual marker not done)' },
         { name: 'USG - Anomaly Scan (TIFFA)', description: 'Detailed anatomy scan at 18-20 weeks' },
         { name: 'CBC (repeat)', description: 'Check for anemia' },
       ]
     },
     'second_trimester_mid': {
       weekRange: '24-28 weeks',
       tests: [
         { name: 'OGTT (75g Glucose Tolerance Test)', description: 'Gestational diabetes screening' },
         { name: 'CBC (repeat)', description: 'Hemoglobin check' },
         { name: 'Anti-D Injection', description: 'For Rh-negative mothers at 28 weeks' },
         { name: 'USG - Fetal Echocardiography', description: 'Detailed cardiac assessment if indicated' },
       ]
     },
     'third_trimester_early': {
       weekRange: '28-32 weeks',
       tests: [
         { name: 'USG - Growth Scan', description: 'Fetal growth assessment, EFW, AFI' },
         { name: 'CBC (repeat)', description: 'Anemia screening' },
         { name: 'TSH (repeat)', description: 'Thyroid function check' },
         { name: 'Urine Routine', description: 'Proteinuria screening for preeclampsia' },
         { name: 'USG - Doppler Study', description: 'Umbilical artery, MCA Doppler if IUGR suspected' },
       ]
     },
     'third_trimester_late': {
       weekRange: '34-36 weeks',
       tests: [
         { name: 'USG - Growth Scan (repeat)', description: 'Fetal weight estimation, AFI, placental grading' },
         { name: 'GBS Screening (Vaginal Swab)', description: 'Group B Streptococcus at 35-37 weeks' },
         { name: 'CBC + Coagulation Profile', description: 'Pre-delivery workup' },
         { name: 'LFT, KFT', description: 'Liver and kidney function' },
         { name: 'NST (Non-Stress Test)', description: 'Fetal wellbeing' },
         { name: 'USG - Presentation & Lie', description: 'Fetal presentation, cord position, placental location' },
       ]
     },
     'term': {
       weekRange: '37-40 weeks (Term)',
       tests: [
         { name: 'NST (weekly)', description: 'Fetal heart rate monitoring' },
         { name: 'BPP (Biophysical Profile)', description: 'If indicated' },
         { name: 'USG - AFI (Amniotic Fluid Index)', description: 'Fluid assessment' },
         { name: 'Bishop Score Assessment', description: 'Cervical readiness evaluation' },
         { name: 'USG - EFW & Doppler', description: 'Estimated fetal weight and blood flow assessment' },
       ]
     },
   };

   const fertilityInvestigations = [
     { name: 'Day 2/3 Hormonal Panel', description: 'FSH, LH, E2, Prolactin, TSH, AMH' },
     { name: 'USG - Pelvic Ultrasound', description: 'Antral follicle count, uterine assessment' },
     { name: 'HSG (Hysterosalpingography)', description: 'Tubal patency test' },
     { name: 'Semen Analysis', description: 'Partner sperm evaluation' },
     { name: 'Day 21 Progesterone', description: 'Confirm ovulation' },
     { name: 'Karyotype', description: 'Chromosomal analysis if indicated' },
     { name: 'Vitamin D, B12, Ferritin', description: 'Nutritional status' },
     { name: 'Glucose Tolerance Test', description: 'PCOS/metabolic screening' },
     { name: 'USG - Follicular Monitoring', description: 'Serial follicle tracking for ovulation' },
     { name: 'USG - Saline Infusion Sonography', description: 'Uterine cavity evaluation' },
   ];

   const cycleInvestigations = [
     { name: 'Hormonal Panel', description: 'FSH, LH, E2, Progesterone, Testosterone, DHEAS' },
     { name: 'TSH, Free T3, Free T4', description: 'Thyroid function' },
     { name: 'USG - Pelvic Ultrasound', description: 'Ovarian morphology, endometrial thickness' },
     { name: 'Prolactin', description: 'Rule out hyperprolactinemia' },
     { name: 'Fasting Insulin + Glucose', description: 'Insulin resistance check' },
     { name: 'Lipid Profile', description: 'Metabolic health' },
     { name: 'Vitamin D, B12', description: 'Nutritional assessment' },
     { name: 'CBC', description: 'Anemia screening' },
     { name: 'USG - Transvaginal Scan', description: 'Detailed ovarian & uterine assessment' },
   ];

   let currentTests: { name: string; description: string }[] = [];
   let sectionTitle = '';

   if (showPregnancyContext && pregnancyWeek > 0) {
     if (pregnancySopRules.length > 0) {
       currentTests = pregnancySopRules.flatMap((rule) => rule.tests.map((name) => ({
         name,
         description: rule.label,
       })));
       sectionTitle = pregnancySopRules.map((rule) => rule.label).join(" · ");
     } else if (pregnancyWeek <= 10) { currentTests = investigationsByWeek.booking.tests; sectionTitle = investigationsByWeek.booking.weekRange; }
     else if (pregnancyWeek <= 14) { currentTests = investigationsByWeek.first_trimester.tests; sectionTitle = investigationsByWeek.first_trimester.weekRange; }
     else if (pregnancyWeek <= 20) { currentTests = investigationsByWeek.second_trimester_early.tests; sectionTitle = investigationsByWeek.second_trimester_early.weekRange; }
     else if (pregnancyWeek <= 28) { currentTests = investigationsByWeek.second_trimester_mid.tests; sectionTitle = investigationsByWeek.second_trimester_mid.weekRange; }
     else if (pregnancyWeek <= 32) { currentTests = investigationsByWeek.third_trimester_early.tests; sectionTitle = investigationsByWeek.third_trimester_early.weekRange; }
     else if (pregnancyWeek <= 36) { currentTests = investigationsByWeek.third_trimester_late.tests; sectionTitle = investigationsByWeek.third_trimester_late.weekRange; }
     else { currentTests = investigationsByWeek.term.tests; sectionTitle = investigationsByWeek.term.weekRange; }
   } else if (careMode === 'natural_conception' || careMode === 'induction' || careMode === 'iui' || careMode === 'ivf') {
     currentTests = fertilityInvestigations;
     sectionTitle = 'Fertility Workup';
   } else if (careMode === 'hormone_care' && !/pcos|irregular/i.test(selectedPatient.type || '')) {
     currentTests = cycleInvestigations;
     sectionTitle = 'Cycle & Hormonal Workup';
   } else {
     const suggestions = prescriptionTestOptions(showPregnancyContext ? 'Pregnant' : careMode === 'postpartum' ? 'Postpartum' : selectedPatient.type || '', pregnancyContext?.weeks ?? null);
     currentTests = suggestions.tests.map((test) => ({ name: test.name, description: '' }));
     sectionTitle = suggestions.context;
   }
   if (/mtp|irregular period/i.test(selectedPatient.type || '') || (showPregnancyContext && !pregnancyContext)) {
     const suggestions = prescriptionTestOptions(/mtp/i.test(selectedPatient.type || '') ? selectedPatient.type : showPregnancyContext ? 'Pregnant' : selectedPatient.type || '', pregnancyContext?.weeks ?? null);
     currentTests = suggestions.tests.map((test) => ({ name: test.name, description: '' }));
     sectionTitle = suggestions.context;
   }

   const testMap = new Map([...currentTests, ...customInvestigations].map((test) => [test.name, test]));
   orderedConsultationTests.forEach((name) => {
     if (!testMap.has(name)) testMap.set(name, { name, description: 'Selected for this visit' });
   });
   const allTests = [...testMap.values()];
   const completedMap = getCompletedInvestigations();

   const completedTests = allTests.filter(t => isInvestigationCompleted(t.name, completedMap));
   const pendingTests = allTests.filter(t => !isInvestigationCompleted(t.name, completedMap));

   const weekOrder = ['booking', 'first_trimester', 'second_trimester_early', 'second_trimester_mid', 'third_trimester_early', 'third_trimester_late', 'term'];

   const getCurrentWeekKey = () => {
     if (pregnancyWeek <= 10) return 'booking';
     if (pregnancyWeek <= 14) return 'first_trimester';
     if (pregnancyWeek <= 20) return 'second_trimester_early';
     if (pregnancyWeek <= 28) return 'second_trimester_mid';
     if (pregnancyWeek <= 32) return 'third_trimester_early';
     if (pregnancyWeek <= 36) return 'third_trimester_late';
     return 'term';
   };
   const currentWeekKey = getCurrentWeekKey();

   const pastWeekKeys = careMode === 'pregnancy' && pregnancyWeek > 0
     ? weekOrder.filter(k => weekOrder.indexOf(k) < weekOrder.indexOf(currentWeekKey))
     : [];

   return (
     <div id="patient-investigations" className="scroll-mt-3 p-4 bg-saivie-surface-muted/30" data-testid="card-investigations">
       <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
         <div className="flex flex-wrap items-center gap-2">
           <Badge className="bg-saivie-sage text-saivie-plum border-saivie-border text-[10px] font-bold h-5 w-5 flex items-center justify-center p-0 rounded">I</Badge>
           <span className="text-xs font-bold text-saivie-plum uppercase tracking-wider">Investigations</span>
           {careMode === 'pregnancy' && pregnancyWeek > 0 && (
             <Badge className="text-[10px] bg-saivie-sage text-saivie-teal border-saivie-border">Week {pregnancyWeek}</Badge>
           )}
           {labDocuments.length > 0 && (
             <Badge className="text-[10px] bg-blue-100 text-blue-700 border-blue-200">{labDocuments.length} Report{labDocuments.length !== 1 ? 's' : ''}</Badge>
           )}
         </div>
         <div className="flex items-center gap-1.5">
           {selectedPatient && <ReportReadingButton key={selectedPatient.id} patientId={selectedPatient.id} />}
           <Button variant="outline" size="sm" className="h-7 text-xs gap-1 border-saivie-border text-saivie-teal hover:bg-saivie-surface-muted" onClick={() => setShowAddInvestigation(!showAddInvestigation)} data-testid="button-add-investigation">
             <Plus className="w-3 h-3" /> Add
           </Button>
         </div>
       </div>

       {showAddInvestigation && (
         <div className="flex gap-2 mb-3 bg-saivie-ivory border border-saivie-border rounded-md p-2">
           <Input aria-label="Custom investigation" placeholder="Investigation name..." value={newInvestigationName} onChange={e => setNewInvestigationName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomInvestigation(); } }} className="h-7 text-xs flex-1" data-testid="input-new-investigation" />
           <Button size="sm" className="h-7 text-xs bg-saivie-teal hover:bg-saivie-teal" disabled={!newInvestigationName.trim()} onClick={addCustomInvestigation} data-testid="button-save-investigation">Add</Button>
         </div>
       )}

       <div className="mb-3 p-3 bg-saivie-surface-muted rounded-lg border border-saivie-border">
         <div className="flex flex-wrap items-center gap-2 mb-2">
           <span className="text-[10px] text-saivie-teal uppercase font-bold tracking-wider">Current: {sectionTitle}</span>
           <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200">{pendingTests.length} No matching record</Badge>
           <Badge className="text-[9px] bg-emerald-100 text-emerald-700 border-emerald-200">{completedTests.length} On file</Badge>
         </div>
         <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
           {pendingTests.map((test, i) => {
             const isCustom = customInvestigations.some(c => c.name === test.name);
             const isUsg = test.name.startsWith('USG');
             return (
               <label key={`pending-${i}`} className={`flex items-start gap-2 py-1 px-2 rounded cursor-pointer group transition-colors ${selectedInvestigations.has(test.name) ? 'bg-saivie-ivory border border-saivie-border' : 'hover:bg-saivie-ivory/60 border border-transparent'}`} data-testid={`checkbox-investigation-${i}`}>
                 <Checkbox checked={selectedInvestigations.has(test.name)} onCheckedChange={() => toggleInvestigation(test.name)} className="mt-0.5 border-saivie-border data-[state=checked]:bg-saivie-teal data-[state=checked]:border-saivie-teal" />
                 <div className="flex-1 min-w-0">
                   <span className={`text-xs font-medium block ${selectedInvestigations.has(test.name) ? 'text-saivie-plum' : 'text-saivie-plum'}`}>
                     {isUsg && <span className="inline-block bg-saivie-sage text-saivie-teal text-[9px] font-bold px-1 rounded mr-1">USG</span>}
                     {test.name.replace(/^USG - /, '')}
                   </span>
                   <span className="text-[10px] text-saivie-plum block">{test.description}</span>
                 </div>
                 {isCustom && (
                   <button aria-label={`Remove ${test.name}`} onClick={(e) => {
                     e.preventDefault();
                     setCustomInvestigations(customInvestigations.filter(c => c.name !== test.name));
                     setConsultationTests(orderedConsultationTests.filter((name) => name !== test.name));
                   }} className="text-rose-400 hover:text-rose-600" data-testid={`button-remove-custom-investigation-${i}`}><X className="w-3 h-3" /></button>
                 )}
               </label>
             );
           })}
           {completedTests.map((test, i) => {
             const match = isInvestigationCompleted(test.name, completedMap);
             return (
               <label key={`done-${i}`} className="flex items-start gap-2 py-1 px-2 rounded bg-emerald-50/50 border border-emerald-100" data-testid={`completed-investigation-${i}`}>
                 <Checkbox checked={selectedInvestigations.has(test.name)} onCheckedChange={() => toggleInvestigation(test.name)} className="mt-0.5" />
                 <div className="flex-1 min-w-0">
                   <span className="text-xs font-medium text-emerald-800 block">{test.name}</span>
                   <span className="text-[10px] text-emerald-500 block">
                     {match?.source}{match?.date ? ` • ${new Date(match.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}
                   </span>
                 </div>
               </label>
             );
           })}
         </div>
       </div>

       {selectedInvestigations.size > 0 && (
         <div className="mb-3 p-2 border border-saivie-border rounded-md bg-saivie-ivory flex items-center justify-between">
           <div className="flex flex-wrap gap-1.5">
             {Array.from(selectedInvestigations).map(name => (
               <Badge key={name} className="text-[10px] bg-saivie-sage text-saivie-teal border-saivie-border gap-1">
                 {name}
                 <button onClick={() => toggleInvestigation(name)} className="ml-0.5 hover:text-saivie-plum" data-testid={`button-remove-investigation-${name}`}><X className="w-2.5 h-2.5" /></button>
               </Badge>
             ))}
           </div>
           <span className="text-[10px] text-saivie-teal font-medium whitespace-nowrap ml-2">{selectedInvestigations.size} selected</span>
         </div>
       )}

       {careMode === 'pregnancy' && pregnancyWeek > 0 && pastWeekKeys.length > 0 && (
         <div className="border-t border-saivie-border pt-3">
           <span className="text-[10px] text-saivie-plum uppercase font-bold block mb-2 tracking-wider">Previous Weeks Investigation History</span>
           <div className="space-y-2">
             {pastWeekKeys.map(weekKey => {
               const group = investigationsByWeek[weekKey];
               const groupCompleted = group.tests.filter(t => isInvestigationCompleted(t.name, completedMap));
               const groupPending = group.tests.filter(t => !isInvestigationCompleted(t.name, completedMap));
               const allDone = groupPending.length === 0;
               return (
                 <div key={weekKey} className={`rounded-lg border p-2.5 ${allDone ? 'bg-emerald-50/40 border-emerald-200' : 'bg-amber-50/30 border-amber-200'}`} data-testid={`past-week-${weekKey}`}>
                   <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                     <div className="flex items-center gap-2">
                       {allDone ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <AlertCircle className="w-3.5 h-3.5 text-amber-500" />}
                       <span className="text-[11px] font-semibold text-saivie-plum">{group.weekRange}</span>
                     </div>
                     <div className="flex items-center gap-1.5">
                       <Badge className={`text-[9px] ${allDone ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-saivie-sage text-saivie-plum border-saivie-border'}`}>
                         {groupCompleted.length}/{group.tests.length} On file
                       </Badge>
                       {groupPending.length > 0 && (
                         <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200">
                           {groupPending.length} No matching record
                         </Badge>
                       )}
                     </div>
                   </div>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
                     {group.tests.map((test, ti) => {
                       const match = isInvestigationCompleted(test.name, completedMap);
                       const done = !!match;
                       const isUsg = test.name.startsWith('USG');
                       return (
                         <div key={ti} className={`flex items-center gap-1.5 py-0.5 px-1.5 rounded text-[11px] ${done ? 'text-emerald-700' : 'text-amber-700'}`} data-testid={`past-investigation-${weekKey}-${ti}`}>
                           {done ? <Check className="w-3 h-3 text-emerald-500 flex-shrink-0" /> : <Clock className="w-3 h-3 text-amber-400 flex-shrink-0" />}
                           <span className="font-medium">
                             {isUsg && <span className="inline-block bg-saivie-sage text-saivie-teal text-[8px] font-bold px-0.5 rounded mr-0.5">USG</span>}
                             {test.name.replace(/^USG - /, '')}
                           </span>
                           {done && match?.date && (
                             <span className="text-[9px] text-emerald-500 flex-shrink-0">{new Date(match.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                           )}
                         </div>
                       );
                     })}
                   </div>
                 </div>
               );
             })}
           </div>
         </div>
       )}

       {careMode === 'pregnancy' && pregnancyWeek > 0 && (() => {
         const futureKeys = weekOrder.filter(k => weekOrder.indexOf(k) > weekOrder.indexOf(currentWeekKey));
         if (futureKeys.length === 0) return null;
         return (
           <div className="border-t border-saivie-border pt-3 mt-3">
             <span className="text-[10px] text-saivie-plum uppercase font-bold block mb-2 tracking-wider">Upcoming Weeks</span>
             <div className="flex flex-wrap gap-1.5">
               {futureKeys.map(key => (
                 <Badge key={key} variant="outline" className="text-[10px] text-saivie-plum border-saivie-border cursor-default">
                   {investigationsByWeek[key].weekRange.split('(')[0].trim()} ({investigationsByWeek[key].tests.length} tests)
                 </Badge>
               ))}
             </div>
           </div>
         );
       })()}
     </div>
   );
 };

  const chronologicalQueue = [...queuePatients].sort((a: any, b: any) =>
    `${a.appointmentDate || ''} ${a.appointmentTime || ''}`.localeCompare(`${b.appointmentDate || ''} ${b.appointmentTime || ''}`)
  );

  return (
    <div className="portal-shell font-sans" data-workspace={activeView === 'patient_detail' && patientDetailTab === 'consultation' ? 'consultation' : undefined}>
      <PortalNavigation label="Clinician navigation" highlight={activeView === 'patient_detail' ? "default" : "receptionist"} hidden={activeView === 'patient_detail' && isPatientOverview}
        items={[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'patient_list', label: 'Patients', icon: Users },
            { id: 'programs', label: 'Programs', icon: Activity },
            { id: 'schedule', label: 'Schedule', icon: CalendarIcon },
            { id: 'analytics', label: 'Analytics', icon: Activity },
            { id: 'revenue', label: 'Revenue', icon: Briefcase },
            { id: 'settings', label: 'Profile & Settings', icon: Settings },
          ].map((item) => ({ ...item,
            active: activeView === item.id || (item.id === 'patient_list' && activeView === 'patient_detail'),
            onSelect: () => setActiveView(item.id),
          }))} footer={(sidebarOpen) => <div className={`flex ${sidebarOpen ? 'items-center gap-3' : 'flex-col items-center gap-2'}`}>
            <Avatar className="h-9 w-9 border border-saivie-border shrink-0">
              <AvatarFallback className="bg-saivie-surface-muted text-saivie-teal">{providerInitials}</AvatarFallback>
            </Avatar>
            {sidebarOpen && (
              <div className="text-sm flex-1 min-w-0">
                <p className="text-saivie-plum font-medium truncate">{providerName}</p>
                <p className="text-xs text-saivie-plum truncate">{providerSpecialty}</p>
              </div>
            )}
            <button
              onClick={() => { localStorage.removeItem("clinicianProvider"); sessionStorage.removeItem("billing_staff_token"); navigate("/"); }}
              className="p-1.5 rounded-md hover:bg-rose-50 text-saivie-plum hover:text-rose-600 transition-colors"
              title="Sign Out"
              aria-label="Sign Out"
              data-testid="button-signout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>} />

      {/* Main Content */}
      <main className={`portal-panel flex flex-col relative bg-saivie-surface-muted ${activeView !== 'patient_detail' ? "doctor-dashboard-content" : ""}`}>
        {activeView === "programs" && <div className="flex-1 overflow-y-auto p-4 md:p-6"><ProgramManager /></div>}
        
        {/* NEW DASHBOARD VIEW */}
        {activeView === 'dashboard' && (
           <div className="flex-1 overflow-y-auto bg-saivie-page p-4 md:p-6">
             <div className="max-w-[1440px] mx-auto space-y-5">
               <DoctorDashboard
                 doctorName={providerName}
                 patients={queuePatients}
                 date={queueDateFrom}
                 stats={dashStats}
                 statsLoading={dashboardStatsQuery.isLoading}
                 statsError={dashboardStatsQuery.error}
                 onDate={(date) => { setQueueDateFrom(date); setQueueDateTo(date); }}
                 filter={queueStatusFilter}
                 onFilter={setQueueStatusFilter}
                 isLoading={patientsQuery.isLoading || appointmentsQuery.isLoading}
                 error={patientsQuery.error || appointmentsQuery.error}
                 isStarting={updateAppointmentMutation.isPending}
                 onRefresh={() => { patientsQuery.refetch(); appointmentsQuery.refetch(); dashboardStatsQuery.refetch(); }}
                 onOpen={navigateToPatient}
                 onStart={handleStartConsultation}
                 onSchedule={() => setActiveView("schedule")}
                 onSettings={() => setActiveView("settings")}
                 onOpenCategory={(category) => navigate(`/clinician/patients/${category}`)}
               />
               <details className="rounded-3xl border border-saivie-border bg-saivie-ivory p-4" data-testid="doctor-clinic-tools">
                 <summary className="cursor-pointer text-sm font-semibold text-saivie-plum">Detailed patient flow, triage &amp; clinic insights</summary>
                 <div className="mt-5 space-y-5">
               <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-saivie-plum">Clinician workspace</p>
                    <h2 className="mt-1 text-2xl font-semibold text-saivie-plum">Good morning, {providerFirstName}</h2>
                  <p className="mt-1 text-sm text-saivie-plum">Here is your clinic at a glance.</p>
                </div>
                <div className="flex items-center gap-2 text-sm text-saivie-plum bg-saivie-ivory border border-saivie-border rounded-lg px-3 py-2">
                  <CalendarIcon className="w-4 h-4 text-saivie-teal" />
                  {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                </div>
               </div>

               <section className="rounded-xl bg-saivie-ivory border border-saivie-border p-4 md:p-5 shadow-sm" aria-label="Clinic at a glance">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2.5 w-2.5">
                        {waitingPatientsCount > 0 && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                        <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${waitingPatientsCount > 0 ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      </span>
                      <p className="text-xs font-bold uppercase tracking-wider text-saivie-teal">Live Clinic Pulse</p>
                    </div>
                    <h3 className="mt-1 text-xl md:text-2xl font-semibold text-saivie-plum flex items-center gap-2">
                      {waitingPatientsCount > 0 ? (
                        <>
                          <span>{waitingPatientsCount} {waitingPatientsCount === 1 ? 'patient' : 'patients'} waiting</span>
                          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-none font-medium text-xs">Ready for consult</Badge>
                        </>
                      ) : (
                        <span>Waiting room clear</span>
                      )}
                    </h3>
                    <p className="mt-0.5 text-xs text-saivie-plum">
                      {inConsultPatientsCount > 0 ? `${inConsultPatientsCount} in consultation · ` : ''}
                      {scheduledPatientsCount} upcoming today · {completedPatientsCount} seen
                    </p>
                  </div>

                  {/* 4-State Quick Action Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQueueStatusFilter('waiting')}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all ${
                        queueStatusFilter === 'waiting'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 ring-2 ring-emerald-200'
                          : 'bg-saivie-surface-muted border-saivie-border text-saivie-plum hover:bg-emerald-50/50'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${waitingPatientsCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                      Waiting Room
                      <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] bg-emerald-100 text-emerald-800 border-none">
                        {waitingPatientsCount}
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQueueStatusFilter('in-consultation')}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all ${
                        queueStatusFilter === 'in-consultation'
                          ? 'bg-amber-50 border-amber-300 text-amber-800 ring-2 ring-amber-200'
                          : 'bg-saivie-surface-muted border-saivie-border text-saivie-plum hover:bg-amber-50/50'
                      }`}
                    >
                      <Stethoscope className="w-3.5 h-3.5 text-amber-600" />
                      In Consultation
                      <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] bg-amber-100 text-amber-800 border-none">
                        {inConsultPatientsCount}
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQueueStatusFilter('scheduled')}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all ${
                        queueStatusFilter === 'scheduled'
                          ? 'bg-blue-50 border-blue-300 text-blue-800 ring-2 ring-blue-200'
                          : 'bg-saivie-surface-muted border-saivie-border text-saivie-plum hover:bg-blue-50/50'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      Upcoming
                      <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] bg-blue-100 text-blue-800 border-none">
                        {scheduledPatientsCount}
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQueueStatusFilter('completed')}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-all ${
                        queueStatusFilter === 'completed'
                           ? 'bg-purple-50 border-purple-300 text-purple-800 ring-2 ring-purple-200'
                          : 'bg-saivie-surface-muted border-saivie-border text-saivie-plum hover:bg-purple-50/50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-purple-600" />
                      Completed
                      <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] bg-purple-100 text-purple-800 border-none">
                        {completedPatientsCount}
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQueueStatusFilter('all')}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-all ${
                        queueStatusFilter === 'all'
                          ? 'bg-slate-100 border-slate-300 text-slate-800 ring-2 ring-slate-200'
                          : 'bg-saivie-surface-muted border-saivie-border text-saivie-plum hover:bg-slate-100'
                      }`}
                    >
                      All ({queuePatients.length})
                    </button>
                  </div>
                </div>
               </section>
                
                {/* TOP BAR - TODAY AT A GLANCE */}
               <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6 gap-3">
                 <div className="flex items-center gap-3 cursor-pointer bg-saivie-ivory border border-saivie-border hover:border-saivie-border rounded-lg p-3 transition-colors" onClick={() => navigate('/clinician/patients/today-appointments')} data-testid="link-today-appointments">
                     <div className="p-2 bg-saivie-surface-muted rounded-lg text-saivie-teal"><Users className="w-5 h-5" /></div>
                         <div>
                       <p className="text-xs text-saivie-plum font-medium">Today's appointments</p>
                            <p className="text-xl font-bold text-saivie-plum" data-testid="stat-today-appointments">{dashStats?.todayAppointments ?? '—'}</p>
                         </div>
                 </div>
                 <div className="flex items-center gap-3 cursor-pointer bg-saivie-ivory border border-saivie-border hover:border-saivie-border rounded-lg p-3 transition-colors" onClick={() => navigate('/clinician/patients/fertility')} data-testid="link-fertility-active">
                     <div className="p-2 bg-saivie-surface-muted rounded-lg text-saivie-teal"><Dna className="w-5 h-5" /></div>
                         <div>
                       <p className="text-xs text-saivie-plum font-medium">Fertility active</p>
                            <p className="text-xl font-bold text-saivie-plum" data-testid="stat-fertility-active">{dashStats?.fertilityActive ?? '—'}</p>
                         </div>
                 </div>
                 <div className="flex items-center gap-3 cursor-pointer bg-saivie-ivory border border-saivie-border hover:border-saivie-border rounded-lg p-3 transition-colors" onClick={() => navigate('/clinician/patients/pregnancy')} data-testid="link-pregnancy-followups">
                     <div className="p-2 bg-saivie-surface-blush rounded-lg text-saivie-rose"><Baby className="w-5 h-5" /></div>
                         <div>
                       <p className="text-xs text-saivie-plum font-medium">Pregnancy follow-ups</p>
                            <p className="text-xl font-bold text-saivie-plum" data-testid="stat-pregnancy-followups">{dashStats?.pregnancyFollowups ?? '—'}</p>
                         </div>
                 </div>
                 <div className="flex items-center gap-3 cursor-pointer bg-saivie-ivory border border-saivie-border hover:border-saivie-border rounded-lg p-3 transition-colors" onClick={() => navigate('/clinician/patients/referrals')} data-testid="link-referrals">
                     <div className="p-2 bg-saivie-surface-muted rounded-lg text-saivie-teal"><FileText className="w-5 h-5" /></div>
                         <div>
                       <p className="text-xs text-saivie-plum font-medium">Referrals</p>
                            <p className="text-xl font-bold text-saivie-plum" data-testid="stat-referrals">{dashStats?.totalReferrals ?? '—'}</p>
                         </div>
                 </div>
                 <div className="flex items-center gap-3 cursor-pointer bg-saivie-ivory border border-saivie-border hover:border-[#e8c5c8] rounded-lg p-3 transition-colors" onClick={() => navigate('/clinician/patients/high-risk')} data-testid="link-high-risk">
                     <div className="p-2 bg-[#fff0ef] rounded-lg text-[#b4555b]"><AlertTriangle className="w-5 h-5" /></div>
                         <div>
                       <p className="text-xs text-saivie-plum font-medium">High-risk alerts</p>
                            <p className="text-xl font-bold text-saivie-plum" data-testid="stat-high-risk">{dashStats?.highRiskAlerts ?? '—'}</p>
                         </div>
                 </div>
                 <div className="bg-saivie-ivory border border-saivie-border rounded-lg p-3">
                   <p className="text-xs text-saivie-plum font-medium">Total patients</p>
                   <p className="text-xl font-bold text-saivie-plum" data-testid="stat-total-patients">{dashStats?.totalPatients ?? patients.length ?? '—'}</p>
                 </div>
                </div>

               <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)] gap-5">
                  
                  {/* LEFT COLUMN - URGENT & SCHEDULE */}
                  <div className="col-span-2 space-y-6">
                     
                     {/* SECTION 1 - PRIORITY ATTENTION PANEL */}
                    <div className="space-y-3">
                        <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-saivie-rose" />
                        <h3 className="text-sm font-semibold text-saivie-plum">Needs your attention</h3>
                        </div>
                        
                      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
                           {(dashStats?.priorityPatients || []).length > 0 ? (dashStats.priorityPatients as any[]).map((pp: any, idx: number) => {
                              const borderColors: Record<string, string> = { action: 'border-l-rose-500', review: 'border-l-amber-500', alert: 'border-l-amber-500' };
                              const badgeColors: Record<string, string> = { action: 'bg-rose-100 text-rose-700', review: 'bg-amber-100 text-amber-700', alert: 'bg-amber-100 text-amber-700' };
                              const avatarColors: Record<string, string> = { fertility: 'border-rose-100 bg-rose-50 text-rose-700', pregnancy: 'border-amber-100 bg-amber-50 text-amber-700', postpartum: 'border-saivie-border bg-saivie-surface-muted text-saivie-plum' };
                              const typeIcons: Record<string, any> = { fertility: <Microscope className="w-3 h-3 text-saivie-teal" />, pregnancy: <Baby className="w-3 h-3 text-saivie-rose" />, postpartum: <Brain className="w-3 h-3 text-saivie-plum" /> };
                              const typeLabels: Record<string, string> = { fertility: 'Fertility Follow-up', pregnancy: 'Pregnancy Follow-up', postpartum: 'Postpartum Check' };
                              const patient = patients.find((p: any) => p.id === pp.id) || pp;
                              return (
                                 <Card key={pp.id} data-testid={`priority-card-${idx}`} className={`border-l-4 ${borderColors[pp.priorityLevel] || 'border-l-slate-300'} shadow-sm cursor-pointer hover:shadow-md transition-shadow`} onClick={() => patient && navigateToPatient(patient)}>
                                    <CardContent className="p-4">
                                       <div className="flex justify-between items-start mb-2">
                                          <div className="flex items-center gap-2">
                                             <Avatar className={`h-8 w-8 text-xs border ${avatarColors[pp.priorityType] || 'border-saivie-border bg-saivie-surface-muted text-saivie-plum'}`}>
                                                <AvatarFallback>{getInitials(pp.name)}</AvatarFallback>
                                             </Avatar>
                                             <div>
                                                <p data-testid={`text-priority-name-${idx}`} className="font-bold text-sm text-saivie-plum">{pp.name}</p>
                                                <p className="text-[10px] text-saivie-plum">{pp.type || pp.priorityType}</p>
                                             </div>
                                          </div>
                                          <Badge className={`${badgeColors[pp.priorityLevel] || 'bg-saivie-sage text-saivie-plum'} hover:opacity-80 border-none text-[10px]`}>{pp.priorityLevel === 'action' ? 'Action' : pp.priorityLevel === 'review' ? 'Review' : 'Alert'}</Badge>
                                       </div>
                                       <div className="space-y-1">
                                          <div className="flex items-center gap-2 text-xs text-saivie-plum font-medium">
                                             {typeIcons[pp.priorityType] || <Users className="w-3 h-3" />} {typeLabels[pp.priorityType] || 'Follow-up'}
                                          </div>
                                       </div>
                                    </CardContent>
                                 </Card>
                              );
                           }) : (
                              <div className="col-span-3 py-8 text-center text-saivie-plum text-sm">No priority patients at this time</div>
                           )}
                        </div>
                     </div>

                     {/* SECTION 2 - TODAY'S PATIENT FLOW */}
                     <Card className="shadow-none border-saivie-border rounded-lg overflow-hidden">
                        <CardHeader className="py-4 border-b border-saivie-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                           <div>
                              <CardTitle className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                                 <CalendarCheck className="w-4 h-4 text-saivie-teal" /> Patient Flow
                                 <Badge variant="outline" className="text-[10px] ml-1 uppercase font-semibold">
                                   {queueStatusFilter === "waiting" ? "Waiting Room" : queueStatusFilter === "in-consultation" ? "In Consultation" : queueStatusFilter === "scheduled" ? "Upcoming" : queueStatusFilter === "completed" ? "Completed" : "All"}
                                 </Badge>
                              </CardTitle>
                              <p className="text-xs text-saivie-plum mt-0.5">
                                Showing {filteredQueuePatients.length} {filteredQueuePatients.length === 1 ? "patient" : "patients"}
                                {queueStatusFilter === "waiting" ? " currently waiting outside" : ""}
                              </p>
                           </div>
                           <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <DateInput
                                value={queueDateFrom}
                                onValueChange={(value) => { setQueueDateFrom(value); if (value > queueDateTo) setQueueDateTo(value); }}
                                className="h-7 text-xs w-[120px] border-saivie-border"
                                data-testid="input-queue-date-from"
                              />
                              <span className="text-[10px] text-saivie-plum">to</span>
                              <DateInput
                                value={queueDateTo}
                                onValueChange={(value) => { setQueueDateTo(value); if (value < queueDateFrom) setQueueDateFrom(value); }}
                                className="h-7 text-xs w-[120px] border-saivie-border"
                                data-testid="input-queue-date-to"
                              />
                              <button
                                onClick={() => setQueueTriageSort(v => !v)}
                                data-testid="btn-triage-sort"
                                className={`flex items-center gap-1 h-7 px-2 rounded text-[10px] font-bold border transition-colors ${queueTriageSort ? "bg-orange-100 border-orange-300 text-orange-700" : "bg-saivie-ivory border-saivie-border text-saivie-plum hover:border-orange-200 hover:text-orange-600"}`}
                                title="Sort by AI triage priority"
                              >
                                <Sparkles className="w-3 h-3" />
                                {queueTriageSort ? "Triage ON" : "Triage"}
                              </button>
                              <span className="text-xs text-saivie-plum font-medium">{filteredQueuePatients.length}/{queuePatients.length}</span>
                           </div>
                        </CardHeader>
                        <CardContent className="p-0">
                           {filteredQueuePatients.length === 0 ? (
                              <div className="py-12 px-4 text-center space-y-3">
                                 {queueStatusFilter === "waiting" ? (
                                   <div data-testid="waiting-queue-empty" className="mx-auto max-w-md rounded-xl border border-dashed border-saivie-border bg-saivie-surface-muted/50 px-6 py-8">
                                     <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-saivie-teal" aria-hidden="true" />
                                     <p className="font-semibold text-saivie-plum">No patients are waiting right now</p>
                                     <p className="mt-1 text-sm text-saivie-plum">New checked-in patients will appear here.</p>
                                   </div>
                                 ) : (
                                   <p className="text-saivie-plum text-sm">
                                     {queueStatusFilter === "in-consultation"
                                     ? "No active consultation currently in progress."
                                     : queueStatusFilter === "completed"
                                     ? "No consultations completed yet today."
                                     : "No patients found for this view."}
                                   </p>
                                 )}
                                 {queueStatusFilter === "waiting" && scheduledPatientsCount > 0 && (
                                   <Button
                                     variant="outline"
                                     size="sm"
                                     className="h-7 text-xs text-saivie-teal border-saivie-teal"
                                     onClick={() => setQueueStatusFilter("scheduled")}
                                   >
                                     View {scheduledPatientsCount} upcoming scheduled appointments
                                   </Button>
                                 )}
                              </div>
                           ) : (
                           <div className="overflow-x-auto">
                           <table className="min-w-[840px] w-full text-sm text-left">
                              <thead className="text-xs text-saivie-plum bg-saivie-surface-muted uppercase border-b border-saivie-border">
                                 <tr>
                                    {queueDateFrom !== queueDateTo && <th className="px-3 py-3 font-medium w-20">Date</th>}
                                    <th className="px-3 py-3 font-medium w-16">Time</th>
                                    <th className="px-3 py-3 font-medium">Patient</th>
                                    <th className="px-3 py-3 font-medium">Focus / Type</th>
                                    <th className="px-3 py-3 font-medium w-16">Risk</th>
                                    <th className="px-3 py-3 font-medium">Check-In / Vitals</th>
                                    <th className="px-3 py-3 font-medium">Status & Action</th>
                                    <th className="px-3 py-3 font-medium w-8"></th>
                                 </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                 {filteredQueuePatients.map((p: any) => {
                                    const typeColors: Record<string, string> = {
                                       "Fertility": "border-saivie-border text-saivie-teal bg-saivie-surface-muted",
                                       "Pregnant": "border-saivie-blush text-saivie-rose bg-saivie-surface-blush",
                                       "Pregnancy": "border-saivie-blush text-saivie-rose bg-saivie-surface-blush",
                                       "Postpartum": "border-saivie-border text-saivie-plum bg-saivie-surface-muted",
                                       "IUI Cycle": "border-saivie-border text-saivie-teal bg-saivie-surface-muted",
                                       "PCOS": "border-emerald-200 text-emerald-700 bg-emerald-50",
                                       "Others": "border-saivie-border text-saivie-plum bg-saivie-surface-muted",
                                    };
                                    const rawStatus = (p.appointmentStatus || "").toLowerCase();
                                    const isWaiting = rawStatus === "checked-in";
                                    const isInConsult = rawStatus === "in-consultation" || rawStatus === "with-doctor";
                                    const isDone = rawStatus === "completed";
                                    const waitDuration = p.appointmentCheckedInAt ? formatWaitTime(p.appointmentCheckedInAt) : null;
                                    const waitMins = p.appointmentCheckedInAt ? Math.floor((Date.now() - new Date(p.appointmentCheckedInAt).getTime()) / 60000) : 0;

                                    return (
                                       <tr key={`${p.appointmentId}-${p.id}`} data-testid={`row-patient-${p.id}`} className="hover:bg-saivie-surface-muted cursor-pointer transition-colors" onClick={() => navigateToPatient(p)}>
                                          {queueDateFrom !== queueDateTo && <td className="px-3 py-3 text-saivie-plum text-xs font-medium">{p.appointmentDate ? new Date(p.appointmentDate + "T00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "—"}</td>}
                                          <td className="px-3 py-3 text-saivie-plum font-medium whitespace-nowrap">{p.appointmentTime || "--:--"}</td>
                                          <td className="px-3 py-3" data-testid={`text-patient-name-${p.id}`}>
                                             <div className="font-semibold text-saivie-plum flex items-center gap-1.5">
                                               {p.name}
                                               {p.age && <span className="text-[11px] font-normal text-saivie-plum">({p.age}y)</span>}
                                             </div>
                                             {p.appointmentVisitMode === "home-visit" && p.address && (
                                               <div className="text-xs text-amber-600 flex items-center gap-1 mt-0.5">
                                                 <span>🏠</span>
                                                 <span className="truncate max-w-[160px]" title={p.address}>{p.address}</span>
                                               </div>
                                             )}
                                             {p.appointmentVisitMode === "telemedicine" && (
                                               <div className="text-xs text-blue-600 flex items-center gap-1 mt-0.5">
                                                 <span>📹</span>
                                                 <span onClick={event => event.stopPropagation()}><OnlineConsultationActions appointmentId={p.appointmentId} canShare /></span>
                                               </div>
                                             )}
                                          </td>
                                          <td className="px-3 py-3"><Badge variant="outline" className={typeColors[p.type] || "border-saivie-border text-saivie-plum bg-saivie-surface-muted"}>{p.type || "General"}</Badge></td>
                                          <td className="px-3 py-3">
                                            {p.riskScore ? (
                                              <Badge
                                                data-testid={`risk-badge-${p.id}`}
                                                className={`cursor-pointer text-[10px] border-none ${
                                                  p.riskScore.level === "Critical" ? "bg-red-100 text-red-700 hover:bg-red-200" :
                                                  p.riskScore.level === "High" ? "bg-orange-100 text-orange-700 hover:bg-orange-200" :
                                                  p.riskScore.level === "Medium" ? "bg-amber-100 text-amber-700 hover:bg-amber-200" :
                                                  "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                                                }`}
                                                onClick={e => { e.stopPropagation(); setRiskDialogPatient(p); }}
                                              >
                                                {p.riskScore.level}
                                              </Badge>
                                            ) : (
                                              <span
                                                className="text-[10px] text-saivie-plum cursor-pointer hover:text-saivie-plum underline underline-offset-2"
                                                onClick={async (e) => {
                                                  e.stopPropagation();
                                                  setScoringPatientId(p.id);
                                                  await fetch(`/api/patients/${p.id}/risk-score`, { method: "POST" });
                                                  queryClient.invalidateQueries({ queryKey: ["/api/patients", clinicianProvider?.id] });
                                                  setScoringPatientId(null);
                                                }}
                                              >
                                                {scoringPatientId === p.id ? "Scoring…" : "Score"}
                                              </span>
                                            )}
                                          </td>
                                          <td className="px-3 py-3 max-w-[260px]">
                                            <div className="space-y-1">
                                              {isWaiting && waitDuration && (
                                                <div className="flex items-center gap-1.5">
                                                  <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                                    waitMins >= 30 ? "bg-rose-100 text-rose-800" :
                                                    waitMins >= 15 ? "bg-amber-100 text-amber-800" :
                                                    "bg-emerald-100 text-emerald-800"
                                                  }`}>
                                                    <Clock className="w-3 h-3" />
                                                    {waitDuration}
                                                  </span>
                                                  {waitMins >= 20 && <span className="text-[10px] text-rose-600 font-medium">Priority</span>}
                                                </div>
                                              )}
                                              {p.appointmentVitals ? (
                                                <div className="flex flex-wrap gap-1">
                                                  {p.appointmentVitals.bp && (
                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
                                                      (parseInt(String(p.appointmentVitals.bp)) >= 140) ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-700"
                                                    }`}>
                                                      BP {p.appointmentVitals.bp}
                                                    </span>
                                                  )}
                                                  {p.appointmentVitals.pulse && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded font-mono bg-slate-100 text-slate-700">
                                                      HR {p.appointmentVitals.pulse}
                                                    </span>
                                                  )}
                                                  {p.appointmentVitals.weight && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded font-mono bg-slate-100 text-slate-700">
                                                      {p.appointmentVitals.weight}kg
                                                    </span>
                                                  )}
                                                </div>
                                              ) : null}
                                              {p.appointmentChiefComplaint && (
                                                <p className="text-[11px] text-slate-600 italic truncate" title={p.appointmentChiefComplaint}>
                                                  "{p.appointmentChiefComplaint}"
                                                </p>
                                              )}
                                              {!p.appointmentVitals && !p.appointmentChiefComplaint && !isWaiting && (
                                                <span className="text-xs text-slate-400">Scheduled</span>
                                              )}
                                            </div>
                                          </td>
                                          <td className="px-3 py-3 whitespace-nowrap">
                                            {isWaiting ? (
                                              <Button
                                                size="sm"
                                                className="h-8 text-xs bg-saivie-teal hover:bg-saivie-teal/90 text-white gap-1.5 font-semibold shadow-sm"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleStartConsultation(p);
                                                }}
                                                data-testid={`btn-start-consult-${p.id}`}
                                              >
                                                <Stethoscope className="w-3.5 h-3.5" /> Start Consult
                                              </Button>
                                            ) : isInConsult ? (
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-8 text-xs border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 gap-1.5 font-semibold"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  navigateToPatient(p);
                                                }}
                                              >
                                                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" /> Resume
                                              </Button>
                                            ) : isDone ? (
                                              <Badge className="bg-purple-100 text-purple-800 border-none text-xs">Seen</Badge>
                                            ) : (
                                              <Badge variant="outline" className="text-slate-600 border-slate-300 text-xs">Scheduled</Badge>
                                            )}
                                          </td>
                                          <td className="px-3 py-3"><ChevronRight className="w-4 h-4 text-slate-300" /></td>
                                       </tr>
                                    );
                                 })}
                              </tbody>
                           </table>
                           </div>
                           )}
                        </CardContent>
                     </Card>

                     {/* SECTION 7 - CLINIC INSIGHTS (Bottom Panel) */}
                     <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                        <Card className="bg-saivie-sage text-saivie-plum border border-saivie-border shadow-none cursor-pointer hover:bg-saivie-sage transition-colors" onClick={() => navigate('/clinician/patients/pregnancy')} data-testid="link-pregnancy-insights">
                           <CardContent className="p-4">
                            <p className="text-[10px] text-saivie-plum uppercase tracking-wider font-bold mb-1">Pregnancy Patients</p>
                              <div className="flex items-end justify-between">
                                 <p className="text-3xl font-bold" data-testid="stat-pregnancies-month">{dashStats?.pregnancyFollowups ?? '—'}</p>
                              <TrendingUp className="w-4 h-4 text-saivie-teal mb-1" />
                              </div>
                           </CardContent>
                        </Card>
                        <Card className="shadow-sm border-saivie-border cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/clinician/patients/fertility')} data-testid="link-fertility-insights">
                           <CardContent className="p-4">
                              <p className="text-[10px] text-saivie-plum uppercase tracking-wider font-bold mb-1">Fertility Patients</p>
                              <div className="flex items-end justify-between">
                                 <p className="text-2xl font-bold text-saivie-plum" data-testid="stat-fertility-insights">{dashStats?.fertilityActive ?? '—'}</p>
                                 <Dna className="w-4 h-4 text-saivie-teal mb-1" />
                              </div>
                           </CardContent>
                        </Card>
                        <Card className="shadow-sm border-saivie-border cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/clinician/patients/postpartum')} data-testid="link-postpartum-insights">
                           <CardContent className="p-4">
                              <p className="text-[10px] text-saivie-plum uppercase tracking-wider font-bold mb-1">Postpartum Active</p>
                              <div className="flex items-end justify-between">
                                 <p className="text-2xl font-bold text-saivie-plum" data-testid="stat-postpartum-insights">{dashStats?.postpartumActive ?? '—'}</p>
                                 <Activity className="w-4 h-4 text-saivie-plum mb-1" />
                              </div>
                           </CardContent>
                        </Card>
                        <Card className="shadow-sm border-saivie-border">
                           <CardContent className="p-4">
                              <p className="text-[10px] text-saivie-plum uppercase tracking-wider font-bold mb-1">Lab Reports</p>
                              <div className="flex items-end justify-between">
                                 <p className="text-2xl font-bold text-saivie-plum" data-testid="stat-lab-reports">{dashStats?.teamActivity?.labReportsTotal ?? '—'}</p>
                                 <FileText className="w-4 h-4 text-blue-400 mb-1" />
                              </div>
                           </CardContent>
                        </Card>
                     </div>
                  </div>

                  {/* RIGHT COLUMN - INTELLIGENCE SNAPSHOTS */}
                  <div className="space-y-6">

                     <Card className="shadow-none border-saivie-border rounded-lg overflow-hidden" data-testid="panel-up-next">
                       <CardHeader className="py-4 px-4 border-b border-saivie-border flex flex-row items-center justify-between">
                         <div>
                           <CardTitle className="text-sm font-semibold text-saivie-plum">Up next</CardTitle>
                           <p className="text-xs text-saivie-plum mt-1">Appointments in time order</p>
                         </div>
                         <Button variant="ghost" size="sm" className="h-8 text-xs text-saivie-teal" onClick={() => setActiveView('schedule')}>
                           Full schedule <ChevronRight className="ml-1 h-3.5 w-3.5" />
                         </Button>
                       </CardHeader>
                       <CardContent className="p-0">
                         {chronologicalQueue.length === 0 ? (
                           <div className="px-4 py-8 text-center text-sm text-saivie-plum">No appointments in this date range.</div>
                         ) : (
                           <div className="divide-y divide-slate-100">
                             {chronologicalQueue.slice(0, 5).map((patient: any) => (
                               <button
                                 key={`${patient.appointmentId}-${patient.id}`}
                                 type="button"
                                 data-testid={`up-next-patient-${patient.id}`}
                                 className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-saivie-ivory transition-colors"
                                 onClick={() => navigateToPatient(patient)}
                               >
                                 <span className="w-12 shrink-0 text-xs font-semibold text-saivie-plum">{patient.appointmentTime || '--:--'}</span>
                                 <Avatar className="h-8 w-8 shrink-0">
                                   <AvatarFallback className="bg-saivie-surface-muted text-saivie-teal text-[10px] font-semibold">{getInitials(patient.name)}</AvatarFallback>
                                 </Avatar>
                                 <span className="min-w-0 flex-1">
                                   <span className="block text-sm font-medium text-saivie-plum truncate">{patient.name}</span>
                                   <span className="block text-xs text-saivie-plum truncate">{patient.type || 'General appointment'}</span>
                                 </span>
                                 <span className="shrink-0 text-[10px] font-medium text-saivie-plum bg-saivie-sage rounded px-2 py-1 capitalize">{patient.appointmentStatus || 'Scheduled'}</span>
                               </button>
                             ))}
                           </div>
                         )}
                       </CardContent>
                     </Card>

                     {/* RISK ALERTS PANEL */}
                     {riskAlerts.length > 0 && (
                       <Card className="shadow-sm border-rose-200 overflow-hidden" data-testid="panel-risk-alerts">
                         <div className="absolute top-0 left-0 w-1 h-full bg-rose-500" />
                         <CardHeader className="py-3 px-4 border-b border-rose-100 bg-rose-50/40">
                           <CardTitle className="text-sm font-bold text-rose-900 flex items-center justify-between gap-2">
                             <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-rose-600" /> Risk Alerts</span>
                             <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-none text-[10px]">{riskAlerts.length} Patients</Badge>
                           </CardTitle>
                         </CardHeader>
                         <CardContent className="p-0">
                           <div className="divide-y divide-rose-100">
                             {riskAlerts.map((p: any) => (
                               <div
                                 key={p.id}
                                 data-testid={`risk-alert-${p.id}`}
                                 className="p-3 flex items-center justify-between hover:bg-rose-50 cursor-pointer"
                                 onClick={() => setRiskDialogPatient(p)}
                               >
                                 <div className="min-w-0 flex-1">
                                   <p className="text-xs font-semibold text-saivie-plum truncate">{p.name}</p>
                                   <p className="text-[10px] text-saivie-plum truncate">{p.riskScore?.factors?.[0]?.factor || 'Click to view details'}</p>
                                 </div>
                                 <Badge className={`ml-2 shrink-0 text-[10px] border-none ${p.riskScore?.level === 'Critical' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                                   {p.riskScore?.level} · {p.riskScore?.score}
                                 </Badge>
                               </div>
                             ))}
                           </div>
                         </CardContent>
                       </Card>
                     )}

                     {/* SECTION 3 - FERTILITY INTELLIGENCE SNAPSHOT */}
                     <Card className="shadow-sm border-saivie-border overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-saivie-teal"></div>
                        <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/30">
                           <CardTitle className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-saivie-teal" /> Fertility Intelligence
                           </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                           <div className="divide-y divide-slate-100">
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer" onClick={() => navigate('/clinician/patients/fertility')} data-testid="link-fertility-row">
                                 <span className="text-xs font-medium text-saivie-plum">Active Fertility Patients</span>
                                 <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-none" data-testid="stat-fertility-active-badge">{dashStats?.fertilityActive ?? 0} Active</Badge>
                              </div>
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer">
                                 <span className="text-xs font-medium text-saivie-plum">Today's Fertility Appointments</span>
                                 <Badge className="bg-saivie-sage text-saivie-teal hover:bg-saivie-sage border-none">{queuePatients.filter((p: any) => ['fertility', 'ttc', 'iui', 'ivf', 'iui cycle', 'pcos'].some(t => (p.type || '').toLowerCase().includes(t))).length} Today</Badge>
                              </div>
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer">
                                 <span className="text-xs font-medium text-saivie-plum">Pending Lab Tasks</span>
                                 <Badge variant="outline" className="text-saivie-plum">{dashStats?.pendingLabTasks ?? 0} Pending</Badge>
                              </div>
                           </div>
                        </CardContent>
                     </Card>

                     {/* SECTION 4 - PREGNANCY SNAPSHOT */}
                     <Card className="shadow-sm border-saivie-border overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-saivie-rose"></div>
                        <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-blush/30">
                           <CardTitle className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                              <Baby className="w-4 h-4 text-saivie-rose" /> Pregnancy Watch
                           </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                           <div className="divide-y divide-slate-100">
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer" onClick={() => navigate('/clinician/patients/pregnancy')} data-testid="link-pregnancy-row">
                                 <span className="text-xs font-medium text-saivie-plum">Active Pregnancies</span>
                                 <Badge className="bg-saivie-blush text-saivie-plum hover:bg-saivie-blush border-none" data-testid="stat-pregnancy-watch">{dashStats?.pregnancyFollowups ?? 0} Patients</Badge>
                              </div>
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer" onClick={() => navigate('/clinician/patients/high-bp')} data-testid="link-high-bp-row">
                                 <span className="text-xs font-medium text-saivie-plum">High BP Alerts</span>
                                 <div className="flex items-center gap-1 text-xs font-bold text-rose-600"><AlertCircle className="w-3 h-3" /> {dashStats?.clinicInsights?.highBpAlerts ?? 0}</div>
                              </div>
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer">
                                 <span className="text-xs font-medium text-saivie-plum">Today's Pregnancy Visits</span>
                                 <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none">{queuePatients.filter((p: any) => ['pregnancy', 'pregnant', 'antenatal'].some(t => (p.type || '').toLowerCase().includes(t))).length} Today</Badge>
                              </div>
                           </div>
                        </CardContent>
                     </Card>

                     {/* SECTION 5 - POSTPARTUM WATCH */}
                     <Card className="shadow-sm border-saivie-border overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-slate-500"></div>
                        <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
                           <CardTitle className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                              <Users className="w-4 h-4 text-saivie-plum" /> Postpartum Watch
                           </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                           <div className="divide-y divide-slate-100">
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer" onClick={() => navigate('/clinician/patients/postpartum')} data-testid="link-postpartum-row">
                                 <span className="text-xs font-medium text-saivie-plum">Active Postpartum</span>
                                 <Badge className="bg-saivie-sage text-saivie-plum border-none" data-testid="stat-postpartum-watch">{dashStats?.postpartumActive ?? 0} Patients</Badge>
                              </div>
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer" onClick={() => navigate('/clinician/patients/high-risk')} data-testid="link-high-risk-row">
                                 <span className="text-xs font-medium text-saivie-plum">High Risk Flags</span>
                                 <div className="flex items-center gap-1 text-xs font-bold text-rose-600"><Brain className="w-3 h-3" /> {dashStats?.highRiskAlerts ?? 0}</div>
                              </div>
                              <div className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer">
                                 <span className="text-xs font-medium text-saivie-plum">Today's Visits</span>
                                 <Badge variant="outline" className="text-saivie-plum">{dashStats?.teamActivity?.visitsToday ?? 0} Today</Badge>
                              </div>
                           </div>
                        </CardContent>
                     </Card>

                     {/* SECTION - USG REFERRALS */}
                     <Card className="shadow-sm border-saivie-border overflow-hidden">
                        <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
                           <CardTitle className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                              <Activity className="w-4 h-4 text-blue-600" /> USG Referrals
                           </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                           <div className="divide-y divide-slate-100">
                              {(dashStats?.usgReferralPatients || queuePatients.slice(0, 3)).map((p: any, idx: number) => (
                                 <div key={p.id || idx} data-testid={`usg-referral-${p.id || idx}`} className="p-3 flex justify-between items-center hover:bg-saivie-surface-muted cursor-pointer" onClick={() => { const pat = patients.find((pt: any) => pt.id === p.id); if (pat) navigateToPatient(pat); }}>
                                    <div>
                                       <p className="text-xs font-medium text-saivie-plum" data-testid={`text-usg-name-${p.id || idx}`}>{p.name}</p>
                                       <p className="text-[10px] text-saivie-plum">{p.usgType || p.type || 'USG Referral'}</p>
                                    </div>
                                    <Badge variant="outline" className="text-saivie-plum border-saivie-border">Scheduled</Badge>
                                 </div>
                              ))}
                              {(!dashStats?.usgReferralPatients || dashStats.usgReferralPatients.length === 0) && queuePatients.length === 0 && (
                                 <div className="p-4 text-center text-saivie-plum text-xs">No USG referrals today</div>
                              )}
                           </div>
                        </CardContent>
                     </Card>

                     {/* SECTION 6 - CARE TEAM ACTIVITY */}
                     <Card className="shadow-sm border-saivie-border">
                        <CardHeader className="py-3 px-4 border-b border-saivie-border">
                           <CardTitle className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                              <Briefcase className="w-4 h-4 text-blue-600" /> Team Activity
                           </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 space-y-4">
                           <div className="flex items-start gap-3">
                              <div className="w-6 h-6 rounded-full bg-saivie-sage flex items-center justify-center shrink-0 text-[10px] font-bold text-saivie-teal">C</div>
                              <div>
                                 <p className="text-xs font-medium text-saivie-plum">Clinical Notes</p>
                                 <p className="text-[10px] text-saivie-plum" data-testid="stat-clinical-notes">{dashStats?.teamActivity?.clinicalNotes ?? 0} entries today</p>
                              </div>
                           </div>
                           <div className="flex items-start gap-3">
                              <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center shrink-0 text-[10px] font-bold text-emerald-700">N</div>
                              <div>
                                 <p className="text-xs font-medium text-saivie-plum">Nutrition Plans</p>
                                 <p className="text-[10px] text-saivie-plum" data-testid="stat-nutrition-plans">{dashStats?.teamActivity?.nutritionPlans ?? 0} total plans</p>
                              </div>
                           </div>
                           <div className="flex items-start gap-3">
                              <div className="w-6 h-6 rounded-full bg-rose-100 flex items-center justify-center shrink-0 text-[10px] font-bold text-rose-700">L</div>
                              <div>
                                 <p className="text-xs font-medium text-saivie-plum">Lab Reports</p>
                                 <p className="text-[10px] text-saivie-plum" data-testid="stat-lab-reports-team">{dashStats?.teamActivity?.labReportsTotal ?? 0} reports ({dashStats?.teamActivity?.labReportsToday ?? 0} today)</p>
                              </div>
                           </div>
                        </CardContent>
                     </Card>

                  </div>
                </div>

                 </div>
               </details>
             </div>
          </div>
        )}

        {/* SCHEDULE VIEW (NEW) */}
        {activeView === 'schedule' && (
           <div className="flex-1 overflow-y-auto bg-saivie-page p-6 flex flex-col h-full">
              <div className="max-w-7xl mx-auto w-full h-full flex flex-col space-y-6">
                 
                 {/* Header & Sync Control */}
                 <div className="flex items-center justify-between bg-saivie-ivory border border-saivie-border rounded-xl p-4 shadow-sm shrink-0">
                    <div>
                       <h2 className="text-xl font-bold text-saivie-plum flex items-center gap-2">
                          <CalendarIcon className="w-5 h-5 text-blue-600" /> Clinical Schedule
                       </h2>
                       <p className="text-xs text-saivie-plum mt-1">Manage appointments, procedures, and on-call shifts.</p>
                    </div>
                    
                    <div className="flex items-center gap-4">
                       <div className="flex items-center gap-2 px-3 py-1.5 bg-saivie-surface-muted rounded-lg border border-saivie-border">
                          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                          <span className="text-xs font-medium text-saivie-plum">Google Calendar Synced</span>
                       </div>
                       <div className="h-6 w-px bg-saivie-sage"></div>
                       
                       <span className="text-xs text-saivie-plum">Select a date below</span>
                       <Button className="bg-saivie-teal hover:bg-saivie-teal h-9 text-xs">
                          <Plus className="w-4 h-4 mr-2" /> New Event
                       </Button>
                    </div>
                 </div>

                 {/* Capacity / Slot View Overlay */}
                 <div className="bg-saivie-ivory border border-saivie-border rounded-xl p-4 shadow-sm mb-2">
                    <div className="flex items-center justify-between mb-4">
                       <h3 className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                          <Users className="w-4 h-4 text-blue-600" /> Slot Capacity & Planning
                       </h3>
                       <div className="flex gap-2">
                          <Badge variant="outline" className="bg-saivie-surface-muted text-saivie-plum">Total Planned: 24</Badge>
                          <Badge variant="outline" className="bg-blue-50 text-blue-600">Utilization: 85%</Badge>
                       </div>
                    </div>
                    
                    <div className="grid grid-cols-6 gap-2 text-center text-xs">
                       <div className="col-span-1 bg-saivie-surface-muted p-2 rounded font-medium text-saivie-plum flex items-center justify-center">Time Slot</div>
                       <div className="col-span-1 bg-blue-50/50 p-2 rounded font-bold text-saivie-plum">Main Clinic</div>
                       <div className="col-span-1 bg-saivie-surface-muted/50 p-2 rounded font-bold text-saivie-plum">North Wing</div>
                       <div className="col-span-1 bg-emerald-50/50 p-2 rounded font-bold text-saivie-plum">South Center</div>
                       <div className="col-span-1 bg-amber-50/50 p-2 rounded font-bold text-saivie-plum">East Side</div>
                       <div className="col-span-1 bg-saivie-sage p-2 rounded font-bold text-saivie-plum">Total</div>

                       {/* Slot Rows */}
                       <div className="col-span-1 p-2 text-saivie-plum font-medium">09:00 - 10:00</div>
                       <div className="col-span-1 p-2 bg-blue-50/20 text-blue-700 font-bold">5</div>
                       <div className="col-span-1 p-2 bg-saivie-surface-muted/20 text-saivie-teal font-bold">2</div>
                       <div className="col-span-1 p-2 bg-emerald-50/20 text-emerald-700 font-bold">3</div>
                       <div className="col-span-1 p-2 bg-amber-50/20 text-amber-700 font-bold">1</div>
                       <div className="col-span-1 p-2 font-bold bg-saivie-surface-muted">11</div>

                       <div className="col-span-1 p-2 text-saivie-plum font-medium">10:00 - 11:00</div>
                       <div className="col-span-1 p-2 bg-blue-50/20 text-blue-700 font-bold">4</div>
                       <div className="col-span-1 p-2 bg-saivie-surface-muted/20 text-saivie-teal font-bold">3</div>
                       <div className="col-span-1 p-2 bg-emerald-50/20 text-emerald-700 font-bold">2</div>
                       <div className="col-span-1 p-2 bg-amber-50/20 text-amber-700 font-bold">0</div>
                       <div className="col-span-1 p-2 font-bold bg-saivie-surface-muted">9</div>

                       <div className="col-span-1 p-2 text-saivie-plum font-medium">11:00 - 12:00</div>
                       <div className="col-span-1 p-2 bg-blue-50/20 text-blue-700 font-bold">3</div>
                       <div className="col-span-1 p-2 bg-saivie-surface-muted/20 text-saivie-teal font-bold">0</div>
                       <div className="col-span-1 p-2 bg-emerald-50/20 text-emerald-700 font-bold">1</div>
                       <div className="col-span-1 p-2 bg-amber-50/20 text-amber-700 font-bold">0</div>
                       <div className="col-span-1 p-2 font-bold bg-saivie-surface-muted">4</div>
                    </div>
                 </div>

                 {/* Resource & Staff Booking (NEW) */}
                 <div className="bg-saivie-surface-muted border border-saivie-border rounded-xl p-4 shadow-sm mb-2">
                    <div className="flex items-center justify-between mb-3">
                       <h3 className="text-sm font-bold text-saivie-plum flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-saivie-teal" /> Resource & Staff Booking
                       </h3>
                       <Button size="sm" variant="outline" className="h-7 text-xs bg-saivie-ivory text-saivie-plum hover:text-saivie-teal border-saivie-border" onClick={() => { setActiveSettingsTab('network'); setActiveView('settings'); }}>
                          Care network
                       </Button>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                       {[
                         { label: "Schedule OT", icon: Activity, tone: "bg-red-50 text-red-600", action: "Plan surgery" },
                         { label: "Pediatrician", icon: Baby, tone: "bg-blue-50 text-blue-600", action: "Assign" },
                         { label: "Anesthetist", icon: Syringe, tone: "bg-saivie-surface-muted text-saivie-teal", action: "Assign" },
                       ].map((resource) => (
                         <Card key={resource.label} className="border-saivie-border shadow-sm bg-saivie-ivory hover:border-saivie-border transition-colors group col-span-1">
                           <CardContent className="p-3 text-center">
                             <div className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto mb-2 ${resource.tone}`}>
                               <resource.icon className="w-4 h-4" />
                             </div>
                             <p className="text-xs font-bold text-saivie-plum mb-0.5">{resource.label}</p>
                             <p className="text-[10px] text-saivie-plum">Availability unconfirmed</p>
                             <SurgeryPlanningButton>
                               <Button size="sm" className="w-full h-6 text-[10px] mt-2 bg-saivie-sage text-saivie-plum hover:bg-saivie-teal hover:text-white border-none shadow-none">{resource.action}</Button>
                             </SurgeryPlanningButton>
                           </CardContent>
                         </Card>
                       ))}

                       {/* Lactation */}
                       <Card className="border-saivie-border shadow-sm bg-saivie-ivory hover:border-saivie-border transition-colors cursor-pointer group col-span-1">
                          <CardContent className="p-3 text-center">
                             <div className="w-8 h-8 rounded-full bg-saivie-surface-blush text-saivie-plum flex items-center justify-center mx-auto mb-2 group-hover:bg-saivie-blush transition-colors">
                                <Heart className="w-4 h-4" />
                             </div>
                             <p className="text-xs font-bold text-saivie-plum mb-0.5">Lactation</p>
                             <p className="text-[10px] text-emerald-600 font-medium flex items-center justify-center gap-1">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div> Available
                             </p>
                             <Button size="sm" className="w-full h-6 text-[10px] mt-2 bg-saivie-sage text-saivie-plum hover:bg-saivie-rose hover:text-white border-none shadow-none">Book</Button>
                          </CardContent>
                       </Card>

                       {[
                         { label: "Assistant", icon: Users, tone: "bg-saivie-surface-muted text-saivie-teal" },
                         { label: "Nursing Home", icon: Briefcase, tone: "bg-saivie-sage text-saivie-plum" },
                       ].map((resource) => (
                         <Card key={resource.label} className="border-saivie-border shadow-sm bg-saivie-ivory hover:border-saivie-border transition-colors group col-span-1">
                           <CardContent className="p-3 text-center">
                             <div className={`w-8 h-8 rounded-full flex items-center justify-center mx-auto mb-2 ${resource.tone}`}>
                               <resource.icon className="w-4 h-4" />
                             </div>
                             <p className="text-xs font-bold text-saivie-plum mb-0.5">{resource.label}</p>
                             <p className="text-[10px] text-saivie-plum">Availability unconfirmed</p>
                             <SurgeryPlanningButton>
                               <Button size="sm" className="w-full h-6 text-[10px] mt-2 bg-saivie-sage text-saivie-plum hover:bg-saivie-teal hover:text-white border-none shadow-none">Assign</Button>
                             </SurgeryPlanningButton>
                           </CardContent>
                         </Card>
                       ))}
                    </div>
                 </div>

                 {/* Calendar Grid */}
                 <AppointmentCalendar
                    date={queueDateFrom}
                    onDate={(date) => { setQueueDateFrom(date); setQueueDateTo(date); }}
                    appointments={appointments}
                    patients={patients}
                    onOpenPatient={(id) => { const patient = patients.find((item: any) => item.id === id); if (patient) navigateToPatient(patient); }}
                    isLoading={appointmentsQuery.isLoading}
                    error={appointmentsQuery.error}
                 />
              </div>
           </div>
        )}

        {/* ANALYTICS VIEW (NEW) */}
        {activeView === 'analytics' && (
          <div className="flex-1 overflow-y-auto p-6 bg-saivie-page">
             <div className="max-w-7xl mx-auto space-y-6">
                
                {/* Header */}
                <div className="flex items-center justify-between">
                   <div>
                      <h2 className="text-2xl font-bold text-saivie-plum font-serif">Analytics Intelligence</h2>
                      <p className="text-saivie-plum mt-1">Improving women's health outcomes at scale through data.</p>
                   </div>
                   <div className="flex items-center gap-3">
                      <Select defaultValue="3m">
                         <SelectTrigger className="w-[140px] bg-saivie-ivory border-saivie-border">
                            <SelectValue placeholder="Time Range" />
                         </SelectTrigger>
                         <SelectContent>
                            <SelectItem value="1m">This Month</SelectItem>
                            <SelectItem value="3m">Last 3 Months</SelectItem>
                            <SelectItem value="1y">Last Year</SelectItem>
                         </SelectContent>
                      </Select>
                      <Button variant="outline" className="bg-saivie-ivory border-saivie-border text-saivie-plum">
                         <Download className="w-4 h-4 mr-2" /> Export Report
                      </Button>
                   </div>
                </div>

                {/* Tabs */}
                <Tabs defaultValue="fertility" className="w-full space-y-6">
                   <TabsList className="bg-saivie-ivory border border-saivie-border p-1 h-12 rounded-xl w-full justify-start gap-2 shadow-sm">
                      <TabsTrigger value="fertility" className="data-[state=active]:bg-saivie-surface-muted data-[state=active]:text-saivie-teal rounded-lg h-9 px-4 text-saivie-plum">
                         🧬 Fertility
                      </TabsTrigger>
                      <TabsTrigger value="pregnancy" className="data-[state=active]:bg-saivie-surface-blush data-[state=active]:text-saivie-rose rounded-lg h-9 px-4 text-saivie-plum">
                         🤰 Pregnancy Care
                      </TabsTrigger>
                      <TabsTrigger value="postpartum" className="data-[state=active]:bg-saivie-surface-muted data-[state=active]:text-saivie-teal rounded-lg h-9 px-4 text-saivie-plum">
                         🧑‍🍼 Postpartum
                      </TabsTrigger>
                      <TabsTrigger value="pcos" className="data-[state=active]:bg-emerald-50 data-[state=active]:text-emerald-700 rounded-lg h-9 px-4 text-saivie-plum">
                         🌿 PCOS & Hormone
                      </TabsTrigger>
                      <TabsTrigger value="clinic" className="data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 rounded-lg h-9 px-4 text-saivie-plum">
                         👩‍⚕️ Clinic Performance
                      </TabsTrigger>
                   </TabsList>

                   {/* 1. FERTILITY ANALYTICS */}
                   <TabsContent value="fertility" className="space-y-6">
                      {/* Key Metrics Row */}
                      <div className="grid grid-cols-4 gap-4">
                         <Card className="shadow-sm border-saivie-border">
                            <CardContent className="p-4">
                               <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider mb-1">Active Patients</p>
                               <p className="text-2xl font-bold text-saivie-plum">58</p>
                               <div className="flex items-center gap-1 mt-2 text-xs font-medium text-emerald-600">
                                  <TrendingUp className="w-3 h-3" /> +12% this month
                               </div>
                            </CardContent>
                         </Card>
                         <Card className="shadow-sm border-saivie-border">
                            <CardContent className="p-4">
                               <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider mb-1">Ovulation Success</p>
                               <p className="text-2xl font-bold text-saivie-plum">87%</p>
                               <div className="flex items-center gap-1 mt-2 text-xs font-medium text-emerald-600">
                                  <CheckCircle2 className="w-3 h-3" /> Target Met (&gt;85%)
                               </div>
                            </CardContent>
                         </Card>
                         <Card className="shadow-sm border-saivie-border">
                            <CardContent className="p-4">
                               <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider mb-1">Avg Follicle Size</p>
                               <p className="text-2xl font-bold text-saivie-plum">19.2 mm</p>
                               <div className="flex items-center gap-1 mt-2 text-xs font-medium text-saivie-plum">
                                  At trigger time
                               </div>
                            </CardContent>
                         </Card>
                         <Card className="shadow-sm border-saivie-border">
                            <CardContent className="p-4">
                               <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider mb-1">Pregnancy Rate / Cycle</p>
                               <p className="text-2xl font-bold text-saivie-plum">24%</p>
                               <div className="flex items-center gap-1 mt-2 text-xs font-medium text-emerald-600">
                                  <TrendingUp className="w-3 h-3" /> Top 10% benchmark
                               </div>
                            </CardContent>
                         </Card>
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                         <Card className="shadow-sm border-saivie-border">
                            <CardHeader>
                               <CardTitle className="text-base font-bold text-saivie-plum">Conception Trends</CardTitle>
                            </CardHeader>
                            <CardContent>
                               <div className="h-[300px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                     <AreaChart data={fertilityAnalyticsData}>
                                        <defs>
                                           <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                                              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                                              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                                           </linearGradient>
                                           <linearGradient id="colorPreg" x1="0" y1="0" x2="0" y2="1">
                                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                                              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                           </linearGradient>
                                        </defs>
                                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <Tooltip />
                                        <Area type="monotone" dataKey="active" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorActive)" name="Active Cycles" />
                                        <Area type="monotone" dataKey="pregnancies" stroke="#10b981" fillOpacity={1} fill="url(#colorPreg)" name="Pregnancies" />
                                     </AreaChart>
                                  </ResponsiveContainer>
                               </div>
                            </CardContent>
                         </Card>

                         <Card className="shadow-sm border-saivie-border">
                            <CardHeader>
                               <CardTitle className="text-base font-bold text-saivie-plum">Follicle Size at Trigger</CardTitle>
                            </CardHeader>
                            <CardContent>
                               <div className="h-[300px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                     <BarChart data={follicleSizeDistribution}>
                                        <XAxis dataKey="size" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <Tooltip cursor={{fill: '#f1f5f9'}} />
                                        <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name="Patients" />
                                     </BarChart>
                                  </ResponsiveContainer>
                               </div>
                            </CardContent>
                         </Card>
                      </div>

                      {/* Probability Intelligence */}
                      <Card className="bg-saivie-plum text-white border-none shadow-md overflow-hidden relative">
                         <div className="absolute top-0 right-0 p-32 bg-saivie-teal/20 rounded-full blur-3xl -mr-16 -mt-16"></div>
                         <CardHeader>
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                               <Sparkles className="w-4 h-4 text-yellow-400" /> Probability Intelligence
                            </CardTitle>
                         </CardHeader>
                         <CardContent>
                            <div className="grid grid-cols-3 gap-8">
                               <div>
                                  <p className="text-saivie-ivory text-xs uppercase tracking-wider mb-2">Cycle Timing Misses</p>
                                  <p className="text-3xl font-bold text-white">12%</p>
                                  <p className="text-saivie-ivory text-xs mt-1">Patients missed ovulation window</p>
                                  <div className="w-full bg-saivie-plum h-1.5 rounded-full mt-3 overflow-hidden">
                                     <div className="bg-rose-500 h-full w-[12%] rounded-full"></div>
                                  </div>
                               </div>
                               <div>
                                  <p className="text-saivie-ivory text-xs uppercase tracking-wider mb-2">Low Probability Cohort</p>
                                  <p className="text-3xl font-bold text-white">8</p>
                                  <p className="text-saivie-ivory text-xs mt-1">Patients &lt;15% prob for 3+ cycles</p>
                                  <Button size="sm" variant="secondary" className="mt-3 h-7 text-xs w-full">Review Protocols</Button>
                               </div>
                               <div>
                                  <p className="text-saivie-ivory text-xs uppercase tracking-wider mb-2">Success Prediction</p>
                                  <p className="text-3xl font-bold text-emerald-400">92%</p>
                                  <p className="text-saivie-ivory text-xs mt-1">Accuracy of outcome models</p>
                               </div>
                            </div>
                         </CardContent>
                      </Card>
                   </TabsContent>

                   {/* 2. PREGNANCY ANALYTICS */}
                   <TabsContent value="pregnancy" className="space-y-6">
                      <div className="grid grid-cols-3 gap-6">
                         <Card className="shadow-sm border-saivie-border col-span-2">
                            <CardHeader>
                               <CardTitle className="text-base font-bold text-saivie-plum">Risk Monitoring Trends</CardTitle>
                            </CardHeader>
                            <CardContent>
                               <div className="h-[300px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                     <LineChart data={pregnancyRiskData}>
                                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <Tooltip />
                                        <Line type="monotone" dataKey="anemia" stroke="#f43f5e" strokeWidth={2} dot={{r: 4}} name="Anemia Cases" />
                                        <Line type="monotone" dataKey="gdm" stroke="#f59e0b" strokeWidth={2} dot={{r: 4}} name="GDM Cases" />
                                        <Line type="monotone" dataKey="hypertension" stroke="#6366f1" strokeWidth={2} dot={{r: 4}} name="High BP" />
                                     </LineChart>
                                  </ResponsiveContainer>
                               </div>
                            </CardContent>
                         </Card>
                         
                         <Card className="shadow-sm border-saivie-border col-span-1">
                            <CardHeader>
                               <CardTitle className="text-base font-bold text-saivie-plum">Compliance & Outcomes</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                               <div>
                                  <div className="flex justify-between text-sm mb-1">
                                     <span className="text-saivie-plum">Scan Completion Rate</span>
                                     <span className="font-bold text-saivie-plum">94%</span>
                                  </div>
                                  <div className="w-full bg-saivie-sage h-2 rounded-full overflow-hidden">
                                     <div className="bg-emerald-500 h-full w-[94%] rounded-full"></div>
                                  </div>
                               </div>
                               <div>
                                  <div className="flex justify-between text-sm mb-1">
                                     <span className="text-saivie-plum">Lab Completion Rate</span>
                                     <span className="font-bold text-saivie-plum">88%</span>
                                  </div>
                                  <div className="w-full bg-saivie-sage h-2 rounded-full overflow-hidden">
                                     <div className="bg-blue-500 h-full w-[88%] rounded-full"></div>
                                  </div>
                               </div>
                               <div>
                                  <div className="flex justify-between text-sm mb-1">
                                     <span className="text-saivie-plum">Follow-up Adherence</span>
                                     <span className="font-bold text-saivie-plum">91%</span>
                                  </div>
                                  <div className="w-full bg-saivie-sage h-2 rounded-full overflow-hidden">
                                     <div className="bg-saivie-teal h-full w-[91%] rounded-full"></div>
                                  </div>
                               </div>
                               
                               <div className="pt-4 border-t border-saivie-border">
                                  <p className="text-xs font-bold text-saivie-plum mb-2">Outcome Metrics (YTD)</p>
                                  <div className="grid grid-cols-2 gap-4">
                                     <div className="bg-saivie-surface-muted p-2 rounded border border-saivie-border">
                                        <p className="text-[10px] text-saivie-plum">C-Section Rate</p>
                                        <p className="text-lg font-bold text-saivie-plum">28%</p>
                                     </div>
                                     <div className="bg-saivie-surface-muted p-2 rounded border border-saivie-border">
                                        <p className="text-[10px] text-saivie-plum">Avg Birth Weight</p>
                                        <p className="text-lg font-bold text-saivie-plum">3.1kg</p>
                                     </div>
                                  </div>
                               </div>
                            </CardContent>
                         </Card>
                      </div>
                   </TabsContent>

                   {/* 3. POSTPARTUM ANALYTICS */}
                   <TabsContent value="postpartum" className="space-y-6">
                      <div className="grid grid-cols-3 gap-6">
                          <Card className="shadow-sm border-saivie-border col-span-2">
                            <CardHeader>
                               <CardTitle className="text-base font-bold text-saivie-plum">Mental & Physical Recovery</CardTitle>
                               <p className="text-xs text-saivie-plum">Tracking EPDS scores and physical recovery index over 12 weeks</p>
                            </CardHeader>
                            <CardContent>
                               <div className="h-[300px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                     <ComposedChart data={postpartumScoreData}>
                                        <XAxis dataKey="week" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} label={{ value: 'Weeks Postpartum', position: 'insideBottom', offset: -5, fontSize: 10 }} />
                                        <YAxis yAxisId="left" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} label={{ value: 'Physical Score', angle: -90, position: 'insideLeft', fontSize: 10 }} />
                                        <YAxis yAxisId="right" orientation="right" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} label={{ value: 'EPDS Score', angle: 90, position: 'insideRight', fontSize: 10 }} />
                                        <Tooltip />
                                        <Area yAxisId="left" type="monotone" dataKey="physical" fill="#e0e7ff" stroke="#6366f1" name="Physical Recovery" />
                                        <Line yAxisId="right" type="monotone" dataKey="epds" stroke="#ec4899" strokeWidth={2} name="EPDS (Depression)" />
                                        <ReferenceLine yAxisId="right" y={10} stroke="red" strokeDasharray="3 3" label={{ value: "Risk Threshold", position: 'insideTopRight', fontSize: 10, fill: 'red' }} />
                                     </ComposedChart>
                                  </ResponsiveContainer>
                               </div>
                            </CardContent>
                         </Card>

                         <Card className="shadow-sm border-saivie-border bg-saivie-surface-muted border-saivie-border">
                            <CardContent className="p-6 space-y-6">
                               <div className="flex items-center gap-3 mb-4">
                                  <div className="p-3 bg-saivie-ivory rounded-full shadow-sm">
                                     <Heart className="w-6 h-6 text-saivie-rose" />
                                  </div>
                                  <div>
                                     <h3 className="font-bold text-saivie-plum">Lactation Success</h3>
                                     <p className="text-xs text-saivie-teal">Feeding difficulty resolution</p>
                                  </div>
                               </div>

                               <div className="space-y-4">
                                  <div>
                                     <p className="text-xs font-medium text-saivie-plum mb-1">Difficulty at Week 2</p>
                                     <p className="text-3xl font-bold text-saivie-plum">32%</p>
                                     <p className="text-xs text-saivie-teal">Of mothers reported issues</p>
                                  </div>
                                  <div>
                                     <p className="text-xs font-medium text-saivie-plum mb-1">Resolved after Consult</p>
                                     <p className="text-3xl font-bold text-emerald-600">85%</p>
                                     <p className="text-xs text-saivie-teal">Improvement rate</p>
                                  </div>
                               </div>
                               
                               <Button className="w-full bg-saivie-teal hover:bg-saivie-teal text-white shadow-sm mt-4">
                                  View Lactation Logs
                               </Button>
                            </CardContent>
                         </Card>
                      </div>
                   </TabsContent>

                   {/* 4. PCOS & HORMONE HEALTH */}
                   <TabsContent value="pcos" className="space-y-6">
                      <div className="grid grid-cols-2 gap-6">
                         <Card className="shadow-sm border-saivie-border">
                            <CardHeader>
                               <CardTitle className="text-base font-bold text-saivie-plum">Symptom Reduction Trends</CardTitle>
                            </CardHeader>
                            <CardContent>
                               <div className="h-[300px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                     <BarChart data={pcosSymptomData}>
                                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <Tooltip cursor={{fill: '#f1f5f9'}} />
                                        <Bar dataKey="acne" stackId="a" fill="#f472b6" name="Acne Score" />
                                        <Bar dataKey="hirsutism" stackId="a" fill="#c084fc" name="Hirsutism Score" />
                                     </BarChart>
                                  </ResponsiveContainer>
                               </div>
                            </CardContent>
                         </Card>

                         <Card className="shadow-sm border-saivie-border">
                            <CardHeader>
                               <CardTitle className="text-base font-bold text-saivie-plum">Metabolic Health Impact</CardTitle>
                            </CardHeader>
                            <CardContent>
                               <div className="h-[300px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                     <LineChart data={pcosSymptomData}>
                                        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <YAxis domain={[65, 80]} stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <Tooltip />
                                        <Line type="monotone" dataKey="weight" stroke="#10b981" strokeWidth={3} name="Avg Weight (kg)" />
                                     </LineChart>
                                  </ResponsiveContainer>
                               </div>
                            </CardContent>
                         </Card>
                      </div>
                   </TabsContent>
                   
                   {/* 5. CLINIC PERFORMANCE */}
                   <TabsContent value="clinic" className="space-y-6">
                       <Card className="shadow-sm border-saivie-border">
                          <CardHeader>
                             <CardTitle className="text-base font-bold text-saivie-plum">Multidisciplinary Care Impact</CardTitle>
                          </CardHeader>
                          <CardContent>
                             <div className="grid grid-cols-3 gap-6 text-center">
                                <div className="p-4 bg-saivie-surface-muted rounded-xl">
                                   <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3 text-emerald-600">
                                      <Users className="w-6 h-6" />
                                   </div>
                                   <p className="text-sm font-bold text-saivie-plum">Nutrition Consults</p>
                                   <p className="text-2xl font-bold text-emerald-600 mt-1">+22%</p>
                                   <p className="text-xs text-saivie-plum mt-1">Pregnancy rate improvement</p>
                                </div>
                                <div className="p-4 bg-saivie-surface-muted rounded-xl">
                                   <div className="w-12 h-12 rounded-full bg-saivie-sage flex items-center justify-center mx-auto mb-3 text-saivie-teal">
                                      <Brain className="w-6 h-6" />
                                   </div>
                                   <p className="text-sm font-bold text-saivie-plum">Psych Support</p>
                                   <p className="text-2xl font-bold text-saivie-teal mt-1">4.5/5</p>
                                   <p className="text-xs text-saivie-plum mt-1">Mood improvement score</p>
                                </div>
                                <div className="p-4 bg-saivie-surface-muted rounded-xl">
                                   <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-3 text-blue-600">
                                      <Activity className="w-6 h-6" />
                                   </div>
                                   <p className="text-sm font-bold text-saivie-plum">Trainer Involvement</p>
                                   <p className="text-2xl font-bold text-blue-600 mt-1">-3.5kg</p>
                                   <p className="text-xs text-saivie-plum mt-1">Better weight outcomes</p>
                                </div>
                             </div>
                          </CardContent>
                       </Card>
                   </TabsContent>
                </Tabs>
             </div>
          </div>
        )}

        {/* REVENUE VIEW (NEW) */}
        {activeView === 'revenue' && (
          <div className="flex-1 overflow-y-auto p-6 bg-saivie-page">
             <div className="max-w-7xl mx-auto space-y-6">
                
                {/* Header */}
                <div className="flex items-center justify-between">
                   <div>
                      <h2 className="text-2xl font-bold text-saivie-plum font-serif">Financial Overview</h2>
                      <p className="text-saivie-plum mt-1">Track clinic revenue, consultation fees, and procedure billing.</p>
                   </div>
                   <div className="flex items-center gap-3">
                      <Select defaultValue="this_month">
                         <SelectTrigger className="w-[180px] bg-saivie-ivory border-saivie-border">
                            <SelectValue placeholder="Period" />
                         </SelectTrigger>
                         <SelectContent>
                            <SelectItem value="this_month">This Month</SelectItem>
                            <SelectItem value="last_month">Last Month</SelectItem>
                            <SelectItem value="ytd">Year to Date</SelectItem>
                         </SelectContent>
                      </Select>
                      <Button variant="outline" className="bg-saivie-ivory border-saivie-border text-saivie-plum">
                         <Download className="w-4 h-4 mr-2" /> Download Report
                      </Button>
                   </div>
                </div>

                {/* Key Metrics */}
                <div className="grid grid-cols-4 gap-4">
                   <Card className="shadow-sm border-saivie-border">
                      <CardContent className="p-4">
                         <div className="flex items-center justify-between mb-2">
                            <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider">Total Revenue</p>
                            <div className="p-1.5 bg-green-50 rounded-md text-green-600">
                               <CreditCard className="w-4 h-4" />
                            </div>
                         </div>
                         <p className="text-2xl font-bold text-saivie-plum">{inr(billingStats.total)}</p>
                         <p className="text-xs text-saivie-plum mt-2">{invoices.length} invoices</p>
                      </CardContent>
                   </Card>
                   
                   <Card className="shadow-sm border-saivie-border">
                      <CardContent className="p-4">
                         <div className="flex items-center justify-between mb-2">
                            <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider">Collected</p>
                            <div className="p-1.5 bg-blue-50 rounded-md text-blue-600">
                               <Users className="w-4 h-4" />
                            </div>
                         </div>
                         <p className="text-2xl font-bold text-saivie-plum">{inr(billingStats.paid)}</p>
                         <p className="text-xs text-saivie-plum mt-2">{billingStats.paidCount} paid invoices</p>
                      </CardContent>
                   </Card>

                   <Card className="shadow-sm border-saivie-border">
                      <CardContent className="p-4">
                         <div className="flex items-center justify-between mb-2">
                            <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider">Discounts given</p>
                            <div className="p-1.5 bg-saivie-surface-muted rounded-md text-saivie-teal">
                               <Dna className="w-4 h-4" />
                            </div>
                         </div>
                         <p className="text-2xl font-bold text-saivie-plum">{inr(billingStats.discount)}</p>
                         <p className="text-xs text-saivie-plum mt-2">Across all invoices</p>
                      </CardContent>
                   </Card>

                   <Card className="shadow-sm border-saivie-border">
                      <CardContent className="p-4">
                         <div className="flex items-center justify-between mb-2">
                            <p className="text-xs text-saivie-plum uppercase font-bold tracking-wider">Pending payments</p>
                            <div className="p-1.5 bg-amber-50 rounded-md text-amber-600">
                               <AlertCircle className="w-4 h-4" />
                            </div>
                         </div>
                         <p className="text-2xl font-bold text-saivie-plum">{inr(billingStats.pending)}</p>
                         <p className="text-xs text-saivie-plum mt-2">{billingStats.pendingCount} invoices awaiting payment</p>
                      </CardContent>
                   </Card>
                </div>

                <div className="grid grid-cols-3 gap-6">
                   {/* Revenue Breakdown Chart */}
                   <Card className="col-span-2 shadow-sm border-saivie-border">
                      <CardHeader>
                         <CardTitle className="text-base font-bold text-saivie-plum">Revenue Trend (6 Months)</CardTitle>
                      </CardHeader>
                      <CardContent>
                         <div className="h-[300px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                               <BarChart data={billingStats.monthly}>
                                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `₹${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`} />
                                  <Tooltip cursor={{fill: '#f1f5f9'}} formatter={(value) => [inr(Number(value)), 'Revenue']} />
                                  <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Revenue" />
                               </BarChart>
                            </ResponsiveContainer>
                         </div>
                      </CardContent>
                   </Card>

                   {/* Recent Transactions */}
                   <Card className="col-span-1 shadow-sm border-saivie-border">
                      <CardHeader className="flex flex-row items-center justify-between">
                         <CardTitle className="text-base font-bold text-saivie-plum">Recent Transactions</CardTitle>
                         <Button variant="ghost" size="sm" className="h-8 text-xs text-blue-600">View All</Button>
                      </CardHeader>
                      <CardContent className="p-0">
                         <div className="divide-y divide-slate-100">
                            {(invoices.length > 0 ? invoices.slice(0, 5).map((inv: any) => ({
                               patient: inv.patientName || 'Patient',
                               service: (inv.items as any)?.[0]?.name || 'Service',
                               amount: `₹${Number(inv.total || 0).toLocaleString('en-IN')}`,
                               status: inv.paymentStatus === 'paid' ? 'Paid' : 'Pending',
                               date: inv.date || 'Recent',
                            })) : []).map((tx: any, i: number) => (
                               <div key={i} data-testid={`billing-transaction-${i}`} className="p-4 hover:bg-saivie-surface-muted transition-colors">
                                  <div className="flex justify-between items-start mb-1">
                                     <p className="text-sm font-bold text-saivie-plum" data-testid={`text-billing-patient-${i}`}>{tx.patient}</p>
                                     <p className="text-sm font-bold text-saivie-plum">{tx.amount}</p>
                                  </div>
                                  <div className="flex justify-between items-center">
                                     <p className="text-xs text-saivie-plum">{tx.service}</p>
                                     <Badge variant="outline" className={`text-[10px] ${tx.status === 'Paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                                        {tx.status}
                                     </Badge>
                                  </div>
                               </div>
                            ))}
                         </div>
                      </CardContent>
                   </Card>
                </div>
             </div>
          </div>
        )}

        {/* SETTINGS VIEW (NEW) */}
        {activeView === 'settings' && (
          <div className="flex-1 overflow-y-auto p-6 bg-saivie-page">
             <div className="max-w-4xl mx-auto space-y-6">
                
                {/* Header */}
                <div>
                   <h2 className="text-2xl font-bold text-saivie-plum font-serif">Profile & Settings</h2>
                   <p className="text-saivie-plum mt-1">Manage your account preferences and clinic configuration.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   {/* Sidebar Settings Nav */}
                   <Card className="h-fit shadow-sm border-saivie-border">
                      <CardContent className="p-2">
                         <nav className="space-y-1">
                            <Button 
                               variant="ghost" 
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'profile' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('profile')}
                            >
                               <Users className="w-4 h-4 mr-3" /> Profile Details
                            </Button>
                            <Button
                               variant="ghost"
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'notifications' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('notifications')}
                            >
                               <Bell className="w-4 h-4 mr-3" /> Notifications
                            </Button>
                            <Button 
                               variant="ghost" 
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'availability' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('availability')}
                            >
                               <Briefcase className="w-4 h-4 mr-3" /> Clinic Availability
                            </Button>
                            <Button 
                               variant="ghost" 
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'network' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('network')}
                            >
                               <Users className="w-4 h-4 mr-3" /> My Care Network
                            </Button>
                            <Button 
                               variant="ghost" 
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'medicine-catalog' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('medicine-catalog')}
                            >
                               <Pill className="w-4 h-4 mr-3" /> Medicine Catalog
                            </Button>
                            <Button
                               variant="ghost"
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'vaccination-schedules' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('vaccination-schedules')}
                            >
                               <Syringe className="w-4 h-4 mr-3" /> Vaccination Rules
                            </Button>
                            <Button
                               variant="ghost"
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'pregnancy-investigation-sop' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('pregnancy-investigation-sop')}
                               data-testid="button-pregnancy-investigation-sop-settings"
                            >
                               <Microscope className="w-4 h-4 mr-3" /> Pregnancy Investigation SOP
                            </Button>
                            <Button
                               variant="ghost"
                               className={`w-full justify-start font-medium ${activeSettingsTab === 'termination-medicine-sop' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum hover:text-saivie-plum'}`}
                               onClick={() => setActiveSettingsTab('termination-medicine-sop')}
                               data-testid="button-termination-medicine-sop-settings"
                            >
                               <Pill className="w-4 h-4 mr-3" /> Termination Medicine SOP
                            </Button>
                            <Button variant="ghost" className={`w-full justify-start ${activeSettingsTab === 'reception-access' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum'}`} onClick={() => setActiveSettingsTab('reception-access')} data-testid="button-reception-access-settings">
                               <Users className="w-4 h-4 mr-3" /> Receptionist permissions
                            </Button>
                            <Button variant="ghost" className={`w-full justify-start ${activeSettingsTab === 'video-calls' ? 'bg-saivie-sage text-saivie-plum' : 'text-saivie-plum'}`} onClick={() => setActiveSettingsTab('video-calls')}>
                               <Video className="w-4 h-4 mr-3" /> Video consultations
                            </Button>
                            <Button variant="ghost" className="w-full justify-start text-saivie-plum hover:text-saivie-plum">
                               <Settings className="w-4 h-4 mr-3" /> System Preferences
                            </Button>
                         </nav>
                      </CardContent>
                   </Card>

                   {/* Settings Content */}
                   <div className="md:col-span-2 space-y-6">
                      {activeSettingsTab === 'reception-access' && <ReceptionAccessSettings />}
                      {activeSettingsTab === 'video-calls' && (
                        <Card className="shadow-sm border-saivie-border">
                          <CardHeader>
                            <CardTitle className="text-base font-bold text-saivie-plum">Amazon Chime video consultations</CardTitle>
                            <p className="text-sm text-muted-foreground">Calls run inside Saivie. No personal video account is required. Start the call from an appointment and admit the patient after they request to join.</p>
                          </CardHeader>
                        </Card>
                      )}
                      
                      {activeSettingsTab === 'profile' && (
                          <>
                            {/* Personal Info Card */}
                            <Card className="shadow-sm border-saivie-border">
                                <CardHeader>
                                    <CardTitle className="text-base font-bold text-saivie-plum">Personal Information</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex items-center gap-4 mb-4">
                                    <Avatar className="h-16 w-16 border-2 border-white shadow-md">
                                        <AvatarFallback className="bg-saivie-plum text-white text-xl">DR</AvatarFallback>
                                    </Avatar>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="firstName">First Name</Label>
                                        <Input id="firstName" value={providerName.split(' ').slice(0, -1).join(' ')} readOnly />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="lastName">Last Name</Label>
                                        <Input id="lastName" value={providerName.split(' ').pop() || ''} readOnly />
                                    </div>
                                    </div>

                                    <div className="space-y-2">
                                    <Label htmlFor="specialty">Specialty</Label>
                                    <Input id="specialty" value={providerSpecialty} readOnly />
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Qualification & Registration Card */}
                            <Card className="shadow-sm border-saivie-border">
                                <CardHeader>
                                    <CardTitle className="text-base font-bold text-saivie-plum">Qualification & Registration</CardTitle>
                                    <p className="text-xs text-saivie-plum mt-1">These details appear on your prescriptions and official documents.</p>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="space-y-2">
                                        <Label htmlFor="qualification">Qualification / Degree</Label>
                                        <Input id="qualification" placeholder="e.g. MBBS, MS (OBG), DNB" defaultValue={clinicianProvider?.qualification || ''} data-testid="input-qualification" />
                                      </div>
                                      <div className="space-y-2">
                                        <Label htmlFor="regNumber">Registration Number</Label>
                                        <Input id="regNumber" placeholder="e.g. MMC 12345" defaultValue={clinicianProvider?.regNumber || ''} data-testid="input-reg-number" />
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="space-y-2">
                                        <Label htmlFor="regCouncil">Registration Council</Label>
                                        <Input id="regCouncil" placeholder="e.g. West Bengal Medical Council" defaultValue={clinicianProvider?.regCouncil || ''} data-testid="input-reg-council" />
                                      </div>
                                      <div className="space-y-2">
                                        <Label htmlFor="regYear">Registration Year</Label>
                                        <Input id="regYear" placeholder="e.g. 2018" defaultValue={clinicianProvider?.regYear || ''} data-testid="input-reg-year" />
                                      </div>
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="additionalQualifications">Additional Qualifications / Fellowships</Label>
                                      <Input id="additionalQualifications" placeholder="e.g. FRCOG, Fellowship in Reproductive Medicine" defaultValue={clinicianProvider?.additionalQualifications || ''} data-testid="input-additional-qualifications" />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="clinicName">Clinic / Hospital Name</Label>
                                      <Input id="clinicName" placeholder="e.g. Saivie Women's Health Centre" defaultValue={clinicianProvider?.clinicName || ''} data-testid="input-clinic-name" />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="clinicAddress">Clinic Address</Label>
                                      <Input id="clinicAddress" placeholder="Full clinic address for prescriptions" defaultValue={clinicianProvider?.clinicAddress || ''} data-testid="input-clinic-address" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                      <div className="space-y-2">
                                        <Label htmlFor="clinicPhone">Clinic Phone</Label>
                                        <Input id="clinicPhone" placeholder="e.g. +91 98765 43210" defaultValue={clinicianProvider?.clinicPhone || ''} data-testid="input-clinic-phone" />
                                      </div>
                                      <div className="space-y-2">
                                        <Label htmlFor="clinicTiming">Clinic Timing</Label>
                                        <Input id="clinicTiming" placeholder="e.g. Mon-Sat 10AM-2PM, 5PM-8PM" defaultValue={clinicianProvider?.clinicTiming || ''} data-testid="input-clinic-timing" />
                                      </div>
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="photoUrl">Photograph</Label>
                                      <Input id="photoUrl" placeholder="https://…/doctor-photo.jpg" defaultValue={clinicianProvider?.photoUrl || ''} data-testid="input-photo-url" />
                                    </div>
                                    <div className="pt-4 flex justify-end">
                                      <Button className="bg-saivie-teal hover:bg-saivie-teal" data-testid="button-save-qualifications" onClick={() => {
                                        const getData = (id: string) => (document.getElementById(id) as HTMLInputElement)?.value || '';
                                        const profileData = {
                                          qualification: getData('qualification'),
                                          regNumber: getData('regNumber'),
                                          regCouncil: getData('regCouncil'),
                                          regYear: getData('regYear'),
                                          additionalQualifications: getData('additionalQualifications'),
                                          clinicName: getData('clinicName'),
                                          clinicAddress: getData('clinicAddress'),
                                          clinicPhone: getData('clinicPhone'),
                                          clinicTiming: getData('clinicTiming'),
                                          photoUrl: getData('photoUrl'),
                                        };
                                        if (clinicianProvider?.id) {
                                          fetch(`/api/providers/${clinicianProvider.id}`, {
                                            method: 'PATCH',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(profileData),
                                          }).then(() => {
                                            const stored = JSON.parse(localStorage.getItem('clinicianProvider') || '{}');
                                            localStorage.setItem('clinicianProvider', JSON.stringify({ ...stored, ...profileData }));
                                            queryClient.invalidateQueries({ queryKey: ['/api/providers'] });
                                          });
                                        }
                                      }}>Save Qualifications</Button>
                                    </div>
                                </CardContent>
                            </Card>

                          </>
                      )}

                      {activeSettingsTab === 'notifications' && (
                        <div className="space-y-6">
                          <Card className="shadow-sm border-saivie-border">
                            <CardHeader>
                              <CardTitle className="text-base font-bold text-saivie-plum">Appointment Notifications</CardTitle>
                              <p className="text-xs text-saivie-plum mt-1">Choose how you want to be alerted about appointments.</p>
                            </CardHeader>
                            <CardContent className="space-y-4">
                              {[
                                { label: "New appointment booked", desc: "When a patient books via the portal or WhatsApp", defaultOn: true },
                                { label: "Appointment cancellation", desc: "When a patient cancels or reschedules", defaultOn: true },
                                { label: "Same-day appointment reminder", desc: "Morning summary of today's schedule", defaultOn: true },
                                { label: "Appointment no-show", desc: "When a patient misses their slot", defaultOn: false },
                              ].map((item) => (
                                <div key={item.label} className="flex items-center justify-between p-3 bg-saivie-surface-muted rounded-lg border border-saivie-border">
                                  <div>
                                    <p className="text-sm font-medium text-saivie-plum">{item.label}</p>
                                    <p className="text-xs text-saivie-plum">{item.desc}</p>
                                  </div>
                                  <input type="checkbox" defaultChecked={item.defaultOn} className="w-4 h-4 accent-blue-600" />
                                </div>
                              ))}
                            </CardContent>
                          </Card>

                          <Card className="shadow-sm border-saivie-border">
                            <CardHeader>
                              <CardTitle className="text-base font-bold text-saivie-plum">Patient & Clinical Alerts</CardTitle>
                              <p className="text-xs text-saivie-plum mt-1">Alerts related to patient risk and clinical updates.</p>
                            </CardHeader>
                            <CardContent className="space-y-4">
                              {[
                                { label: "High-risk patient flag", desc: "When AI scores a patient as high or critical risk", defaultOn: true },
                                { label: "Lab results uploaded", desc: "When a new lab report is attached to a patient", defaultOn: true },
                                { label: "New WhatsApp message", desc: "Inbound messages from patients via WhatsApp", defaultOn: false },
                                { label: "Post-visit summary sent", desc: "Confirmation when a WhatsApp summary is delivered", defaultOn: false },
                              ].map((item) => (
                                <div key={item.label} className="flex items-center justify-between p-3 bg-saivie-surface-muted rounded-lg border border-saivie-border">
                                  <div>
                                    <p className="text-sm font-medium text-saivie-plum">{item.label}</p>
                                    <p className="text-xs text-saivie-plum">{item.desc}</p>
                                  </div>
                                  <input type="checkbox" defaultChecked={item.defaultOn} className="w-4 h-4 accent-blue-600" />
                                </div>
                              ))}
                            </CardContent>
                          </Card>

                          <Card className="shadow-sm border-saivie-border">
                            <CardHeader>
                              <CardTitle className="text-base font-bold text-saivie-plum">Notification Channels</CardTitle>
                              <p className="text-xs text-saivie-plum mt-1">Where to receive your notifications.</p>
                            </CardHeader>
                            <CardContent className="space-y-4">
                              {[
                                { label: "In-app notifications", desc: "Alerts shown inside the Saivie portal", defaultOn: true },
                                { label: "WhatsApp alerts", desc: "Send notifications to your registered WhatsApp number", defaultOn: false },
                                { label: "Email digest", desc: "Daily summary email of key updates", defaultOn: false },
                              ].map((item) => (
                                <div key={item.label} className="flex items-center justify-between p-3 bg-saivie-surface-muted rounded-lg border border-saivie-border">
                                  <div>
                                    <p className="text-sm font-medium text-saivie-plum">{item.label}</p>
                                    <p className="text-xs text-saivie-plum">{item.desc}</p>
                                  </div>
                                  <input type="checkbox" defaultChecked={item.defaultOn} className="w-4 h-4 accent-blue-600" />
                                </div>
                              ))}
                            </CardContent>
                          </Card>

                          <div className="flex justify-end">
                            <Button className="bg-saivie-teal hover:bg-saivie-teal">Save Notification Preferences</Button>
                          </div>
                        </div>
                      )}

                      {activeSettingsTab === 'availability' && (
                          <div className="space-y-6">
                              <Card className="shadow-sm border-saivie-border">
                                  <CardHeader className="flex flex-row items-center justify-between">
                                      <div>
                                          <CardTitle className="text-base font-bold text-saivie-plum">Clinics & Locations</CardTitle>
                                          <p className="text-xs text-saivie-plum mt-1">Manage practicing locations and operating hours.</p>
                                      </div>
                                      <Button size="sm" className="bg-saivie-teal hover:bg-saivie-teal h-8 text-xs gap-1.5">
                                          <Plus className="w-3.5 h-3.5" /> Add Clinic
                                      </Button>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                      {/* Clinic 1 */}
                                      <div className="bg-saivie-ivory border border-saivie-border rounded-lg p-4">
                                          <div className="flex justify-between items-start mb-4">
                                              <div className="flex items-center gap-3">
                                                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                                                      <Briefcase className="w-5 h-5" />
                                                  </div>
                                                  <div>
                                                      <h3 className="font-bold text-saivie-plum text-sm">Saivie Main Center</h3>
                                                      <p className="text-xs text-saivie-plum">Koramangala, Bangalore</p>
                                                  </div>
                                              </div>
                                              <div className="flex gap-2">
                                                  <Button variant="outline" size="sm" className="h-7 text-xs">Edit</Button>
                                                  <Button variant="outline" size="sm" className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-100">Remove</Button>
                                              </div>
                                          </div>
                                          
                                          <div className="space-y-3">
                                              <div className="grid grid-cols-7 gap-2">
                                                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
                                                      <div key={day} className={`text-center p-2 rounded border ${i < 5 ? 'bg-blue-50/50 border-blue-100' : 'bg-saivie-surface-muted border-saivie-border opacity-50'}`}>
                                                          <p className="text-[10px] font-bold text-saivie-plum mb-1">{day}</p>
                                                          {i < 5 ? (
                                                              <p className="text-[10px] text-blue-700 font-medium">09:00 - 17:00</p>
                                                          ) : (
                                                              <p className="text-[10px] text-saivie-plum">Closed</p>
                                                          )}
                                                      </div>
                                                  ))}
                                              </div>
                                          </div>
                                      </div>

                                      {/* Clinic 2 */}
                                      <div className="bg-saivie-ivory border border-saivie-border rounded-lg p-4">
                                          <div className="flex justify-between items-start mb-4">
                                              <div className="flex items-center gap-3">
                                                  <div className="w-10 h-10 rounded-lg bg-saivie-surface-muted flex items-center justify-center text-saivie-teal">
                                                      <Briefcase className="w-5 h-5" />
                                                  </div>
                                                  <div>
                                                      <h3 className="font-bold text-saivie-plum text-sm">City Hospital (OPD)</h3>
                                                      <p className="text-xs text-saivie-plum">Indiranagar, Bangalore</p>
                                                  </div>
                                              </div>
                                              <div className="flex gap-2">
                                                  <Button variant="outline" size="sm" className="h-7 text-xs">Edit</Button>
                                                  <Button variant="outline" size="sm" className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-100">Remove</Button>
                                              </div>
                                          </div>
                                          
                                          <div className="space-y-3">
                                              <div className="grid grid-cols-7 gap-2">
                                                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
                                                      <div key={day} className={`text-center p-2 rounded border ${day === 'Sat' ? 'bg-saivie-surface-muted/50 border-saivie-border' : 'bg-saivie-surface-muted border-saivie-border opacity-50'}`}>
                                                          <p className="text-[10px] font-bold text-saivie-plum mb-1">{day}</p>
                                                          {day === 'Sat' ? (
                                                              <p className="text-[10px] text-saivie-teal font-medium">10:00 - 14:00</p>
                                                          ) : (
                                                              <p className="text-[10px] text-saivie-plum">Closed</p>
                                                          )}
                                                      </div>
                                                  ))}
                                              </div>
                                          </div>
                                      </div>
                                  </CardContent>
                              </Card>

                              <Card className="shadow-sm border-saivie-border">
                                  <CardHeader>
                                      <CardTitle className="text-base font-bold text-saivie-plum">Time Off & Exceptions</CardTitle>
                                  </CardHeader>
                                  <CardContent>
                                      <div className="border border-saivie-border rounded-lg p-4 flex items-center justify-between">
                                          <div className="flex items-center gap-3">
                                              <div className="p-2 bg-amber-50 rounded text-amber-600">
                                                  <CalendarIcon className="w-4 h-4" />
                                              </div>
                                              <div>
                                                  <p className="text-sm font-bold text-saivie-plum">Upcoming Leave</p>
                                                  <p className="text-xs text-saivie-plum">Nov 12 - Nov 15 • Personal Leave</p>
                                              </div>
                                          </div>
                                          <Button variant="outline" size="sm" className="text-xs h-7">Manage</Button>
                                      </div>
                                  </CardContent>
                              </Card>
                          </div>
                      )}

                      {activeSettingsTab === 'network' && (
                          <SurgeryCareNetwork />
                      )}

                      {activeSettingsTab === 'medicine-catalog' && (
                          <div className="space-y-4">
                              <Card className="shadow-sm border-saivie-border">
                                  <CardHeader>
                                      <CardTitle className="text-base font-bold text-saivie-plum">Clinic Medicine Catalog</CardTitle>
                                      <p className="text-xs text-saivie-plum mt-1">Medicines commonly prescribed at this clinic. This list helps AI read handwritten prescriptions more accurately.</p>
                                  </CardHeader>
                                  <CardContent className="space-y-4">
                                      <div className="grid grid-cols-6 gap-2">
                                          <Input placeholder="Medicine name *" value={newMedName} onChange={e => setNewMedName(e.target.value)} className="h-8 text-xs col-span-2" data-testid="input-catalog-name" />
                                          <Input placeholder="Generic name" value={newMedGeneric} onChange={e => setNewMedGeneric(e.target.value)} className="h-8 text-xs" data-testid="input-catalog-generic" />
                                          <MedicineDoseInput label="Default dose" value={newMedDose} onChange={setNewMedDose} testId="input-catalog-dose" />
                                          <MedicineFrequencyInput value={newMedFrequency} onChange={setNewMedFrequency} className="col-span-2" label="Default frequency" testId="input-catalog-frequency" />
                                          <Button
                                            size="sm"
                                            className="h-8 text-xs bg-saivie-teal hover:bg-saivie-teal gap-1"
                                            disabled={!newMedName.trim() || addCatalogMutation.isPending}
                                            onClick={() => addCatalogMutation.mutate({
                                              name: newMedName.trim(),
                                              genericName: newMedGeneric.trim() || null,
                                              defaultDose: newMedDose.trim() || null,
                                              defaultFrequency: newMedFrequency.trim() || null,
                                              route: newMedRoute,
                                              category: newMedCategory.trim() || null,
                                            })}
                                            data-testid="button-add-catalog-medicine"
                                          >
                                            {addCatalogMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />} Add
                                          </Button>
                                      </div>
                                      <div className="flex gap-2">
                                          <Select value={newMedRoute} onValueChange={setNewMedRoute}>
                                            <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                              <SelectItem value="Oral">Oral</SelectItem>
                                              <SelectItem value="Vaginal">Vaginal</SelectItem>
                                              <SelectItem value="Subcutaneous">Subcutaneous</SelectItem>
                                              <SelectItem value="Intramuscular">Intramuscular</SelectItem>
                                              <SelectItem value="Topical">Topical</SelectItem>
                                              <SelectItem value="IV">IV</SelectItem>
                                            </SelectContent>
                                          </Select>
                                          <Input placeholder="Category (e.g. Hormone, Supplement)" value={newMedCategory} onChange={e => setNewMedCategory(e.target.value)} className="h-8 text-xs w-56" data-testid="input-catalog-category" />
                                      </div>

                                      <div className="border-t border-saivie-border pt-3">
                                        <div className="flex items-center justify-between mb-3">
                                          <span className="text-xs text-saivie-plum font-semibold">{medicineCatalog.length} medicine(s) in catalog</span>
                                          <Input placeholder="Search catalog..." value={catalogFilter} onChange={e => setCatalogFilter(e.target.value)} className="h-7 text-xs w-48" data-testid="input-catalog-search" />
                                        </div>
                                        <div className="border border-saivie-border rounded-lg overflow-hidden max-h-[400px] overflow-y-auto">
                                          <table className="w-full text-xs text-left">
                                            <thead className="bg-saivie-surface-muted text-saivie-plum border-b border-saivie-border sticky top-0">
                                              <tr>
                                                <th className="px-3 py-2 font-medium">Medicine</th>
                                                <th className="px-3 py-2 font-medium">Generic Name</th>
                                                <th className="px-3 py-2 font-medium">Default Dose</th>
                                                <th className="px-3 py-2 font-medium">Frequency</th>
                                                <th className="px-3 py-2 font-medium">Route</th>
                                                <th className="px-3 py-2 font-medium">Category</th>
                                                <th className="px-2 py-2 font-medium w-16"></th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                              {medicineCatalog
                                                .filter((m: any) => {
                                                  if (!catalogFilter) return true;
                                                  const q = catalogFilter.toLowerCase();
                                                  return (m.name || '').toLowerCase().includes(q) || (m.genericName || '').toLowerCase().includes(q) || (m.category || '').toLowerCase().includes(q);
                                                })
                                                .map((med: any) => (
                                                <tr key={med.id} className="hover:bg-saivie-surface-muted" data-testid={`row-catalog-${med.id}`}>
                                                  {editingCatalogId === med.id ? (
                                                    <>
                                                      <td className="px-1 py-1"><Input value={editCatalogData.name || ''} onChange={e => setEditCatalogData({...editCatalogData, name: e.target.value})} className="h-7 text-xs" /></td>
                                                      <td className="px-1 py-1"><Input value={editCatalogData.genericName || ''} onChange={e => setEditCatalogData({...editCatalogData, genericName: e.target.value})} className="h-7 text-xs" /></td>
                                                      <td className="px-1 py-1"><MedicineDoseInput label="Default dose" value={editCatalogData.defaultDose || ''} onChange={defaultDose => setEditCatalogData({...editCatalogData, defaultDose})} /></td>
                                                      <td className="px-1 py-1"><MedicineFrequencyInput value={editCatalogData.defaultFrequency || ''} onChange={frequency => setEditCatalogData({...editCatalogData, defaultFrequency: frequency})} label="Edit default frequency" /></td>
                                                      <td className="px-1 py-1"><Input value={editCatalogData.route || ''} onChange={e => setEditCatalogData({...editCatalogData, route: e.target.value})} className="h-7 text-xs" /></td>
                                                      <td className="px-1 py-1"><Input value={editCatalogData.category || ''} onChange={e => setEditCatalogData({...editCatalogData, category: e.target.value})} className="h-7 text-xs" /></td>
                                                      <td className="px-1 py-1">
                                                        <div className="flex gap-1">
                                                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-emerald-600 hover:text-emerald-700" onClick={() => updateCatalogMutation.mutate({ id: med.id, data: editCatalogData })}>
                                                            <Check className="w-3 h-3" />
                                                          </Button>
                                                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-saivie-plum hover:text-saivie-plum" onClick={() => setEditingCatalogId(null)}>
                                                            <X className="w-3 h-3" />
                                                          </Button>
                                                        </div>
                                                      </td>
                                                    </>
                                                  ) : (
                                                    <>
                                                      <td className="px-3 py-2 font-medium text-saivie-plum">{med.name}</td>
                                                      <td className="px-3 py-2 text-saivie-plum">{med.genericName || '—'}</td>
                                                      <td className="px-3 py-2 text-saivie-plum">{med.defaultDose || '—'}</td>
                                                      <td className="px-3 py-2 text-saivie-plum">{med.defaultFrequency || '—'}</td>
                                                      <td className="px-3 py-2 text-saivie-plum">{med.route || '—'}</td>
                                                      <td className="px-3 py-2">
                                                        {med.category && <Badge variant="outline" className="text-[10px]">{med.category}</Badge>}
                                                      </td>
                                                      <td className="px-2 py-2">
                                                        <div className="flex gap-1.5">
                                                          <Button variant="outline" size="sm" className="h-6 w-6 p-0 text-blue-500 border-blue-200 hover:bg-blue-50 hover:text-blue-700" onClick={() => { setEditingCatalogId(med.id); setEditCatalogData({ name: med.name, genericName: med.genericName || '', defaultDose: med.defaultDose || '', defaultFrequency: med.defaultFrequency || '', route: med.route || '', category: med.category || '' }); }} data-testid={`button-edit-catalog-${med.id}`}>
                                                            <Pencil className="w-3 h-3" />
                                                          </Button>
                                                          <Button variant="outline" size="sm" className="h-6 w-6 p-0 text-rose-500 border-rose-200 hover:bg-rose-50 hover:text-rose-700" onClick={() => deleteCatalogMutation.mutate(med.id)} data-testid={`button-delete-catalog-${med.id}`}>
                                                            <Trash2 className="w-3 h-3" />
                                                          </Button>
                                                        </div>
                                                      </td>
                                                    </>
                                                  )}
                                                </tr>
                                              ))}
                                              {medicineCatalog.length === 0 && (
                                                <tr><td colSpan={7} className="px-3 py-8 text-center text-saivie-plum">No medicines in catalog yet. Add your first medicine above.</td></tr>
                                              )}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                  </CardContent>
                              </Card>
                          </div>
                      )}
                      {activeSettingsTab === 'vaccination-schedules' && <VaccinationScheduleSettings />}
                      {activeSettingsTab === 'pregnancy-investigation-sop' && <PregnancyInvestigationSopSettings />}
                      {activeSettingsTab === 'termination-medicine-sop' && <TerminationMedicineSopSettings />}
                   </div>
                </div>
             </div>
          </div>
        )}

        {activeView === 'patient_list' && (
          <div className="flex-1 overflow-y-auto bg-saivie-page p-4 md:p-6">
            <div className="max-w-[1440px] mx-auto space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-saivie-plum">Clinical workspace</p>
                  <h2 className="mt-1 font-serif text-4xl font-semibold text-saivie-plum">Patients</h2>
                  <p className="mt-1 text-xs text-saivie-plum/70">Care pathways, recorded risk and upcoming visits in one workspace.</p>
                </div>
              </div>

              <section aria-label="Patient search and appointment dates">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
                  <div>
                    <p className="text-xs text-saivie-plum/70">{patientsQuery.isLoading ? 'Loading directory...' : `${filteredDirectoryPatients.length} of ${patients.length} records`}</p>
                  </div>
                  <div className="flex flex-col md:flex-row md:items-center gap-2">
                    <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-saivie-plum" />
                      <Input
                        value={patientDirectorySearch}
                        onChange={(event) => setPatientDirectorySearch(event.target.value)}
                        placeholder="Name, phone or care pathway"
                        aria-label="Search patients"
                        className="h-10 rounded-full pl-9 text-sm border-saivie-border"
                        data-testid="input-patient-directory-search"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-saivie-plum">
                      <span className="whitespace-nowrap">Appointment date</span>
                      <DateInput
                        value={patientDirectoryDateFrom}
                        max={patientDirectoryDateTo || undefined}
                        onValueChange={(value) => setPatientDirectoryDateFrom(value)}
                        aria-label="Appointment date from"
                        className="h-10 w-[142px] rounded-full bg-white text-xs border-saivie-border"
                        data-testid="input-patient-directory-date-from"
                      />
                      <span>to</span>
                      <DateInput
                        value={patientDirectoryDateTo}
                        min={patientDirectoryDateFrom || undefined}
                        onValueChange={(value) => setPatientDirectoryDateTo(value)}
                        aria-label="Appointment date to"
                        className="h-10 w-[142px] rounded-full bg-white text-xs border-saivie-border"
                        data-testid="input-patient-directory-date-to"
                      />
                    </label>
                    {(patientDirectorySearch || patientDirectoryDateFrom || patientDirectoryDateTo) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 shrink-0 text-saivie-plum"
                        onClick={() => {
                          setPatientDirectorySearch('');
                          setPatientDirectoryDateFrom('');
                          setPatientDirectoryDateTo('');
                        }}
                        aria-label="Clear patient filters"
                        title="Clear patient filters"
                        data-testid="button-clear-patient-directory-filters"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {(patientDirectoryDateFrom || patientDirectoryDateTo) && directoryAppointmentsQuery.isLoading && <p role="status" className="px-4 py-3 text-xs text-saivie-plum">Loading appointments for the selected range…</p>}
                {(patientDirectoryDateFrom || patientDirectoryDateTo) && directoryAppointmentsQuery.isError && <div role="alert" className="px-4 py-3 text-xs text-rose-700">{directoryAppointmentsQuery.error.message} <button type="button" className="underline" onClick={() => void directoryAppointmentsQuery.refetch()}>Retry</button></div>}
              </section>
              <ClinicalPatientList
                followUpsLoading={pregnancyFollowUps.isFetching}
                followUpsError={pregnancyFollowUps.error?.message}
                onRetryFollowUps={() => void pregnancyFollowUps.refetch()}
                patients={filteredDirectoryPatients}
                allPatients={patients}
                appointments={upcomingDirectoryAppointmentsQuery.data || []}
                loadingAppointments={upcomingDirectoryAppointmentsQuery.isLoading}
                appointmentsAvailable={upcomingDirectoryAppointmentsQuery.isSuccess}
                loadingPatients={patientsQuery.isLoading || (Boolean(patientDirectoryDateFrom || patientDirectoryDateTo) && directoryAppointmentsQuery.isLoading)}
                patientsAvailable={patientsQuery.isSuccess && (!(patientDirectoryDateFrom || patientDirectoryDateTo) || directoryAppointmentsQuery.isSuccess)}
                onOpen={navigateToPatient}
              >
                {patientsQuery.isLoading && <p role="status" className="px-5 py-3 text-sm text-saivie-plum">Loading patients...</p>}
                {patientsQuery.isError && <div role="alert" className="px-5 py-3 text-sm text-rose-700">Unable to load patients. <button type="button" className="underline" onClick={() => void patientsQuery.refetch()}>Retry</button></div>}
                {upcomingDirectoryAppointmentsQuery.isError && <div role="alert" className="px-5 py-3 text-xs text-rose-700">{upcomingDirectoryAppointmentsQuery.error.message} <button type="button" className="underline" onClick={() => void upcomingDirectoryAppointmentsQuery.refetch()}>Retry</button></div>}
              </ClinicalPatientList>
            </div>
          </div>
        )}

        {/* PATIENT DETAIL VIEW */}
        {activeView === 'patient_detail' && selectedPatient && (
          <div className={`flex-1 flex flex-col overflow-hidden z-0 relative ${patientDetailTab === 'consultation' ? 'md:pl-[240px]' : patientDetailTab === 'summary' && isPatientOverview ? 'md:pl-[340px]' : isPatientOverview ? 'md:pl-[184px]' : ''}`} data-testid="patient-workspace">
            {isPatientOverview && patientDetailTab !== 'consultation' && (
              <aside className={`absolute inset-y-0 left-0 z-20 hidden flex-col overflow-y-auto bg-saivie-plum text-white md:flex ${patientDetailTab === 'summary' ? 'w-[340px] px-6 py-7' : 'w-[184px] p-3'}`} data-testid="consultation-patient-rail" aria-label={patientDetailTab === 'summary' ? 'Patient details' : 'Patient context'}>
                <div className={`flex items-start justify-between gap-3 ${patientDetailTab === 'summary' ? '' : 'p-2'}`}>
                  <Avatar className={patientDetailTab === 'summary' ? 'h-16 w-16 shrink-0 rounded-[20px]' : 'h-8 w-8'}>
                    <AvatarFallback className={patientDetailTab === 'summary' ? 'rounded-[20px] bg-[#F4E8EE] text-[22px] font-semibold text-[#6A3B5C]' : 'bg-saivie-ivory text-xs font-semibold text-saivie-teal'}>{getInitials(selectedPatient.name)}</AvatarFallback>
                  </Avatar>
                  <button type="button" onClick={() => setActiveView('patient_list')} className={`min-h-11 px-2 font-medium text-white ${patientDetailTab === 'summary' ? 'text-[15px]' : 'text-[11px]'}`}>View all <ArrowUpRight className="inline h-3 w-3" /></button>
                </div>
                <div className={`border-b border-white/20 ${patientDetailTab === 'summary' ? 'px-0 pb-5 pt-4' : 'px-2 pb-4 pt-1'}`}>
                  <h2 className={patientDetailTab === 'summary' ? 'text-[26px] font-medium tracking-tight' : 'text-xs font-semibold'}>{selectedPatient.name}</h2>
                  <p className={`mt-1 ${patientDetailTab === 'summary' ? 'text-[16px] text-[#E9D3DF]' : 'text-[10px] text-white/80'}`}>{displayedPatientAge !== null ? `${displayedPatientAge} years` : 'Age not recorded'} · {showPregnancyContext ? 'Pregnant' : selectedPatient.type || 'Patient'}</p>
                  {selectedPatient.phone && <p className={`mt-1 ${patientDetailTab === 'summary' ? 'text-[16px] text-[#E9D3DF]' : 'text-[10px]'}`}>{selectedPatient.phone}</p>}
                </div>
                {patientDetailTab === 'summary' ? (
                  <dl className="my-7 flex flex-col gap-[18px]">
                    {summaryPatientFields.map(({ label, value }) => (
                      <div key={label} className="flex flex-col gap-[2px]">
                        <dt className="text-[12px] tracking-[0.14em] text-[#E9D3DF]">{label}</dt>
                        <dd className="break-words text-[18px] font-medium leading-6">{value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <dl className="space-y-4 px-2 py-4 text-xs">
                    <div className="flex gap-2.5"><CalendarIcon className="h-4 w-4 shrink-0 text-saivie-sage" /><div><dt className="text-white/70">LMP</dt><dd className="mt-1 font-medium">{selectedPatient.lmp ? new Date(selectedPatient.lmp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not recorded'}</dd></div></div>
                    <div className="flex gap-2.5"><Timer className="h-4 w-4 shrink-0 text-saivie-sage" /><div><dt className="text-white/70">Cycle length</dt><dd className="mt-1 font-medium">{selectedPatient.cycleLength ? `${selectedPatient.cycleLength} days` : 'Not recorded'}</dd></div></div>
                    {showPregnancyContext && <div className="flex gap-2.5"><Baby className="h-4 w-4 shrink-0 text-saivie-sage" /><div><dt className="text-white/70">Pregnancy · LMP estimate</dt><dd className="mt-1 font-medium">{pregnancyContext ? `${pregnancyContext.weeks}w ${pregnancyContext.days}d · EDD ${pregnancyContext.dueDate}` : 'Valid LMP required'}</dd></div></div>}
                    <div className="flex gap-2.5"><Heart className="h-4 w-4 shrink-0 text-saivie-sage" /><div><dt className="text-white/70">Blood group</dt><dd className="mt-1 font-medium">{selectedPatient.bloodGroup || selectedPatient.history?.obstetric?.bloodGroup || 'Not recorded'}</dd></div></div>
                    <div className="flex gap-2.5"><Shield className="h-4 w-4 shrink-0 text-saivie-sage" /><div><dt className="text-white/70">Allergies</dt><dd className="mt-1 font-medium">{displayHistoryValue(selectedPatient.history?.allergies) || 'Not recorded'}</dd></div></div>
                  </dl>
                )}
                <button
                  type="button"
                  className={`mb-3 flex w-full flex-col text-left ${patientDetailTab === 'summary'
                    ? selectedPatient.riskScore?.level === 'High' || selectedPatient.riskScore?.level === 'Critical' || selectedPatient.status === 'High Risk'
                      ? 'gap-[2px] rounded-[20px] border border-rose-200 bg-rose-50 px-[18px] py-4 text-rose-800'
                      : 'gap-[2px] rounded-[20px] border border-[#F3DDB0] bg-[#FFF4DC] px-[18px] py-4 text-[#8A4800]'
                    : selectedPatient.riskScore?.level === 'High' || selectedPatient.riskScore?.level === 'Critical' || selectedPatient.status === 'High Risk'
                      ? 'rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800'
                      : 'rounded-lg border border-[#F1E8D9] bg-[#FFF7E8] p-3 text-[#7A4700]'}`}
                  onClick={() => selectedPatient.riskScore ? setRiskDialogPatient(selectedPatient) : setPatientDetailTab('summary')}
                >
                  <span className={patientDetailTab === 'summary' ? 'text-[14px] font-semibold' : 'flex items-center gap-2 text-[11px] font-semibold'}>
                    ⚠ Clinical risk
                    {patientDetailTab !== 'summary' && <ChevronRight className="ml-auto h-3 w-3" />}
                  </span>
                  <span className={patientDetailTab === 'summary' ? 'text-[20px] font-medium' : 'mt-1.5 block text-xs'}>
                    {selectedPatient.riskScore?.level || (selectedPatient.status === 'High Risk' ? 'High' : 'Not recorded')}
                  </span>
                  {(selectedPatient.riskScore?.summary || selectedPatient.riskScore?.factors?.[0]?.factor) && (
                    <span className={patientDetailTab === 'summary' ? 'text-[14px]' : 'mt-1 block text-[10px] line-clamp-3'}>
                      {selectedPatient.riskScore.summary || selectedPatient.riskScore.factors[0].factor}
                    </span>
                  )}
                </button>
                {patientDetailTab === 'summary' && <VitalsSparklineGrid className="mb-3" vitals={activeAppointment?.vitals || selectedPatient.appointmentVitals || null} />}
                {patientDetailTab !== 'summary' && <Card className="rounded-lg border-saivie-border bg-saivie-ivory shadow-none">
                  <CardHeader className="px-3 py-3"><CardTitle className="text-xs text-saivie-teal">Key Clinical Context</CardTitle></CardHeader>
                  <CardContent className="space-y-1 px-2 pb-3">
                    <button type="button" className="flex w-full items-center gap-2 rounded-md p-2 text-left text-[11px] text-saivie-teal hover:bg-saivie-surface-muted" onClick={() => setPatientDetailTab('record')}><History className="h-4 w-4" /><span>Previous visits<span className="mt-0.5 block text-[10px] text-saivie-plum">{previousVisit?.date ? String(previousVisit.date).slice(0, 10) : 'None recorded'}</span></span><ChevronRight className="ml-auto h-3 w-3" /></button>
                    <button type="button" className="flex w-full items-center gap-2 rounded-md p-2 text-left text-[11px] text-saivie-teal hover:bg-saivie-surface-muted" onClick={() => setPatientDetailTab('medicine')}><Pill className="h-4 w-4" /><span>Current medications<span className="mt-0.5 block text-[10px] text-saivie-plum">{medications.filter((med: any) => String(med.status).toLowerCase() === 'active').length} active</span></span><ChevronRight className="ml-auto h-3 w-3" /></button>
                    <div className="border-t border-saivie-border px-1 pt-2"><IntakeSummaryActions patient={surveyPatient} appointmentId={consultationAppointmentId} weightLogs={weightLogs} bpLogs={bpLogsData} checkInVitals={activeAppointment?.vitals} hpvClinicStatus={selectedHpvClinicStatus} /></div>
                  </CardContent>
                </Card>}
              </aside>
            )}
            {patientDetailTab === 'consultation' && (
              <aside className="absolute inset-y-0 left-0 z-20 hidden w-[240px] flex-col gap-4 overflow-y-auto bg-[#4A2A40] px-[18px] py-[22px] text-white md:flex" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }} data-testid="consultation-patient-rail" aria-label="Patient context">
                <div className="flex items-center gap-3">
                  <Avatar className="h-[52px] w-[52px] shrink-0 rounded-2xl bg-[#F4E8EE] text-[#6A3B5C]">
                    <AvatarFallback className="rounded-2xl bg-[#F4E8EE] text-[19px] font-semibold text-[#6A3B5C]">{getInitials(selectedPatient.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-1">
                      <p className="min-w-0 break-words text-[20px] font-medium leading-[1.2]">{selectedPatient.name}</p>
                      <Button type="button" variant="ghost" size="icon" className="ml-auto h-6 w-6 shrink-0 text-white hover:bg-white/10 hover:text-white" onClick={goBackOneScreen} aria-label="Back to patients" title="Back to patients" data-testid="consultation-back-to-patients">
                        <ChevronRight className="h-4 w-4 rotate-180" />
                      </Button>
                    </div>
                    <p className="text-[15px] leading-[1.4] text-[#E9D3DF]">{displayedPatientAge !== null ? `${displayedPatientAge}y` : 'Age not recorded'} · {showPregnancyContext ? 'Pregnant' : selectedPatient.patientType || 'Patient'}</p>
                  </div>
                </div>
                <div className="border-y border-white/[0.22] py-4">
                  <dl className="grid grid-cols-2 gap-x-2 gap-y-[14px]">
                    <div>
                      <dt className="text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-[#E9D3DF]">{pregnancyContext ? 'POG' : isPerimenopauseConsultation ? 'Last period' : 'LMP'}</dt>
                      <dd className="break-words text-[20px] font-semibold leading-[1.4]">{pregnancyContext ? `${pregnancyContext.weeks}w ${pregnancyContext.days}d` : isPerimenopauseConsultation ? railLastPeriod : selectedPatient.lmp ? String(selectedPatient.lmp).slice(0, 10) : '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-[#E9D3DF]">{pregnancyContext ? 'EDD' : 'Cycle'}</dt>
                      <dd className="break-words text-[20px] font-semibold leading-[1.4]">{pregnancyContext?.dueDateShort || (isPerimenopauseConsultation ? (pcosTypicalCycleLength ? `${pcosTypicalCycleLength} d` : '—') : selectedPatient.cycleLength ? `${selectedPatient.cycleLength} days` : '—')}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-[#E9D3DF]">{isPerimenopauseConsultation ? 'BMI' : 'G / P'}</dt>
                      <dd className="break-words text-[20px] font-semibold leading-[1.4]">{isPerimenopauseConsultation ? pcosBmi || '—' : [recordedGravida, recordedParity].filter(Boolean).join(' / ') || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase leading-[1.4] tracking-[0.14em] text-[#E9D3DF]">{isPerimenopauseConsultation ? 'Parity' : 'Blood'}</dt>
                      <dd className="break-words text-[20px] font-semibold leading-[1.4]">{isPerimenopauseConsultation ? recordedParity || '—' : displayHistoryValue(recordHistory.obstetric?.bloodGroup || recordHistory.medical?.bloodGroup) || '—'}</dd>
                    </div>
                  </dl>
                </div>
                <div className="rounded-2xl bg-[#FFF4DC] px-[14px] py-3 text-[#7A4700]">
                  <p className="text-[11px] font-bold uppercase leading-[1.4] tracking-[0.14em]">Allergy</p>
                  <p className="break-words text-[18px] font-semibold leading-[1.4]">{displayHistoryValue(recordHistory.allergies) || 'None recorded'}</p>
                </div>
                <section className="rounded-[18px] bg-[#FEFAF6] p-[14px] text-[#2A2622]" aria-label="Today's vitals" data-testid="consultation-patient-rail-vitals">
                  <p className="text-[11px] font-semibold uppercase leading-[1.4] tracking-[0.14em] text-[#7A4A6B]">Today’s vitals</p>
                  <dl className="mt-[10px] grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-[#F6F0E2] px-2.5 py-2"><dt className="text-[12px] leading-[1.4] text-[#6E655F]">BP</dt><dd className="break-words text-[17px] font-semibold leading-[1.4]">{patientVitals.bp || '—'}</dd></div>
                    <div className="rounded-xl bg-[#F6F0E2] px-2.5 py-2"><dt className="text-[12px] leading-[1.4] text-[#6E655F]">Pulse</dt><dd className="break-words text-[17px] font-semibold leading-[1.4]">{patientVitals.pulse || '—'}</dd></div>
                    <div className="rounded-xl bg-[#F6F0E2] px-2.5 py-2"><dt className="text-[12px] leading-[1.4] text-[#6E655F]">Weight</dt><dd className="break-words text-[17px] font-semibold leading-[1.4]">{patientVitals.weight ? `${patientVitals.weight} kg` : '—'}</dd></div>
                    <div className="rounded-xl bg-[#F6F0E2] px-2.5 py-2"><dt className="text-[12px] leading-[1.4] text-[#6E655F]">Temp</dt><dd className="break-words text-[17px] font-semibold leading-[1.4]">{patientVitals.temp || patientVitals.temperature ? `${patientVitals.temp || patientVitals.temperature} °C` : '—'}</dd></div>
                  </dl>
                </section>
                <p className="text-[14px] leading-[1.4] text-[#E9D3DF]">Last visit {previousVisit?.date ? new Date(previousVisit.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'not recorded'} · {activeContextMedications.length} active medicines</p>
              </aside>
            )}
            {/* 1. STICKY PATIENT CONTEXT HEADER */}
            <header className={`bg-saivie-ivory border-b border-saivie-border shrink-0 z-10 shadow-sm relative w-full ${patientDetailTab === 'consultation' ? 'md:grid md:grid-cols-[minmax(0,1fr)_auto]' : ''}`}>
              <div className={`flex flex-wrap items-center justify-between gap-2 px-4 ${patientDetailTab === 'consultation' ? 'py-2' : 'py-3'}`}>
                 <div className="flex min-w-0 flex-wrap items-center gap-4">
                      <Button variant="ghost" size="icon" className={`h-8 w-8 ${patientDetailTab === 'consultation' ? 'md:hidden' : ''}`} onClick={goBackOneScreen} aria-label="Back to patients">
                        <ChevronRight className="w-4 h-4 text-saivie-plum rotate-180" />
                      </Button>
                    <div className={`flex items-center gap-3 ${patientDetailTab === 'consultation' ? 'md:hidden' : ''}`}>
                       <Avatar className={`h-9 w-9 border border-saivie-border bg-saivie-sage text-saivie-plum text-sm ${isPatientOverview ? 'lg:hidden' : ''}`}>
                          <AvatarFallback>{selectedPatient.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}</AvatarFallback>
                       </Avatar>
                       <div>
                          <div className="flex items-center gap-2">
                             <h2 className="text-sm font-bold text-saivie-plum">{selectedPatient.name}</h2>
                             {showPregnancyContext && patientDetailTab === 'summary' ? <>
                               {['checked-in', 'in-consultation'].includes(String(activeAppointment?.status || '').toLowerCase()) && <span className="rounded-full bg-[#F4E9EF] px-2 py-0.5 text-[10px] font-semibold text-[#6E415F]">In room</span>}
                               <span data-testid="patient-overview-header-context" className="text-[11px] text-saivie-plum font-medium">Pregnancy pre-visit · {pregnancyContext ? `${pregnancyContext.weeks}w ${pregnancyContext.days}d` : 'Dating unavailable'}</span>
                             </> : <>
                               <span className="text-[11px] text-saivie-plum font-medium">{displayedPatientAge !== null ? `${displayedPatientAge}y` : 'Age not recorded'}{selectedPatient.phone ? ` · ${selectedPatient.phone}` : ''}</span>
                               <HpvBadge status={selectedHpvStatus} />
                             </>}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                             {selectedPatient.condition && (
                               <Badge variant="outline" className="text-[10px] h-[18px] border-saivie-blush text-saivie-rose bg-saivie-surface-blush/80 font-medium px-1.5">
                                 {selectedPatient.condition}
                               </Badge>
                             )}
                             {selectedPatient.status === "High Risk" && (
                               <Badge variant="outline" className="text-[10px] h-[18px] border-rose-200 text-rose-700 bg-rose-50/80 font-semibold px-1.5">
                                 High Risk
                               </Badge>
                             )}
                             {selectedPatient.status && selectedPatient.status !== "High Risk" && (
                               <Badge variant="outline" className="text-[10px] h-[18px] border-emerald-200 text-emerald-700 bg-emerald-50/80 font-medium px-1.5">
                                 {selectedPatient.status}
                               </Badge>
                             )}
                             <GenomeInsightsBadge patientId={selectedPatient.id} />
                          </div>
                       </div>
                    </div>
                    {patientDetailTab === 'consultation' && <div className="hidden min-w-0 flex-wrap items-center gap-3 md:flex">
                      <h2 className="font-sans text-lg font-semibold text-saivie-plum">Consultation</h2>
                      {activeAppointmentStatus === 'checked-in' && <span className="rounded-full bg-saivie-sage px-2.5 py-1 text-xs font-semibold text-saivie-teal">In room{formatWaitTime(activeAppointment?.checkedInAt) ? ` · ${formatWaitTime(activeAppointment?.checkedInAt)}` : ''}</span>}
                      {isConsultationInProgress && <span className="rounded-full bg-saivie-sage px-2.5 py-1 text-xs font-semibold text-saivie-teal">In room{consultationDuration ? ` · ${consultationDuration}` : ''}</span>}
                      {isConsultationCompleted && <span className="rounded-full bg-saivie-sage px-2.5 py-1 text-xs font-semibold text-saivie-teal">{consultationDuration ? `Consultation · ${consultationDuration}` : 'Completed'}</span>}
                      <span className={`text-xs font-medium ${consultationNoteSaved ? 'text-[#0E6B47]' : 'text-[#6E655F]'}`}>{consultationNoteSaved ? '✓ Saved' : consultationCanSave ? 'Unsaved changes' : 'Draft'}</span>
                    </div>}
                 </div>

                 <div className={`flex flex-wrap items-center gap-3 ${patientDetailTab === 'consultation' ? 'hidden' : ''}`}>
                    <Button size="sm" variant="outline" className="rounded-full border-saivie-border bg-saivie-ivory text-saivie-plum" aria-pressed={patientDetailTab === 'surgery'} onClick={() => setPatientDetailTab('surgery')}>Surgery planning</Button>
                    <Select value={careMode} onValueChange={setCareMode}>
                      <SelectTrigger className="h-8 text-[11px] bg-saivie-ivory border-saivie-border w-[170px] font-semibold text-saivie-teal">
                        <SelectValue placeholder="Select Pathway" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hormone_care">Hormone & Cycle Care</SelectItem>
                        <SelectItem value="natural_conception">Natural Conception</SelectItem>
                        <SelectItem value="induction">Ovulation Induction</SelectItem>
                        <SelectItem value="iui">IUI Procedure Cycle</SelectItem>
                        <SelectItem value="ivf">IVF Cycle</SelectItem>
                        <SelectItem value="pregnancy">Pregnancy Care</SelectItem>
                        <SelectItem value="general">General / Gynecology</SelectItem>
                        <SelectItem value="postpartum">Postpartum Care</SelectItem>
                      </SelectContent>
                    </Select>

                    <div className="text-[11px] font-semibold text-saivie-plum bg-saivie-sage rounded px-2 py-1">
                       {careMode === 'pregnancy' && (() => {
                         if (selectedPatient.lmp) {
                           const lmpDate = new Date(selectedPatient.lmp);
                           const today = new Date();
                           const diffDays = Math.max(0, Math.floor((today.getTime() - lmpDate.getTime()) / (1000 * 60 * 60 * 24)));
                           const weeks = Math.floor(diffDays / 7);
                           const days = diffDays % 7;
                           if (weeks > 42) return 'Post-term';
                           const trimester = weeks < 13 ? 1 : weeks < 27 ? 2 : 3;
                           return `Wk ${weeks}+${days} · T${trimester}`;
                         }
                         return 'No LMP';
                       })()}
                       {careMode === 'postpartum' && (() => {
                         if (selectedPatient.lmp) {
                           const lmpDate = new Date(selectedPatient.lmp);
                           const edd = new Date(lmpDate.getTime() + 280 * 24 * 60 * 60 * 1000);
                           const today = new Date();
                           const postDays = Math.max(0, Math.floor((today.getTime() - edd.getTime()) / (1000 * 60 * 60 * 24)));
                           const postWeeks = Math.floor(postDays / 7);
                           return `PP Wk ${postWeeks}`;
                         }
                         return 'Postpartum';
                       })()}
                       {careMode !== 'pregnancy' && careMode !== 'postpartum' && `CD ${selectedPatient.cycleDay || '—'}`}
                    </div>

                    <div className="h-5 w-px bg-saivie-sage" />
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-saivie-plum" onClick={() => { setIsSearching(true); }} data-testid="button-search-header">
                       <Search className="w-3.5 h-3.5" />
                    </Button>
                 </div>
              </div>

              {/* Dynamic context strip */}
              <div className={`${isPatientOverview ? 'hidden' : 'flex'} items-center gap-3 px-5 py-1.5 bg-saivie-surface-muted/80 border-t border-saivie-border text-[11px] text-saivie-plum overflow-x-auto`}>
                 {selectedPatient.lmp && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">LMP</span> {new Date(selectedPatient.lmp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                 )}
                 {selectedPatient.lmp && careMode === 'pregnancy' && (() => {
                   const lmpDate = new Date(selectedPatient.lmp);
                   const edd = new Date(lmpDate.getTime() + 280 * 24 * 60 * 60 * 1000);
                   return <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">EDD</span> {edd.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>;
                 })()}
                 {selectedPatient.bp && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">BP</span> {selectedPatient.bp}</span>
                 )}
                 {selectedPatient.weight && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Wt</span> {selectedPatient.weight} kg</span>
                 )}
                 {selectedPatient.height && selectedPatient.weight && (() => {
                   const hm = parseFloat(selectedPatient.height) / 100;
                   if (hm > 0) {
                     const bmi = (selectedPatient.weight / (hm * hm)).toFixed(1);
                     return <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">BMI</span> {bmi}</span>;
                   }
                   return null;
                 })()}
                 {selectedPatient.hb && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Hb</span> {selectedPatient.hb} g/dL</span>
                 )}
                 {selectedPatient.referredBy && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Ref</span> {selectedPatient.referredBy}</span>
                 )}
                 {selectedPatient.vaccination && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Vacc</span> {selectedPatient.vaccination}</span>
                 )}
                 {selectedPatient.insurance && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Ins</span> {selectedPatient.insurance}</span>
                 )}
                 {selectedPatient.contraception && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Contra</span> {selectedPatient.contraception}</span>
                 )}
                 {selectedPatient.lastVisit && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Last Visit</span> {selectedPatient.lastVisit}</span>
                 )}
                 {selectedPatient.nextReview && (
                   <span className="whitespace-nowrap"><span className="font-semibold text-saivie-plum">Next</span> {selectedPatient.nextReview}</span>
                 )}
              </div>
              <div className={`${isPatientOverview ? 'hidden' : 'flex'} flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2.5 border-t border-amber-100 bg-[#fffaf2] text-[10px]`}>
                <span className="flex items-center gap-2 font-semibold text-saivie-plum"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700"><AlertCircle className="h-3 w-3" /></span>Clinical attention</span>
                <span className={`${selectedPatient.riskScore?.level === 'Critical' || selectedPatient.riskScore?.level === 'High' || selectedPatient.status === 'High Risk' ? 'text-rose-700' : 'text-saivie-plum'}`}>
                  {selectedPatient.riskScore?.level ? `${selectedPatient.riskScore.level} risk score recorded` : selectedPatient.status === 'High Risk' ? 'High-risk status recorded' : selectedPatient.status === 'Monitor' ? 'Monitoring status recorded' : 'No risk flag recorded'}
                </span>
                <span className="hidden sm:block h-4 w-px bg-amber-200" />
                <span className="font-semibold uppercase tracking-wide text-saivie-plum">Allergies</span>
                <span className="text-saivie-plum">{displayHistoryValue(patientProfileHistory.allergies ?? reportedHealthHistory.allergies) || 'No allergies recorded'}</span>
                <button type="button" onClick={() => setPatientDetailTab('record')} className="ml-auto text-saivie-teal font-semibold hover:text-saivie-teal">View history</button>
              </div>
              <nav className={`flex items-center ${patientDetailTab === 'consultation' ? 'relative flex-wrap gap-2 px-4 pb-2 md:col-start-2 md:row-start-1 md:py-2 md:pl-0' : 'min-w-0 gap-4 overflow-x-auto border-t border-saivie-border px-4'}`} aria-label="Patient workspace navigation">
                {patientDetailTab === 'consultation' ? consultationReviewOpen
                  ? <button type="button" className="min-h-10 whitespace-nowrap px-3 text-sm font-semibold text-saivie-teal" onClick={() => setPatientDetailTab('summary')}>Patient summary</button>
                  : <details className="group relative" data-testid="patient-file-menu">
                  <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 whitespace-nowrap rounded-xl border border-saivie-border bg-saivie-ivory px-3 text-sm font-semibold text-saivie-teal [&::-webkit-details-marker]:hidden">
                    Patient file <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="absolute left-0 top-full z-50 mt-1 grid min-w-48 gap-1 rounded-[18px] border border-saivie-border bg-saivie-ivory p-2 shadow-lg">
                    <button type="button" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-saivie-teal hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('summary'); event.currentTarget.closest('details')?.removeAttribute('open'); }}><ClipboardList className="h-4 w-4" />Summary</button>
                    <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('record'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Record</button>
                    <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('medicine'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Medicine</button>
                    {showMenopauseTab(careMode) && <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('menopause'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Menopause</button>}
                    {showPregnancyContext && <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('vaccines'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Vaccines</button>}
                    <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('investigations'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Investigations</button>
                    <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('surgery'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Surgery planning</button>
                    <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('postop'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Post-Op</button>
                    <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-saivie-plum hover:bg-saivie-surface-muted" onClick={(event) => { setPatientDetailTab('genome'); event.currentTarget.closest('details')?.removeAttribute('open'); }}>Genome</button>
                  </div>
                </details>
                  : <div className="flex min-w-max items-center gap-4" role="group" aria-label="Patient overview tabs">
                    {patientOverviewTabs.map((tab) => <button key={tab.id} type="button" aria-current={patientDetailTab === tab.id ? 'page' : undefined}
                      onClick={() => setPatientDetailTab(tab.id)}
                      className={`whitespace-nowrap border-b-2 py-3 text-[11px] font-medium transition-colors ${patientDetailTab === tab.id ? 'border-[#6E415F] text-[#6E415F]' : 'border-transparent text-saivie-plum hover:border-[#F2E5EB] hover:text-[#6E415F]'}`}
                      data-testid={`patient-overview-tab-${tab.id}`}>{tab.label}</button>)}
                  </div>}
                {patientDetailTab === 'consultation' && !consultationReviewOpen && activeConsultationScreenIndex < 2 && <details className="group" data-testid="consultation-context-menu">
                  <summary className={`flex min-h-10 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden ${flaggedLabResults.length ? 'border-[#EBC4BC] bg-[#F8E6E1] text-[#974946]' : 'border-saivie-border bg-saivie-ivory text-saivie-plum'}`}>
                    <Flag className="h-3.5 w-3.5" />Context · {labResultsQuery.isLoading ? 'Loading' : labResultsQuery.isError ? 'Unavailable' : `${flaggedLabResults.length} flagged`} <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="absolute right-0 top-full z-50 mt-2 max-h-[min(70vh,28rem)] w-[min(25rem,calc(100vw-2rem))] overflow-y-auto rounded-[22px] border border-saivie-border bg-saivie-ivory p-[18px] text-saivie-plum shadow-[0_12px_32px_rgba(60,40,30,0.2)]">
                    <section>
                      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E655F]">Last results{labResults[0]?.date ? ` · ${String(labResults[0].date).slice(0, 10)}` : ''}</h3>
                      {labResultsQuery.isLoading ? <p role="status" className="mt-2 text-xs">Loading results…</p>
                        : labResultsQuery.isError ? <p role="alert" className="mt-2 text-xs text-rose-700">Could not load results. <button type="button" className="underline" onClick={() => void labResultsQuery.refetch()}>Retry</button></p>
                          : flaggedLabResults.length ? <ul className="mt-2 space-y-2">{flaggedLabResults.map((result: { id: number; testName?: string; date?: string; value?: number | null; unit?: string | null; results?: unknown; status?: string }) => <li key={result.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#EBC4BC] bg-[#F8E6E1] px-3.5 py-2.5 text-sm"><span className="font-semibold">{result.testName || 'Lab result'}</span><span className="text-right font-semibold text-[#974946]">{recordedLabValue(result) || 'Value not recorded'} <span className="rounded-full bg-[#974946] px-2 py-0.5 text-[11px] font-bold text-white">{result.status}</span></span></li>)}</ul>
                            : <p className="mt-2 text-xs">No results with recorded abnormal flags.</p>}
                      {flaggedLabResults.length > 0 && <p className="mt-2 text-sm text-[#6E655F]">{Math.max(0, labResults.length - flaggedLabResults.length)} other results normal</p>}
                    </section>
                    <section className="mt-3 border-t border-saivie-border pt-3">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E655F]">Medicines</h3>
                      {medicationsQuery.isLoading ? <p role="status" className="mt-2 text-xs">Loading medicines…</p>
                        : medicationsQuery.isError ? <p role="alert" className="mt-2 text-xs text-rose-700">Could not load medicines. <button type="button" className="underline" onClick={() => void medicationsQuery.refetch()}>Retry</button></p>
                          : activeContextMedications.length ? <p className="mt-2 text-sm">{activeContextMedications.map((medication: { id: number; name: string; dose?: string; frequency?: string }) => [medication.name, medication.dose, medication.frequency].filter(Boolean).join(' ')).join(' · ')}</p>
                            : <p className="mt-2 text-sm">No active medicines recorded.</p>}
                    </section>
                  </div>
                </details>}
              </nav>
            </header>

            {patientDetailTab === 'consultation' && !consultationReviewOpen && <section aria-label="Why she is here" className="flex min-h-16 shrink-0 flex-col items-start justify-center gap-1 bg-[#7A4A6B] px-6 py-2 text-white sm:flex-row sm:items-center sm:justify-start sm:gap-4" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }} data-testid="consultation-why-banner">
              <span className="shrink-0 text-[12px] font-semibold uppercase leading-[1.4] tracking-[0.16em] text-[#F0D9E5]">Why she is here</span>
              <span className="min-w-0 whitespace-pre-wrap text-[21px] font-medium leading-[1.4]">{consultationReason}</span>
            </section>}

            {patientDetailTab === 'consultation' && !consultationReviewOpen && (flaggedLabResults.length > 0 || attentionNotes.length > 0) && <section aria-label="Needs your attention" className="flex h-9 shrink-0 items-center gap-3.5 overflow-x-auto border-b border-[#EBC4BC] bg-[#F8E6E1] px-6 text-[#974946]" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }} data-testid="consultation-flagged-results">
              <span className="shrink-0 whitespace-nowrap text-[12px] font-bold uppercase leading-[1.4] tracking-[0.14em]">⚑ Needs your attention</span>
              {flaggedLabResults.slice(0, 3).map((result: { id: number; testName?: string; status?: string; value?: number | null; unit?: string | null; results?: unknown }) =>
                <span key={result.id} className="shrink-0 whitespace-nowrap text-[15px] font-semibold leading-[1.4]">{result.testName || 'Lab result'} {recordedLabValue(result) || 'Value not recorded'} <span className="text-[12px]">{result.status}</span></span>)}
              {flaggedLabResults.length > 3 && <span className="shrink-0 whitespace-nowrap text-[14px] leading-[1.4] text-[#6E655F]">{flaggedLabResults.length - 3} other flagged results</span>}
              {attentionNotes.map((note) => <span key={note} className="shrink-0 whitespace-nowrap text-[14px] leading-[1.4] text-[#6E655F]">{note}</span>)}
            </section>}

            {patientDetailTab === 'menopause' && showMenopauseTab(careMode) && <div className="min-h-0 flex-1 overflow-y-auto bg-saivie-surface-muted p-3 sm:p-5">
              <MenopauseCare key={`${selectedPatient.id}:${activeAppointment?.id || selectedPatient.appointmentId || ''}`} patientId={selectedPatient.id}
                patientName={selectedPatient.name} audience="doctor" appointmentId={activeAppointment?.id || selectedPatient.appointmentId}
                appointmentDate={activeAppointment?.date || selectedPatient.appointmentDate}
                onConsultation={() => setPatientDetailTab('consultation')} />
            </div>}
            {patientDetailTab === 'surgery' && <SurgeryPlanningPage
              patient={{ id: selectedPatient.id, name: selectedPatient.name, lmp: selectedPatient.lmp }}
              pregnancy={showPregnancyContext}
              onConsultation={() => setPatientDetailTab('consultation')}
              onRecord={() => setPatientDetailTab('record')}
              onInvestigations={() => setPatientDetailTab('investigations')}
              onVitals={() => setPatientDetailTab('consultation')}
              appointments={appointmentHistoryQuery.data || []}
              appointmentsReady={appointmentHistoryQuery.isSuccess}
            />}
            {patientDetailTab === 'summary' && <PatientSummaryDashboard
              patient={surveyPatient}
              appointmentId={activeAppointment?.id || selectedPatient.appointmentId}
              complaint={activeAppointment?.chiefComplaint || selectedPatient.appointmentChiefComplaint || activeAppointment?.reason}
              checkInVitals={activeAppointment?.vitals || selectedPatient.appointmentVitals}
              visits={visitHistory}
              pregnancyData={{ patient: surveyPatient || selectedPatient, appointments: appointmentHistoryQuery.data || [], visits: visitHistory, labs: labResults,
                documents: patientDocumentsQuery.data || [], ready: appointmentHistoryQuery.isSuccess && visitHistoryQuery.isSuccess && labResultsQuery.isSuccess && patientDocumentsQuery.isSuccess }}
              onProfile={() => setPregnancyProfileOpen(true)}
              onVitals={activeAppointment?.date === indiaToday() &&
                !activeAppointment?.seenAt && !activeAppointment?.completedAt &&
                ["scheduled", "booked", "confirmed", "checked-in"].includes(String(activeAppointment?.status).toLowerCase()) &&
                !/lab|usg|ultrasound/i.test(String(activeAppointment?.type)) ? () => setPregnancyVitalsOpen(true) : undefined}
              trail={visitTrail(visitHistory, measurementAppointments, patientDocumentsQuery.data || [])}
              onRecord={() => setPatientDetailTab('record')}
              labs={labResults}
              bpLogs={bpLogsData}
              weightLogs={weightLogs}
              medications={medications}
              pregnancy={showPregnancyContext}
              pregnancyContext={pregnancyContext}
              conceptionSection={<ConceptionHistory key={consultationSurveyKey} patientId={selectedPatient.id}
                history={surveyPatient?.history} lmp={selectedPatient.lmp} appointmentId={activeAppointment?.id || selectedPatient.appointmentId} />}
              sources={[
                { label: 'Visit history', query: visitHistoryQuery },
                { label: 'Appointment history', query: appointmentHistoryQuery },
                { label: 'Reports', query: patientDocumentsQuery },
                { label: 'Blood pressure', query: bpLogsQuery },
                { label: 'Weight', query: weightLogsQuery },
                { label: 'Lab results', query: labResultsQuery },
                { label: 'Medications', query: medicationsQuery },
                { label: 'Patient survey', query: patientsQuery },
              ].map(({ label, query }) => ({ label, loading: query.isLoading, failed: query.isError, retry: () => { void query.refetch(); } }))}
              onConsultation={() => setPatientDetailTab('consultation')}
            />}
            {pregnancyProfileOpen && <ReceptionPatientEdit key={selectedPatient.id} patient={selectedPatient} onClose={() => setPregnancyProfileOpen(false)} />}
            {consultationHistoryOpen && <ConsultationHistoryEdit key={selectedPatient.id} patient={selectedPatient} careMode={careMode}
              onClose={() => setConsultationHistoryOpen(false)} onSaved={() => {
                setHistoryConfirmed(false);
                const refreshed = queryClient.getQueryData<Record<string, unknown>[]>(['/api/patients', clinicianProvider?.id])?.find((patient) => patient.id === selectedPatient.id);
                if (refreshed) setSelectedPatient((patient: any) => patient?.id === refreshed.id
                  ? { ...patient, history: refreshed.history, contraception: refreshed.contraception } : patient);
              }} />}
            {pregnancyVitalsOpen && activeAppointment && <ReceptionVitalsDialog key={activeAppointment.id} appointment={activeAppointment}
              patient={selectedPatient} onClose={() => { setPregnancyVitalsOpen(false); void appointmentHistoryQuery.refetch(); }} />}

            {patientDetailTab === 'record' && (
              <div className="min-h-0 flex-1 overflow-y-auto bg-saivie-surface-muted">
                <div className="px-3 pt-3">
                  <PatientReportsList pregnancy={showPregnancyContext} patientId={selectedPatient.id} documents={Array.isArray(patientDocumentsQuery.data) ? patientDocumentsQuery.data : []} isLoading={patientDocumentsQuery.isLoading} isError={patientDocumentsQuery.isError} onRetry={() => { void patientDocumentsQuery.refetch(); }} onDelete={(id) => deletePatientReport(selectedPatient.id, id)} />
                </div>
                <PatientVisitTimeline pregnancy={showPregnancyContext} visits={visitTrail(visitHistory, appointmentHistoryQuery.data || [], patientDocumentsQuery.data || [])}
                  onNewRecord={() => setPatientDetailTab('consultation')}
                  patient={surveyPatient || selectedPatient}
                  isLoading={visitHistoryQuery.isLoading || appointmentHistoryQuery.isLoading || patientDocumentsQuery.isLoading}
                  isError={visitHistoryQuery.isError || appointmentHistoryQuery.isError || patientDocumentsQuery.isError}
                  onRetry={() => { void visitHistoryQuery.refetch(); void appointmentHistoryQuery.refetch(); void patientDocumentsQuery.refetch(); }} />
                <DiagnosisHistory pregnancy={showPregnancyContext} patientId={selectedPatient.id} onAdd={() => setPatientDetailTab('consultation')} />
              </div>
            )}

            {patientDetailTab === 'consultation' && (
              <>
              <div className={`min-h-0 flex-1 overflow-y-auto bg-saivie-surface-muted p-3 md:p-0 ${consultationReviewOpen ? 'hidden' : ''}`}>
                <div className="mx-auto max-w-[1600px] space-y-4">
                  <details className="rounded-lg border border-saivie-border bg-saivie-ivory p-3 md:hidden">
                    <summary className="cursor-pointer text-xs font-semibold text-saivie-teal">Patient context &amp; vitals</summary>
                    <div className="mt-3 space-y-3">
                      <dl className="grid grid-cols-2 gap-3 text-xs text-saivie-plum">
                        <div><dt className="font-semibold">LMP</dt><dd className="mt-1">{selectedPatient.lmp ? String(selectedPatient.lmp).slice(0, 10) : 'Not recorded'}</dd></div>
                        <div><dt className="font-semibold">Cycle length</dt><dd className="mt-1">{selectedPatient.cycleLength ? `${selectedPatient.cycleLength} days` : 'Not recorded'}</dd></div>
                        <div><dt className="font-semibold">Blood group</dt><dd className="mt-1">{selectedPatient.bloodGroup || selectedPatient.history?.obstetric?.bloodGroup || 'Not recorded'}</dd></div>
                      </dl>
                      <p className="text-xs text-saivie-plum">Allergies: {selectedPatient.history?.allergies?.join(', ') || 'Not recorded'}</p>
                      <p className="text-xs text-saivie-plum">Risk: {selectedPatient.riskScore?.level || (selectedPatient.status === 'High Risk' ? 'High' : 'Not recorded')}</p>
                      {showPregnancyContext && <p className="text-xs text-saivie-plum">{pregnancyContext ? `${pregnancyContext.weeks}w ${pregnancyContext.days}d · EDD ${pregnancyContext.dueDate} (LMP estimate)` : 'Valid LMP required for pregnancy dating'}</p>}
                      <section className="rounded-lg border border-saivie-border bg-saivie-ivory p-3" aria-label="Today's vitals" data-testid="consultation-mobile-todays-vitals">
                        <h3 className="text-xs font-semibold text-saivie-teal">Today’s vitals</h3>
                        <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-saivie-plum">
                          <div><dt className="text-[10px]">BP</dt><dd className="font-semibold">{patientVitals.bp || 'Not recorded'}</dd></div>
                          <div><dt className="text-[10px]">Pulse</dt><dd className="font-semibold">{patientVitals.pulse ? `${patientVitals.pulse} bpm` : 'Not recorded'}</dd></div>
                          <div><dt className="text-[10px]">Weight</dt><dd className="font-semibold">{patientVitals.weight ? `${patientVitals.weight} kg` : 'Not recorded'}</dd></div>
                          <div><dt className="text-[10px]">Temp</dt><dd className="font-semibold">{patientVitals.temp || patientVitals.temperature ? `${patientVitals.temp || patientVitals.temperature}°C` : 'Not recorded'}</dd></div>
                        </dl>
                      </section>
                      <IntakeSummaryActions patient={surveyPatient} appointmentId={consultationAppointmentId} weightLogs={weightLogs} bpLogs={bpLogsData} checkInVitals={activeAppointment?.vitals} hpvClinicStatus={selectedHpvClinicStatus} />
                    </div>
                  </details>

                  {/* COLUMN 2: CLINICAL WORKSPACE & SPECIALTY CANVAS */}
                  <section className="min-w-0 rounded-lg border border-saivie-border bg-saivie-ivory shadow-sm md:rounded-none md:border-0 md:bg-transparent md:shadow-none 2xl:rounded-lg 2xl:border 2xl:bg-saivie-ivory 2xl:shadow-sm">
                    <div className="min-w-0">
                      <div className="min-h-[280px] px-4 py-[10px] sm:px-6">
                        {activeConsultationScreenIndex === 0 && (
                          <div className="space-y-[10px]" data-testid="consultation-reason-screen">
                            <section className={`rounded-[24px] px-5 py-3.5 text-white ${isPcosConsultation ? 'bg-[#7A4A6B]' : 'bg-[#252822]'}`} data-testid="consultation-reason-entry">
                              <div className="flex items-center justify-between gap-3">
                                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F0D9E5]">
                                  Chief complaint · {activeAppointment?.chiefComplaint || activeAppointment?.reason || selectedPatient.appointmentChiefComplaint ? 'from booking, reception' : 'from patient file'}
                                </p>
                                <Button type="button" variant="outline" aria-pressed={reasonConfirmed}
                                  className={`shrink-0 rounded-xl border-0 font-semibold ${isPcosConsultation ? 'h-12 px-5 text-[17px]' : 'h-10 px-4 text-sm'} ${reasonConfirmed ? 'bg-[#E8F7EF] text-[#0E6B47] hover:bg-[#E8F7EF] hover:text-[#0E6B47]' : 'bg-[#FEFAF6] text-[#6A3B5C] hover:bg-[#F4E8EE] hover:text-[#6A3B5C]'}`}
                                  onClick={() => setReasonConfirmed(true)}>
                                  <Check className="mr-1.5 h-4 w-4" />Looks right
                                </Button>
                              </div>
                              <label htmlFor="consultation-first-impression" className="sr-only">Chief complaint</label>
                              <div className="mt-2 flex items-center gap-[10px]">
                                <Textarea
                                  id="consultation-first-impression"
                                  value={soapSubjectiveDraft}
                                  onChange={(event) => { setSoapSubjectiveDraft(event.target.value); setReasonConfirmed(false); }}
                                  placeholder="Enter the reason for today’s visit"
                                  className={`min-h-12 min-w-0 flex-1 resize-none text-white placeholder:text-white/55 focus-visible:ring-[#F0D9E5] ${isPcosConsultation ? 'rounded-none border-0 bg-transparent px-0 py-1 text-[22px] font-medium shadow-none md:text-[22px]' : 'rounded-xl border border-white/35 bg-white/[0.12] px-4 py-2.5 text-base font-medium md:text-lg'}`}
                                  data-testid="input-consultation-first-impression"
                                />
                                <Button type="button" variant="outline" size="icon" aria-label="Dictate complaint" title={isRecording ? 'Stop dictation' : 'Dictate complaint'}
                                  onClick={toggleVoiceCapture} disabled={isTranscribing}
                                  className={`h-12 w-12 shrink-0 rounded-xl border-white/50 bg-transparent p-0 text-white hover:bg-white/10 hover:text-white ${isRecording ? 'border-[#EBC4BC] bg-[#F8E6E1]/15 text-[#F0D9E5]' : ''}`}
                                  data-testid="button-consultation-dictate">
                                  <Mic className="h-5 w-5" />
                                </Button>
                              </div>
                              {soapTranscript && <p className="mt-2 text-xs text-white/70">Dictation draft</p>}
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className={`mr-1 text-white/75 ${isPcosConsultation ? 'text-[15px]' : 'text-[13px]'}`}>How long?</span>
                                {reasonDurationOptions.map((duration) => (
                                  <button key={duration} type="button" aria-pressed={reasonDuration === duration}
                                    onClick={() => {
                                      const next = reasonDuration === duration ? '' : duration;
                                      setReasonDuration(next);
                                      updateReasonNoteSection('Duration', next);
                                    }}
                                    className={`rounded-[14px] border transition-colors ${isPcosConsultation ? 'min-h-12 px-[18px] text-[17px]' : 'min-h-11 px-3 text-sm font-semibold'} ${reasonDuration === duration ? 'border-[#FEFAF6] bg-[#FEFAF6] font-semibold text-[#6A3B5C]' : 'border-white/35 bg-transparent text-white hover:bg-white/10'}`}>
                                    {duration}{reasonDuration === duration && <Check className="ml-1 inline h-3 w-3" />}
                                  </button>
                                ))}
                                                                {showPregnancyContext && (
                                  <div role="group" aria-label="Pregnancy plan" data-testid="toggle-pregnancy-plan" className="ml-auto flex rounded-[14px] border border-white/40 p-0.5">
                                    {([['continue', 'Continue pregnancy'], ['terminate', 'Termination']] as const).map(([choice, label]) => {
                                      const active = choice === 'terminate' ? isTerminationConsultation : !isTerminationConsultation;
                                      return (
                                        <button key={choice} type="button" aria-pressed={active}
                                          onClick={() => {
                                            setPregnancyPlanChoice(choice);
                                            setReasonConfirmed(false);
                                            const sentence = /\n?Wants to discuss ending the pregnancy\.?/i;
                                            setSoapSubjectiveDraft((current) => choice === 'terminate'
                                              ? (sentence.test(current) ? current : current.trim() ? `${current.trim()}\nWants to discuss ending the pregnancy.` : 'Wants to discuss ending the pregnancy.')
                                              : current.replace(sentence, '').trim());
                                          }}
                                          className={`min-h-10 rounded-[11px] px-3 text-sm font-semibold ${active ? 'bg-[#FEFAF6] text-[#4A2A40]' : 'text-white hover:bg-white/10'}`}>
                                          {label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </section>

                            <div className={`grid lg:grid-cols-2 ${isPcosConsultation ? 'items-stretch gap-[14px]' : 'items-start gap-[10px]'}`}>
                              {isPerimenopauseConsultation ? (
                                <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-menopause-symptoms">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-sm font-semibold text-saivie-plum">Symptoms · how bad is each?</h3>
                                    {ratedMenopauseSymptoms.length > 0 && <span className="rounded-full bg-[#F4E8EE] px-3 py-1 text-xs font-semibold text-[#6A3B5C]">
                                      Total {menopauseSymptomScore} · descriptive only
                                    </span>}
                                  </div>
                                  <p className="mt-1 text-[10px] text-[#6E655F]">Patient-reported severity; this total is not a validated diagnostic score.</p>
                                  <div className="mt-3 space-y-3">
                                    {menopauseReasonSymptoms.map((symptom) => (
                                      <div key={symptom.key} className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-saivie-plum">{symptom.label}</span>
                                        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${symptom.label} severity`}>
                                          {menopauseReasonSeverityOptions.map((rating) => (
                                            <button key={rating} type="button" aria-pressed={menopauseSymptomRatings[symptom.key] === rating}
                                              onClick={() => setMenopauseSymptomRating(symptom.key, rating)}
                                              className={`min-h-9 rounded-lg border px-2.5 text-[11px] font-medium ${menopauseSymptomRatings[symptom.key] === rating ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                              {menopauseSymptomRatings[symptom.key] === rating && <Check className="mr-1 inline h-3 w-3" />}{rating}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                  <p className="mt-3 text-[10px] text-saivie-plum">Ratings are recorded in today’s visit note.</p>
                                </section>
                              ) : !isPcosConsultation && !isDischargeConsultation && !isEndometriosisConsultation ? (
                              <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-red-flags">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h3 className="text-sm font-semibold text-saivie-plum">{isTerminationConsultation ? 'Safety first · any red flags?' : isPcosConsultation ? 'Urgent symptoms to review' : 'Any red flags?'}</h3>
                                  <button type="button" aria-pressed={noReasonRedFlags} onClick={chooseNoReasonFlags}
                                    className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${noReasonRedFlags ? 'bg-[#E8F7EF] text-[#0E6B47]' : 'border border-saivie-border bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                    <Check className="mr-1 inline h-3.5 w-3.5" />{isPostpartumConsultation ? 'None of the red flags' : isPcosConsultation || isPerimenopauseConsultation ? 'None reported' : 'None of these'}
                                  </button>
                                </div>
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {reasonRedFlagOptions.map((flag) => {
                                    const selected = selectedReasonRedFlags.includes(flag);
                                    return <button key={flag} type="button" aria-pressed={selected} onClick={() => toggleReasonFlag(flag)}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#EBC4BC] bg-[#F8E6E1] text-[#974946]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{flag}
                                    </button>;
                                  })}
                                </div>
                                {isTerminationConsultation && (
                                  <div className="mt-4 border-t border-saivie-border pt-3" data-testid="consultation-termination-privacy">
                                    <h3 className="text-sm font-semibold text-saivie-plum">Privacy for this visit</h3>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                      {terminationPrivacyOptions.map((option) => {
                                        const selected = terminationPrivacy.includes(option);
                                        return <button key={option} type="button" aria-pressed={selected}
                                          onClick={() => toggleTerminationItem(option, terminationPrivacy, setTerminationPrivacy, 'Privacy')}
                                          className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#B8DCCB] bg-[#E8F7EF] text-[#0E6B47]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                          {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{option}
                                        </button>;
                                      })}
                                    </div>
                                  </div>
                                )}
                              </section>
                              ) : null}

                              {isPcosConsultation && <PcosCycleHistory patientId={selectedPatient.id} lmp={pcosLmp} typicalCycle={pcosTypicalCycleLength} regularity={pcosCycleRegularity} />}

                              {isPerimenopauseConsultation ? (
                                <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-menopause-cycle-and-safety">
                                  <h3 className="text-sm font-semibold text-saivie-plum">Periods lately</h3>
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    {['Regular', 'Irregular', 'Missed some', 'Heavier'].map((pattern) => (
                                      <button key={pattern} type="button" aria-pressed={menopausePeriodPatterns.includes(pattern)}
                                        onClick={() => toggleMenopausePeriodPattern(pattern)}
                                        className={`min-h-10 rounded-xl border px-3 text-xs font-medium ${menopausePeriodPatterns.includes(pattern) ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                        {menopausePeriodPatterns.includes(pattern) && <Check className="mr-1 inline h-3.5 w-3.5" />}{pattern}
                                      </button>
                                    ))}
                                  </div>
                                  <h3 className="mt-4 text-sm font-semibold text-saivie-plum">Any red flags?</h3>
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    {reasonRedFlagOptions.map((flag) => {
                                      const selected = selectedReasonRedFlags.includes(flag);
                                      return <button key={flag} type="button" aria-pressed={selected} onClick={() => toggleReasonFlag(flag)}
                                        className={`min-h-10 rounded-xl border px-3 text-xs font-medium ${selected ? 'border-[#EBC4BC] bg-[#F8E6E1] text-[#974946]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                        {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{flag}
                                      </button>;
                                    })}
                                    <button type="button" aria-pressed={noReasonRedFlags} onClick={chooseNoReasonFlags}
                                      className={`min-h-10 rounded-xl border px-3 text-xs font-medium ${noReasonRedFlags ? 'border-[#B8DCCB] bg-[#E8F7EF] text-[#0E6B47]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {noReasonRedFlags && <Check className="mr-1 inline h-3.5 w-3.5" />}None reported
                                    </button>
                                  </div>
                                  {selectedReasonRedFlags.some((flag) => ['Bleeding after sex', 'Bleeding between periods', 'Very heavy bleeding', 'Pelvic pain'].includes(flag)) && (
                                    <p role="alert" className="mt-3 rounded-xl border border-[#EBC4BC] bg-[#F8E6E1] p-3 text-xs text-[#873C35]">
                                      New or unexplained bleeding and other concerning symptoms need clinical assessment. For severe pain, heavy bleeding, fainting or feeling very unwell, seek urgent in-person care.
                                    </p>
                                  )}
                                  {selectedReasonRedFlags.includes('Thoughts of self-harm') && (
                                    <p role="alert" className="mt-2 rounded-xl border border-[#EBC4BC] bg-[#F8E6E1] p-3 text-xs text-[#873C35]">
                                      If the patient feels unsafe or might harm themselves, seek emergency help now, contact local emergency services and a trusted person.
                                    </p>
                                  )}
                                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-saivie-border pt-3">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655F]">Contraception &amp; history · from record</p>
                                      <p className="mt-1 text-xs text-saivie-plum">{perimenopauseHistorySummary || 'No contraception or medical history recorded.'}</p>
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                    <Button type="button" variant="outline" size="sm" onClick={() => setConsultationHistoryOpen(true)}>Edit</Button>
                                    <Button type="button" size="sm" aria-pressed={historyConfirmed}
                                      className="h-9 bg-[#E8F7EF] px-3 text-xs text-[#0E6B47] hover:bg-[#D5F0E2]"
                                      onClick={() => setHistoryConfirmed((confirmed) => !confirmed)}>
                                      <Check className="mr-1 h-3.5 w-3.5" />{historyConfirmed ? 'Confirmed' : 'Correct'}
                                    </Button>
                                    </div>
                                  </div>
                                </section>
                              ) : isEndometriosisConsultation ? (
                              <>
                              <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-endometriosis-impact">
                                <h3 className="text-sm font-semibold text-saivie-plum">Pain, impact and fertility</h3>
                                {endoAttributeGroups.map(({ key, options }) => (
                                  <div key={key} className="mt-3">
                                    <p className="text-xs font-semibold text-[#6E655F]">{key}</p>
                                    <div className="mt-1.5 flex flex-wrap gap-2">
                                      {options.map((option) => {
                                        const selected = endoAttributes[key] === option;
                                        return <button key={option} type="button" aria-pressed={selected} onClick={() => chooseEndoAttribute(key, option)}
                                          className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                          {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{option}
                                        </button>;
                                      })}
                                    </div>
                                  </div>
                                ))}
                                <p className="mt-3 text-xs font-semibold text-[#6E655F]">History</p>
                                <div className="mt-1.5 flex flex-wrap gap-2">
                                  {endoHistoryOptions.map((item) => {
                                    const selected = endoHistory.includes(item);
                                    return <button key={item} type="button" aria-pressed={selected}
                                      onClick={() => toggleTerminationItem(item, endoHistory, setEndoHistory, 'History')}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{item}
                                    </button>;
                                  })}
                                </div>
                              </section>
                              <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-endometriosis-symptoms">
                                <h3 className="text-sm font-semibold text-saivie-plum">Pain pattern · tap to add</h3>
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {reasonSymptomOptions.map((symptom) => {
                                    const selected = pregnancySymptomSelections.includes(symptom);
                                    return <button key={symptom} type="button" aria-pressed={selected} onClick={() => toggleReasonSymptom(symptom)}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{symptom}
                                    </button>;
                                  })}
                                </div>
                                <h3 className="mt-4 text-sm font-semibold text-saivie-plum">Red flags</h3>
                                <div className="mt-3 flex flex-wrap gap-2" data-testid="consultation-red-flags">
                                  {reasonRedFlagOptions.map((flag) => {
                                    const selected = selectedReasonRedFlags.includes(flag);
                                    return <button key={flag} type="button" aria-pressed={selected} onClick={() => toggleReasonFlag(flag)}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#EBC4BC] bg-[#F8E6E1] text-[#974946]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{flag}
                                    </button>;
                                  })}
                                  <button type="button" aria-pressed={noReasonRedFlags} onClick={chooseNoReasonFlags}
                                    className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${noReasonRedFlags ? 'border-[#B8DCCB] bg-[#E8F7EF] text-[#0E6B47]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                    {noReasonRedFlags && <Check className="mr-1 inline h-3.5 w-3.5" />}None of these
                                  </button>
                                </div>
                              </section>
                              </>
                              ) : isDischargeConsultation ? (
                              <>
                              <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-discharge-description">
                                <h3 className="text-sm font-semibold text-saivie-plum">Describe the discharge</h3>
                                {dischargeAttributeGroups.map(({ key, options }) => (
                                  <div key={key} className="mt-3">
                                    <p className="text-xs font-semibold text-[#6E655F]">{key}</p>
                                    <div className="mt-1.5 flex flex-wrap gap-2">
                                      {options.map((option) => {
                                        const selected = dischargeAttributes[key] === option;
                                        return <button key={option} type="button" aria-pressed={selected} onClick={() => chooseDischargeAttribute(key, option)}
                                          className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                          {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{option}
                                        </button>;
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </section>
                              <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-discharge-symptoms">
                                <h3 className="text-sm font-semibold text-saivie-plum">Other symptoms · tap to add</h3>
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {reasonSymptomOptions.map((symptom) => {
                                    const selected = pregnancySymptomSelections.includes(symptom);
                                    return <button key={symptom} type="button" aria-pressed={selected} onClick={() => toggleReasonSymptom(symptom)}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{symptom}
                                    </button>;
                                  })}
                                </div>
                                <h3 className="mt-4 text-sm font-semibold text-saivie-plum">Red flags</h3>
                                <div className="mt-3 flex flex-wrap gap-2" data-testid="consultation-red-flags">
                                  {reasonRedFlagOptions.map((flag) => {
                                    const selected = selectedReasonRedFlags.includes(flag);
                                    return <button key={flag} type="button" aria-pressed={selected} onClick={() => toggleReasonFlag(flag)}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#EBC4BC] bg-[#F8E6E1] text-[#974946]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{flag}
                                    </button>;
                                  })}
                                  <button type="button" aria-pressed={noReasonRedFlags} onClick={chooseNoReasonFlags}
                                    className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${noReasonRedFlags ? 'border-[#B8DCCB] bg-[#E8F7EF] text-[#0E6B47]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                    {noReasonRedFlags && <Check className="mr-1 inline h-3.5 w-3.5" />}None of these
                                  </button>
                                </div>
                                <h3 className="mt-4 text-sm font-semibold text-saivie-plum">Risk</h3>
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {dischargeRiskOptions.map((risk) => {
                                    const selected = dischargeRisks.includes(risk);
                                    return <button key={risk} type="button" aria-pressed={selected}
                                      onClick={() => toggleTerminationItem(risk, dischargeRisks, setDischargeRisks, 'Risk factors')}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{risk}
                                    </button>;
                                  })}
                                </div>
                              </section>
                              </>
                              ) : isTerminationConsultation ? (
                              <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4 lg:order-first" data-testid="consultation-termination-wishes">
                                <h3 className="text-sm font-semibold text-saivie-plum">What does she want?</h3>
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {terminationWishOptions.map((wish) => {
                                    const selected = terminationWish === wish;
                                    return <button key={wish} type="button" aria-pressed={selected} onClick={() => chooseTerminationWish(wish)}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{wish}
                                    </button>;
                                  })}
                                </div>
                                <h3 className="mt-4 text-sm font-semibold text-[#6E655F]">Counselling · tap what was covered</h3>
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {terminationCounsellingOptions.map((item) => {
                                    const selected = terminationCounselling.includes(item);
                                    return <button key={item} type="button" aria-pressed={selected}
                                      onClick={() => toggleTerminationItem(item, terminationCounselling, setTerminationCounselling, 'Counselling')}
                                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#B8DCCB] bg-[#E8F7EF] text-[#0E6B47]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{item}
                                    </button>;
                                  })}
                                </div>
                                <div className="mt-4 flex items-center justify-between gap-2">
                                  <label htmlFor="termination-consent-note" className="text-sm font-semibold text-[#6E655F]">✦ Note from your taps · edit if needed</label>
                                  <button type="button" data-testid="button-termination-consent-draft"
                                    onClick={() => {
                                      const draft = readTerminationSop().consentNote;
                                      setTerminationConsent(draft);
                                      updateReasonNoteSection('Consent', draft);
                                    }}
                                    className="min-h-9 rounded-lg border border-[#E6DECF] px-3 text-xs font-semibold text-saivie-plum hover:bg-saivie-surface-muted">
                                    Use SOP text
                                  </button>
                                </div>
                                <Textarea id="termination-consent-note" value={terminationConsent} data-testid="input-termination-consent"
                                  onChange={(event) => { setTerminationConsent(event.target.value); updateReasonNoteSection('Consent', event.target.value.trim()); }}
                                  placeholder="Reason for termination, methods explained, and the method she chose, in her words and yours"
                                  className="mt-2 min-h-20 text-sm" />
                                <p className="mt-3 text-xs text-[#6E655F]">This is her decision. Nothing here is a verdict, and she can change her mind at any point.</p>
                              </section>
                              ) : (
                              <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-other-symptoms">
                                <h3 className={isPcosConsultation ? "text-[15px] font-semibold text-[#6E655F]" : "text-sm font-semibold text-saivie-plum"}>{isPostpartumConsultation ? 'Other concerns · tap to add' : isPcosConsultation ? 'Symptoms · tap to add' : 'Other symptoms · tap to add'}</h3>
                                <div className={`${isPcosConsultation ? 'mt-2' : 'mt-3'} flex flex-wrap gap-2`}>
                                  {reasonSymptomOptions.map((symptom) => {
                                    const selected = pregnancySymptomSelections.includes(symptom);
                                    return <button key={symptom} type="button" aria-pressed={selected} onClick={() => toggleReasonSymptom(symptom)}
                                      className={`min-h-11 border ${isPcosConsultation ? 'rounded-[14px] px-4 text-base' : 'rounded-xl px-3 text-sm font-medium'} ${selected ? `border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C] ${isPcosConsultation ? 'font-semibold' : ''}` : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{symptom}
                                    </button>;
                                  })}
                                </div>
                                {pregnancySymptomSelections.some((symptom) => (isPostpartumConsultation
                                  ? ['Wound pain', 'Poor sleep', 'Tired', 'Feeding trouble', 'Mood low', 'Dizziness'].includes(symptom)
                                  : isPcosConsultation
                                    ? reasonSymptomOptions.includes(symptom)
                                    : ['Vomiting', 'Bleeding P/V', 'Spotting P/V', 'Pain abdomen'].includes(symptom))) && (
                                  <Input value={pregnancySymptomDetails} onChange={(event) => {
                                    const value = event.target.value;
                                    setPregnancySymptomDetails(value);
                                    updateReasonNoteSection('Symptoms selected', [pregnancySymptomSelections.join(', '), value.trim() ? `Details: ${value.trim()}` : ''].filter(Boolean).join(' · '));
                                  }}
                                    placeholder={isPostpartumConsultation ? "When did it start? Add relevant details" : isPcosConsultation ? "Add duration, pattern or impact" : "Since when and how often?"}
                                    className="mt-3 h-10 text-xs" data-testid="input-pregnancy-symptom-details" />
                                )}
                                {!isPcosConsultation && <p className="mt-3 text-[10px] text-saivie-plum">Selected symptoms are added to the visit note.</p>}
                                {isPcosConsultation && <div className="mt-2" data-testid="consultation-pcos-pregnancy-planning">
                                  <h3 className="text-[15px] font-semibold text-[#6E655F]">Planning a pregnancy?</h3>
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    {['Not now', 'Within a year', 'Trying now'].map((plan) => (
                                      <button key={plan} type="button" aria-pressed={pcosPregnancyPlan === plan}
                                        onClick={() => {
                                          const next = pcosPregnancyPlan === plan ? '' : plan;
                                          setPcosPregnancyPlan(next);
                                          updateReasonNoteSection('Pregnancy plans', next);
                                        }}
                                        className={`min-h-11 rounded-[14px] border px-4 text-base ${pcosPregnancyPlan === plan ? 'border-[#7A4A6B] bg-[#F4E8EE] font-semibold text-[#6A3B5C]' : 'border-[#E6DECF] bg-saivie-ivory text-[#2A2622] hover:bg-saivie-surface-muted'}`}>
                                        {pcosPregnancyPlan === plan && <Check className="mr-1 inline h-3.5 w-3.5" />}{plan}
                                      </button>
                                    ))}
                                    <button type="button" onClick={() => toggleCopilotQuestion('How have your cycle lengths and regularity changed over time?')}
                                      className="min-h-11 rounded-[14px] border border-dashed border-[#7A4A6B] bg-[#FFFBF7] px-4 text-base text-[#6A3B5C] hover:bg-[#F4E8EE]">
                                      ✦ Cycle regularity?
                                    </button>
                                  </div>
                                </div>}
                              </section>
                              )}

                            </div>

                            {!isPerimenopauseConsultation && <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory px-4 py-3" data-testid="consultation-history-summary">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E655F]">History · from record</p>
                                  <p className={`mt-1 font-medium leading-relaxed text-saivie-plum ${isPcosConsultation ? 'text-lg' : 'text-base'}`}>
                                    {isPostpartumConsultation
                                      ? postpartumReasonHistorySummary || 'No postpartum, medical or surgical history recorded.'
                                      : isPcosConsultation
                                        ? pcosReasonHistorySummary || 'No cycle, medical, surgical or family history recorded.'
                                      : reasonHistorySummary || 'No medical or surgical history recorded.'}
                                  </p>
                                  {isPostpartumConsultation && postpartumDeliveryQuery.isLoading && <p role="status" className="mt-1 text-[10px] text-[#6E655F]">Loading delivery history…</p>}
                                  {isPostpartumConsultation && postpartumDeliveryQuery.isError && <p role="alert" className="mt-1 text-[10px] text-rose-700">Delivery history could not be loaded. <Button type="button" variant="link" size="sm" className="h-auto p-0 text-[10px]" onClick={() => void postpartumDeliveryQuery.refetch()}>Retry</Button></p>}
                                </div>
                                <div className="flex shrink-0 gap-2">
                                  <Button type="button" variant="outline" size="sm" className={`rounded-[14px] border-[#DDD3C2] ${isPcosConsultation ? 'h-12 px-[18px] text-base' : 'h-10 px-4 text-sm'}`} onClick={() => setConsultationHistoryOpen(true)}>Edit</Button>
                                  <Button type="button" size="sm" aria-pressed={historyConfirmed}
                                    className={`rounded-[14px] ${isPcosConsultation ? 'h-12 border border-[#7A4A6B] bg-[#F4E8EE] px-[18px] text-base text-[#6A3B5C] hover:bg-[#F4E8EE]' : 'h-10 bg-[#E8F7EF] px-4 text-sm text-[#0E6B47] hover:bg-[#D5F0E2]'}`}
                                    onClick={() => setHistoryConfirmed((confirmed) => !confirmed)}>
                                    <Check className="mr-1 h-4 w-4" />{historyConfirmed ? 'Confirmed' : 'Correct'}
                                  </Button>
                                </div>
                              </div>
                            </section>}

                            {isPcosConsultation && <section className="rounded-[22px] border border-saivie-border bg-saivie-ivory p-4" data-testid="consultation-red-flags">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-sm font-semibold text-saivie-plum">Urgent symptoms to review</h3>
                                <button type="button" aria-pressed={noReasonRedFlags} onClick={chooseNoReasonFlags}
                                  className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${noReasonRedFlags ? 'bg-[#E8F7EF] text-[#0E6B47]' : 'border border-saivie-border bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                  <Check className="mr-1 inline h-3.5 w-3.5" />None reported
                                </button>
                              </div>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {reasonRedFlagOptions.map((flag) => {
                                  const selected = selectedReasonRedFlags.includes(flag);
                                  return <button key={flag} type="button" aria-pressed={selected} onClick={() => toggleReasonFlag(flag)}
                                    className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${selected ? 'border-[#EBC4BC] bg-[#F8E6E1] text-[#974946]' : 'border-[#E6DECF] bg-saivie-ivory text-saivie-plum hover:bg-saivie-surface-muted'}`}>
                                    {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}{flag}
                                  </button>;
                                })}
                              </div>
                            </section>}

                            {isFollowUpVisit && previousVisit && (
                              <div className="rounded-md border border-saivie-border bg-saivie-ivory p-3" data-testid="follow-up-context">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-saivie-teal">Follow-up visit</p>
                                  <span className="text-[10px] text-saivie-plum">Previous visit {new Date(previousVisit.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                </div>
                                {(previousVisit.chiefComplaint || previousVisit.subjective) && <p className="mt-2 text-xs text-saivie-plum"><span className="font-semibold">Previous concern:</span> {previousVisit.chiefComplaint || previousVisit.subjective}</p>}
                                {(previousVisit.assessment || previousVisit.diagnosis) && <p className="mt-1 text-xs text-saivie-plum"><span className="font-semibold">Previous assessment:</span> {previousVisit.assessment || previousVisit.diagnosis}</p>}
                                {previousVisit.planNotes && <p className="mt-1 text-xs text-saivie-plum"><span className="font-semibold">Previous plan:</span> {previousVisit.planNotes}</p>}
                                <label className="mt-3 block text-xs font-semibold text-saivie-plum">Since the last visit, how has the patient responded?
                                  <Textarea value={treatmentResponseDraft} onChange={(event) => setTreatmentResponseDraft(event.target.value)} placeholder="Response, adherence, side effects" className="mt-1.5 min-h-[72px] border-saivie-border bg-saivie-ivory text-xs font-normal" data-testid="input-treatment-response" />
                                </label>
                                <Button type="button" variant="outline" size="sm" className="mt-2 h-8 text-[10px]" disabled={!treatmentResponseDraft.trim()} onClick={addFollowUpResponseToNote} data-testid="button-add-treatment-response">Add reviewed response to today’s note</Button>
                              </div>
                            )}
                          </div>
                        )}

                        {consultationStep === 'examine' && (
                          <div className="space-y-4">
                            {visitHistoryQuery.isError ? <p role="alert" className="text-xs text-red-700">Unable to load this visit’s examination. <button type="button" className="underline" onClick={() => visitHistoryQuery.refetch()}>Retry</button></p>
                              : visitHistoryQuery.isLoading ? <p role="status" className="text-xs">Loading this visit’s examination…</p>
                              : showTerminationPanel ? <TerminationExamination key={consultationSurveyKey} value={terminationDraft}
                                onChange={(value) => setTerminationEdits({ key: consultationSurveyKey, value })}
                                bloodPressure={pcosExaminationContext.bloodPressure}
                                bloodGroup={selectedPatient?.bloodGroup || selectedPatient?.history?.obstetric?.bloodGroup || ''} />
                              : showDischargePanel ? <DischargeExamination key={consultationSurveyKey} value={dischargeDraft}
                                onChange={(value) => setDischargeEdits({ key: consultationSurveyKey, value })} />
                              : showEndometriosisPanel ? <EndometriosisExamination key={consultationSurveyKey} value={endometriosisDraft}
                                onChange={(value) => setEndometriosisEdits({ key: consultationSurveyKey, value })} />
                              : showPostpartumPanel ? <PostpartumExamination key={consultationSurveyKey} value={postpartumDraft} onChange={(value) => setPostpartumEdits({ key: consultationSurveyKey, value })} />
                              : showPcosPanel ? <PcosExamination key={consultationSurveyKey} value={pcosDraft}
                                onChange={(value) => setPcosEdits({ key: consultationSurveyKey, value })}
                                heightCm={selectedPatient?.height} weightKg={selectedPatient?.weight}
                                bloodPressure={pcosExaminationContext.bloodPressure} metabolicPrompt={pcosMetabolicPrompt} />
                              : showPerimenopausePanel ? <PerimenopauseExamination key={consultationSurveyKey} value={perimenopauseDraft}
                                onChange={(value) => setPerimenopauseEdits({ key: consultationSurveyKey, value })}
                                bloodPressure={perimenopauseExaminationContext.bloodPressure}
                                bmi={perimenopauseExaminationContext.bmi}
                                lastPap={perimenopauseExaminationContext.lastPap} />
                              : showObstetricPanel ? <ObstetricExamination key={consultationSurveyKey} value={obstetricDraft} onChange={(value) => setObstetricEdits({ key: consultationSurveyKey, value })}
                                focusRequest={examinationFocusRequest} />
                              : null}
                            {!showObstetricPanel && !showPostpartumPanel && !showPcosPanel && !showPerimenopausePanel && !showTerminationPanel && !showDischargePanel && !showEndometriosisPanel && <label className="block text-xs font-semibold text-saivie-plum">Other examination findings / notes
                              <Textarea value={soapObjectiveDraft} onChange={(event) => setSoapObjectiveDraft(event.target.value)} placeholder="Additional findings, vitals, and observations from today..." className="mt-2 min-h-[96px] text-sm" data-testid="input-consultation-examination" />
                            </label>}
                          </div>
                        )}

                        <div className={activeConsultationScreenIndex === 2 ? "space-y-3" : "hidden"} data-testid="consultation-plan-screen">
                          <header className="flex flex-wrap items-end justify-between gap-2">
                            <h2 className="font-serif text-2xl font-semibold text-saivie-plum">Assessment &amp; plan</h2>
                            <p className="text-xs text-saivie-plum">Drafted by Copilot. You decide what stays.</p>
                          </header>
                          <div className="grid gap-3">
                            <IcdDiagnosisEditor key={diagnosisKey} items={selectedDiagnoses}
                              suggestions={diagnosisSuggestions}
                              onChange={(items) => setIcdEdits({ key: diagnosisKey, items })}
                              loading={diagnosisHistoryQuery.isLoading}
                              error={diagnosisHistoryQuery.isError ? diagnosisHistoryQuery.error.message : null}
                              retry={() => { void diagnosisHistoryQuery.refetch(); }} />
                            {showTerminationPanel ? (
                              <TerminationPlan plan={terminationPlan} onChange={(next) => applyTerminationPlan(next)}
                                consent={terminationConsent}
                                onConsentChange={(value) => { setTerminationConsent(value); updateReasonNoteSection('Consent', value.trim()); applyTerminationPlan(terminationPlan, value); }}
                                sop={readTerminationSop()} rhNegative={terminationDraft.rhGroup === 'Rh negative'}
                                eligibility={[
                                  { label: 'Pregnancy location', value: terminationDraft.scanLocation, alert: terminationDraft.scanLocation === 'Outside the uterus' || terminationDraft.scanLocation === 'Not seen' },
                                  { label: 'Heartbeat', value: terminationDraft.heartbeat },
                                  { label: 'Gestation on scan', value: terminationDraft.gestationBand, alert: terminationDraft.gestationBand === 'Over 12 weeks' },
                                  { label: 'Rh group', value: terminationDraft.rhGroup, note: terminationDraft.rhGroup === 'Rh negative' ? 'Anti-D needed' : undefined, alert: terminationDraft.rhGroup === 'Rh negative' },
                                  { label: 'Haemoglobin', value: terminationDraft.hbLevel, alert: terminationDraft.hbLevel === 'Hb below 11' },
                                  { label: 'Blood pressure', value: terminationDraft.bpFinding || pcosExaminationContext.bloodPressure || '', alert: terminationDraft.bpFinding === 'BP raised' || terminationDraft.bpFinding === 'BP low' },
                                  { label: 'Infection', value: terminationDraft.infection, alert: terminationDraft.infection === 'Infection signs' },
                                  { label: 'Medical history', value: terminationDraft.historyNotes },
                                ] satisfies EligibilityRow[]} />
                            ) : (
                            <div className="grid min-w-0 content-start gap-3 lg:grid-cols-3" data-testid="consultation-plan-orders">
                              <section className="min-w-0 space-y-2 rounded-2xl border border-saivie-border bg-saivie-ivory p-3" aria-label="Tests" data-testid="consultation-plan-tests">
                                <div className="flex items-center justify-between gap-2">
                                  <h3 className="text-sm font-semibold text-saivie-plum">Tests</h3>
                                  <Button type="button" variant="outline" size="sm" aria-label="Add tests" className="h-8 px-2 text-[10px]" onClick={openPlanTests}>+ Test</Button>
                                </div>
                                {orderedConsultationTests.length > 0 && <ul className="space-y-1.5">{orderedConsultationTests.map((test) =>
                                  <li key={test}><button type="button" aria-label={`Remove ${test} from plan`} onClick={() => toggleInvestigation(test)}
                                    className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-[#B99AAF] bg-[#F4E8EE] px-3 py-2 text-left text-xs font-semibold text-[#6A3B5C]">
                                    <span className="min-w-0">{test}</span><Check className="h-3.5 w-3.5 shrink-0" />
                                  </button></li>)}</ul>}
                                {planTestSuggestions.filter((suggestion) => !selectedInvestigations.has(suggestion.testName)).map((suggestion) =>
                                  <button key={suggestion.id} type="button" aria-pressed={false} aria-label={`Add suggested test ${suggestion.testName}`}
                                    onClick={() => toggleInvestigation(suggestion.testName)}
                                    className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-dashed border-[#B99AAF] bg-[#FFFBF7] px-3 py-2 text-left text-xs text-[#6A3B5C]"
                                    data-testid="consultation-plan-test-suggestion">
                                    <span className="min-w-0"><span className="block font-semibold">{suggestion.title}</span><span className="mt-0.5 block text-[10px] text-[#6E655F]">{suggestion.context}</span></span>
                                    <Plus className="h-3.5 w-3.5 shrink-0" />
                                  </button>)}
                                {!orderedConsultationTests.length && !planTestSuggestions.length && <p className="text-xs text-saivie-plum">No tests selected or suggested for this visit.</p>}
                                {consultationTests !== null && !consultationNoteSaved && <p className="text-[10px] text-saivie-plum">Save the consultation to keep changes.</p>}
                              </section>

                              <section className="min-w-0 space-y-2 rounded-2xl border border-saivie-border bg-saivie-ivory p-3" aria-label="Medicines" data-testid="consultation-plan-medicines">
                                <div className="flex items-center justify-between gap-2">
                                  <h3 className="text-sm font-semibold text-saivie-plum">Medicines</h3>
                                  <Button type="button" variant="outline" size="sm" aria-label="Add medicine" className="h-8 px-2 text-[10px]" onClick={openPlanMedicine}>+ Medicine</Button>
                                </div>
                                <p className="text-[10px] text-[#974946]">Allergy record: {planAllergies || 'Not recorded'}</p>
                                {consultationVisitMedicines.length ? <ul className="space-y-1.5">{consultationVisitMedicines.map((medicine, index) =>
                                  <li key={`${medicine.name}-${index}`} className="flex items-start justify-between gap-2 rounded-xl border border-saivie-border bg-[#FFFBF7] px-3 py-2 text-xs text-saivie-plum">
                                    <span className="min-w-0"><span className="font-semibold">{medicine.name}</span>
                                      {([medicine.dose, medicine.frequency, medicine.duration, medicine.instructions].filter(Boolean).length > 0) && <span className="mt-0.5 block">{[medicine.dose, medicine.frequency, medicine.duration, medicine.instructions].filter(Boolean).join(' · ')}</span>}
                                    </span>
                                    <button type="button" aria-label={`Remove ${medicine.name} from prescription`}
                                      onClick={() => setConsultationMedicines(consultationVisitMedicines.filter((_, itemIndex) => itemIndex !== index))}
                                      className="shrink-0 text-[10px] underline">Remove</button>
                                  </li>)}</ul> : <p className="text-xs text-saivie-plum">No medicines recorded for this visit.</p>}
                                {medicationsQuery.isLoading && <p role="status" className="text-[10px] text-saivie-plum">Loading current medication list…</p>}
                                {medicationsQuery.isError && <p role="alert" className="text-[10px] text-rose-700">Could not load current medications. <button type="button" className="underline" onClick={() => void medicationsQuery.refetch()}>Retry</button></p>}
                                {medicationsQuery.isSuccess && activeContextMedications.length > 0 && <p className="border-t border-saivie-border pt-2 text-[10px] text-saivie-plum"><span className="font-semibold">Active on file:</span> {activeContextMedications.map((medication: { name?: string }) => medication.name).filter(Boolean).join(' · ')}</p>}
                              </section>
                            <section className="min-w-0 space-y-2 rounded-2xl border border-saivie-border bg-saivie-ivory p-3" aria-label="Follow-up and advice" data-testid="consultation-plan-follow-up">
                              <h3 className="text-sm font-semibold text-saivie-plum">Follow-up &amp; advice</h3>
                              {planFollowUpSuggestions.map((suggestion) =>
                                <button key={suggestion.id} type="button" aria-pressed={suggestion.added}
                                  aria-label={`${suggestion.added ? "Remove" : "Add"} follow-up: ${suggestion.title}`}
                                  onClick={() => toggleCopilotFollowUp(suggestion.text)}
                                  className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs ${suggestion.added ? 'border-[#B99AAF] bg-[#F4E8EE] font-semibold text-[#6A3B5C]' : 'border-dashed border-[#B99AAF] bg-[#FFFBF7] text-[#6A3B5C]'}`}
                                  data-testid="consultation-plan-follow-up-suggestion">
                                  <span className="min-w-0"><span className="block font-semibold">{suggestion.title}</span><span className="mt-0.5 block text-[10px] font-normal text-[#6E655F]">{suggestion.context}</span></span>
                                  {suggestion.added ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Plus className="h-3.5 w-3.5 shrink-0" />}
                                </button>)}
                              <Textarea value={soapPlanDraft} onChange={(event) => setSoapPlanDraft(event.target.value)}
                                placeholder="Document follow-up, advice, and safety-netting for this visit."
                                className="min-h-[120px] resize-y border-saivie-border bg-[#FFFBF7] text-xs" data-testid="input-consultation-plan" />
                            </section>
                            </div>
                            )}
                          </div>
                          <p className="text-[10px] text-saivie-plum">{consultationPlanItemCount} items in this visit plan · changes are saved with the consultation note.</p>
                          <ConsultationTestDialog
                            open={consultationTestDialogOpen}
                            tests={orderedConsultationTests}
                            availableTests={planAvailableTestOptions}
                            allergies={planAllergies}
                            priority={activeTestPriority}
                            onClose={() => setConsultationTestDialogOpen(false)}
                            onAdd={(tests, priority) => {
                              setConsultationTests(tests);
                              setConsultationTestPriority(priority);
                            }}
                          />
                          <ConsultationMedicineDialog
                            open={consultationMedicineDialogOpen}
                            pregnancy={isPregnancyPlan}
                            allergies={planAllergies}
                            medicineOptions={medicineCatalog.map((item: any) => typeof item === "string" ? item : item.name || item.genericName).filter(Boolean)}
                            catalogLoading={medicineCatalogQuery.isLoading}
                            catalogError={medicineCatalogQuery.isError}
                            onRetryCatalog={() => void medicineCatalogQuery.refetch()}
                            onClose={() => setConsultationMedicineDialogOpen(false)}
                            onAdd={(medicine) => setConsultationMedicines([...consultationVisitMedicines, medicine])}
                          />
                        </div>
                      </div>

                    </div>
                  </section>

                </div>
              </div>
              {consultationReviewOpen && <div className="min-h-0 flex-1 overflow-y-auto bg-saivie-page p-4 sm:p-5" data-testid="consultation-review">
                <div className="mx-auto max-w-[1080px] space-y-3">
                  <header className="flex flex-wrap items-end justify-between gap-2">
                    <h1 className="font-serif text-2xl font-semibold text-saivie-plum">Review &amp; finish</h1>
                    <p className="text-xs text-saivie-plum">Check on the left. Sign on the right.</p>
                  </header>
                  <div className="grid items-start gap-3 lg:grid-cols-[minmax(300px,0.9fr)_minmax(0,1.1fr)]" data-testid="consultation-review-columns">
                    <section className="space-y-3 rounded-2xl border border-saivie-border bg-saivie-ivory p-4" aria-label="Check before you sign">
                      <div>
                        <h2 className="text-[10px] font-semibold uppercase tracking-wide text-saivie-plum">Diagnoses · WHO ICD-10</h2>
                        {diagnosisHistoryQuery.isLoading && <p role="status" className="mt-2 text-xs">Loading diagnoses…</p>}
                        {diagnosisHistoryQuery.isError && <p role="alert" className="mt-2 text-xs text-rose-700">Saved diagnoses could not be verified. Retry before signing. <button type="button" className="underline" onClick={() => void diagnosisHistoryQuery.refetch()}>Retry</button></p>}
                        {selectedDiagnoses.length ? <ul className="mt-2 space-y-2">{selectedDiagnoses.map((item) => <li key={item.code} className="flex items-start gap-2 rounded-xl border border-saivie-border bg-saivie-ivory p-2.5">
                          <span className="rounded-md bg-saivie-sage px-2 py-1 text-[10px] font-semibold text-saivie-teal">{item.code}</span>
                          <span className="min-w-0 flex-1 text-xs font-medium text-saivie-plum">{item.title}</span>
                          {item.primary && <span className="shrink-0 rounded-full bg-[#252822] px-2 py-1 text-[9px] font-semibold text-white">★ Primary</span>}
                          {item.certainty && <span className="shrink-0 rounded-full bg-saivie-surface-muted px-2 py-1 text-[9px] font-semibold text-saivie-plum">{item.certainty}</span>}
                        </li>)}</ul> : <p className="mt-2 text-xs text-saivie-plum">No coded diagnoses selected.</p>}
                      </div>
                      <div className="border-t border-saivie-border pt-3">
                        <h2 className="text-[10px] font-semibold uppercase tracking-wide text-saivie-plum">Today’s findings</h2>
                        <p className="mt-2 rounded-xl bg-[#FFFBF7] p-3 text-xs leading-relaxed text-saivie-plum" data-testid="consultation-review-findings">
                          {consultationObjective || 'Not recorded'}
                        </p>
                      </div>
                      <div className="border-t border-saivie-border pt-3">
                        <h2 className="text-[10px] font-semibold uppercase tracking-wide text-saivie-plum">Safety checks</h2>
                        <div className="mt-2 space-y-2">
                          <div className="rounded-xl border border-saivie-border bg-[#FFFBF7] p-3">
                            <p className="text-xs font-semibold text-saivie-plum">Allergy record</p>
                            <p className="mt-1 text-xs text-saivie-plum">{planAllergies || 'No allergy information recorded; verify with the patient before signing.'}</p>
                            {planAllergies && <p className="mt-1 text-[10px] text-saivie-plum">Compare this record with medicines planned for this visit.</p>}
                          </div>
                          {labResultsQuery.isLoading && <p role="status" className="text-xs text-saivie-plum">Loading flagged results…</p>}
                          {labResultsQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not load lab results for review. <button type="button" className="underline" onClick={() => void labResultsQuery.refetch()}>Retry</button></p>}
                          {labResultsQuery.isSuccess && flaggedLabResults.length === 0 && <p className="rounded-xl border border-saivie-border bg-[#FFFBF7] p-3 text-xs text-saivie-plum">No flagged results in the loaded lab records.</p>}
                          {labResultsQuery.isSuccess && flaggedLabResults.length > 0 && <div className="rounded-xl border border-[#EBC4BC] bg-[#F8E6E1] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-[#873C35]">Flagged results</p>
                              <span className="text-[10px] text-[#873C35]">{reviewedFlaggedResultCount} of {flaggedLabResults.length} previously reviewed</span>
                            </div>
                            <ul className="mt-2 space-y-2">{flaggedLabResults.map((result: { id: number; testName?: string; status?: string; value?: number | null; unit?: string | null; results?: unknown }) => {
                              const fact = evidenceFacts.find((item) => item.id === `lab:${result.id}`);
                              const reviewed = Boolean(fact && assessmentDraft.evidence.some((item) => item.reviewed && evidenceKey(item) === evidenceKey(fact)));
                              const planSuggestion = planCopilotSuggestionsForVisit.find((suggestion) =>
                                suggestion.id.startsWith(`plan-test-${result.id}-`) || suggestion.id === `plan-follow-up-${result.id}`,
                              );
                              return <li key={result.id} className="rounded-lg border border-[#EBC4BC] bg-[#FFFBF7] p-2.5 text-xs text-[#873C35]" data-testid="consultation-review-flagged-result">
                                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                  <span className="font-medium">{result.testName || 'Lab result'} · {recordedLabValue(result) || 'Value not recorded'} · {result.status}</span>
                                  <span className="text-[10px]">{reviewed ? "Previously reviewed" : "Needs review"}</span>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <span className="text-[10px]">{planSuggestion?.added ? "Plan added" : "Needs a plan"}</span>
                                  {!planSuggestion?.added && planSuggestion && <button type="button" className="font-semibold underline"
                                    aria-label={`Add plan for ${result.testName || 'flagged result'}`}
                                    onClick={() => planSuggestion.kind === "test"
                                      ? toggleInvestigation(planSuggestion.testName)
                                      : toggleCopilotFollowUp(planSuggestion.text)}>Add to plan</button>}
                                  {!planSuggestion && <button type="button" className="font-semibold underline" onClick={() => {
                                    setConsultationReviewOpen(false);
                                    setConsultationStep("plan");
                                    requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('[data-testid="input-consultation-plan"]')?.focus());
                                  }}>Review plan</button>}
                                </div>
                              </li>;
                            })}</ul>
                          </div>}
                          {medicationsQuery.isLoading && <p role="status" className="text-xs text-saivie-plum">Checking medication history…</p>}
                          {medicationsQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not check medication history. <button type="button" className="underline" onClick={() => void medicationsQuery.refetch()}>Retry</button></p>}
                          {stoppedFolicAcidMedication && !folicAcidIncludedInVisitPrescription && <div className="rounded-xl border border-[#D89B35] bg-[#FFF7E8] p-3">
                            <p className="text-xs font-semibold text-[#6A4212]">Folic acid was stopped earlier and is not in the plan</p>
                            <p className="mt-1 text-xs text-[#6A4212]">The record lists {stoppedFolicAcidMedication.name} as {stoppedFolicAcidMedication.status}. Confirm the history with the patient; this will not create a prescription.</p>
                            <button type="button" className="mt-2 text-xs font-semibold text-[#6A3B5C] underline"
                              data-testid="button-add-folic-acid-review-to-plan" aria-pressed={folicAcidFollowUpAdded} onClick={addFolicAcidReviewToPlan}>
                              {folicAcidFollowUpAdded ? "Added to plan" : "Add review question to plan"}
                            </button>
                          </div>}
                        </div>
                      </div>
                    </section>

                    <section className="overflow-hidden rounded-2xl border border-saivie-border bg-saivie-ivory" aria-label="Prescription and summary">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-saivie-border px-4 py-3">
                        <div className="flex items-center gap-2">
                          {(["prescription", "summary"] as const).map((tab) => <button key={tab} type="button" aria-pressed={consultationReviewTab === tab}
                            onClick={() => setConsultationReviewTab(tab)}
                            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${consultationReviewTab === tab ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-saivie-border bg-saivie-ivory text-saivie-plum'}`}>
                            {tab === "prescription" ? "Prescription" : "Patient summary"}
                          </button>)}
                        </div>
                        <span className="text-[10px] text-saivie-plum">What she will receive</span>
                      </div>
                      {consultationReviewTab === "prescription" ? <div className="p-4">
                        <div className="rounded-xl border border-saivie-border bg-saivie-ivory p-4">
                          <div className="flex items-start justify-between gap-3 border-b border-[#6A3B5C] pb-3">
                            <div><h2 className="font-serif text-lg font-semibold text-saivie-plum">{providerSpecialty}</h2><p className="mt-1 text-xs text-saivie-plum">{providerName}</p></div>
                            <p className="text-right text-[10px] text-saivie-plum">Date: {activeAppointment?.date || assessmentVisit?.date || 'Not recorded'}<br />Visit: {isPregnancyPlan ? 'antenatal' : 'consultation'}</p>
                          </div>
                          <p className="mt-3 text-xs font-semibold text-saivie-plum">{selectedPatient.name} · {displayedPatientAge !== null ? `${displayedPatientAge}y` : 'Age not recorded'}{isPregnancyPlan && ` · ${pregnancyContext ? `POG ${pregnancyContext.weeks}w ${pregnancyContext.days}d` : 'POG not recorded'}`}</p>
                          <p className="mt-1 text-[10px] text-saivie-plum">Allergy: {planAllergies || 'Not recorded'}</p>
                          <div className="mt-4 space-y-3 text-xs text-saivie-plum">
                            <section><h3 className="text-[10px] font-semibold uppercase tracking-wide text-[#6A3B5C]">Rx · Medicines</h3>
                              {consultationVisitMedicines.length ? <ul className="mt-1 space-y-1">{consultationVisitMedicines.map((item, index) => <li key={`${item.name}-${index}`}>{item.name} · {[item.dose, item.frequency, item.duration].filter(Boolean).join(' · ') || 'Details not recorded'}{item.instructions ? ` · ${item.instructions}` : ''}</li>)}</ul>
                                : <p className="mt-1">No prescription medicines recorded for this visit.</p>}
                            </section>
                            <section><h3 className="text-[10px] font-semibold uppercase tracking-wide text-[#6A3B5C]">Tests</h3><p className="mt-1">{orderedConsultationTests.join(' · ') || 'No tests selected'}</p></section>
                            <section><h3 className="text-[10px] font-semibold uppercase tracking-wide text-[#6A3B5C]">Advice &amp; next visit</h3><p className="mt-1 whitespace-pre-wrap">{soapPlanDraft || 'Not recorded'}</p></section>
                          </div>
                        </div>
                      </div> : <div className="grid grid-cols-2 gap-3 p-4 text-xs text-saivie-plum">
                        <p><span className="block text-[10px] text-saivie-plum/70">Patient</span>{selectedPatient.name}</p>
                        <p><span className="block text-[10px] text-saivie-plum/70">Age</span>{displayedPatientAge !== null ? `${displayedPatientAge} years` : 'Not recorded'}</p>
                        {isPregnancyPlan && <p><span className="block text-[10px] text-saivie-plum/70">Pregnancy</span>{pregnancyContext ? `${pregnancyContext.weeks}w ${pregnancyContext.days}d · EDD ${pregnancyContext.dueDate}` : 'Not recorded'}</p>}
                        <p><span className="block text-[10px] text-saivie-plum/70">Blood group</span>{displayHistoryValue(recordHistory.obstetric?.bloodGroup || recordHistory.medical?.bloodGroup) || 'Not recorded'}</p>
                        <p className="col-span-2"><span className="block text-[10px] text-saivie-plum/70">Allergies</span>{planAllergies || 'Not recorded'}</p>
                        <p><span className="block text-[10px] text-saivie-plum/70">Blood pressure</span>{patientVitals.bp || selectedPatient.bp || 'Not recorded'}</p>
                        <p><span className="block text-[10px] text-saivie-plum/70">Weight</span>{patientVitals.weight || selectedPatient.weight ? `${patientVitals.weight || selectedPatient.weight} kg` : 'Not recorded'}</p>
                      </div>}
                    </section>
                  </div>
                </div>
              </div>}
              <footer className={`${consultationReviewOpen ? 'hidden' : ''} z-10 flex shrink-0 flex-col gap-2 border-t border-saivie-border bg-saivie-ivory px-3 py-2 shadow-[0_-8px_24px_rgba(60,40,30,0.06)] md:h-[92px] md:justify-center md:px-6 md:py-0`} data-testid="consultation-save-bar">
                <div className="hidden items-center justify-between gap-3 md:flex" data-testid="consultation-ipad-navigation">
                  <div className="flex shrink-0 items-center gap-[10px]">
                    <Button type="button" variant="outline" size="icon" aria-label="Dictate" title={isRecording ? 'Stop dictation' : 'Dictate'} onClick={toggleVoiceCapture} disabled={isTranscribing} className={`h-12 w-12 rounded-xl border-[#DDD3C2] bg-saivie-ivory text-[#6A3B5C] hover:bg-[#F4E8EE] ${isRecording ? 'border-[#EBC4BC] bg-[#F8E6E1] text-[#974946]' : ''}`} data-testid="button-consultation-dictate">
                      <Mic className="h-5 w-5" />
                    </Button>
                    <details className="group relative">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DDD3C2] bg-saivie-ivory px-3 text-sm font-semibold text-[#6A3B5C] [&::-webkit-details-marker]:hidden"><Sparkles className="h-4 w-4" />Copilot · {copilotSuggestionCount}</summary>
                      <div className="absolute bottom-14 left-0 z-50 grid max-h-[min(70vh,28rem)] w-[min(360px,calc(100vw-2rem))] gap-2 overflow-y-auto rounded-[18px] border border-saivie-border bg-saivie-ivory p-3 shadow-[0_12px_32px_rgba(60,40,30,0.2)]" data-testid="consultation-copilot-suggestions" data-copilot-stage={consultationStep}>
                        <p className="sr-only">{consultationCopilotRoles[consultationStep].title}: {consultationCopilotRoles[consultationStep].description}</p>
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A4A6B]">Consider adding · you decide</p>
                        {(consultationStep === "reason" || consultationStep === "explore") && <>
                          {reasonCopilotSuggestionsForVisit.map((suggestion) => {
                            const added = addedCopilotQuestions.has(suggestion.question);
                            return <div key={suggestion.id} className="flex items-center gap-3 rounded-xl border border-dashed border-[#7A4A6B] bg-[#FFFBF7] px-3 py-2">
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-[#6A3B5C]">{suggestion.question}</span>
                                <span className="mt-0.5 block text-xs text-[#6E655F]">{suggestion.context}</span>
                              </span>
                              <button type="button" aria-label={`${added ? 'Remove' : 'Add'} suggested question: ${suggestion.question}`} aria-pressed={added}
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${added ? 'bg-[#E8F7EF] text-[#0E6B47]' : 'bg-[#F4E8EE] text-[#6A3B5C]'}`}
                                onClick={() => toggleCopilotQuestion(suggestion.question)}>
                                {added ? <Check className="h-4 w-4" /> : '+'}
                              </button>
                            </div>;
                          })}
                          {(labResultsQuery.isLoading || medicationsQuery.isLoading) && <p role="status" className="text-xs text-[#6E655F]">Checking patient records…</p>}
                          {labResultsQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not check lab results. <button type="button" className="underline" onClick={() => void labResultsQuery.refetch()}>Retry</button></p>}
                          {medicationsQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not check medication history. <button type="button" className="underline" onClick={() => void medicationsQuery.refetch()}>Retry</button></p>}
                          {reasonCopilotSuggestionsForVisit.length === 0 && labResultsQuery.isSuccess && medicationsQuery.isSuccess && <p className="text-xs text-[#6E655F]">No record-backed questions to suggest right now.</p>}
                        </>}
                        {consultationStep === "examine" && <>
                          {examinationCopilotPromptsForVisit.map((prompt) => {
                            const accepted = acceptedExaminationPrompts.has(prompt.id);
                            return <div key={prompt.id} className="flex items-center gap-3 rounded-xl border border-dashed border-[#7A4A6B] bg-[#FFFBF7] px-3 py-2" data-testid="consultation-copilot-examination-prompt">
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold text-[#6A3B5C]">{prompt.title}</span>
                              <span className="mt-0.5 block text-xs text-[#6E655F]">{prompt.context}</span>
                            </span>
                            <button type="button" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4E8EE] text-xl font-semibold text-[#6A3B5C]"
                              aria-label={`${accepted ? "Remove" : "Add"} examination prompt: ${prompt.title}`} aria-pressed={accepted}
                              onClick={() => toggleExaminationCopilotPrompt(prompt)}>{accepted ? <Check className="h-4 w-4" /> : "+"}</button>
                          </div>;
                          })}
                          {(labResultsQuery.isLoading || visitHistoryQuery.isLoading) && <p role="status" className="text-xs text-[#6E655F]">Checking examination context…</p>}
                          {labResultsQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not check lab results. <button type="button" className="underline" onClick={() => void labResultsQuery.refetch()}>Retry</button></p>}
                          {visitHistoryQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not load this visit’s examination. <button type="button" className="underline" onClick={() => void visitHistoryQuery.refetch()}>Retry</button></p>}
                          {!examinationCopilotPromptsForVisit.length && labResultsQuery.isSuccess && visitHistoryQuery.isSuccess && <p className="text-xs text-[#6E655F]">No chart-backed examination prompts right now. Record only findings you assess.</p>}
                        </>}
                        {(consultationStep === "plan" || consultationStep === "evidence") && <>
                          {planCopilotSuggestionsForVisit.map((suggestion) => {
                            if (suggestion.kind === "test") return <div key={suggestion.id} className="flex items-center gap-3 rounded-xl border border-dashed border-[#7A4A6B] bg-[#FFFBF7] px-3 py-2" data-testid="consultation-copilot-plan-prompt">
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-[#6A3B5C]">{suggestion.title}</span>
                                <span className="mt-0.5 block text-xs text-[#6E655F]">{suggestion.context}</span>
                              </span>
                              <button type="button" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4E8EE] text-xl font-semibold text-[#6A3B5C]"
                                aria-label={`${suggestion.added ? "Remove" : "Add"} suggested test ${suggestion.testName}`} aria-pressed={suggestion.added}
                                onClick={() => toggleInvestigation(suggestion.testName)}>{suggestion.added ? <Check className="h-4 w-4" /> : "+"}</button>
                            </div>;
                            return <div key={suggestion.id} className="flex items-center gap-3 rounded-xl border border-dashed border-[#7A4A6B] bg-[#FFFBF7] px-3 py-2" data-testid="consultation-copilot-plan-prompt">
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-[#6A3B5C]">{suggestion.title}</span>
                                <span className="mt-0.5 block text-xs text-[#6E655F]">{suggestion.context}</span>
                              </span>
                              <button type="button" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4E8EE] text-xl font-semibold text-[#6A3B5C]"
                                aria-label={`${suggestion.added ? "Remove" : "Add"} follow-up: ${suggestion.title}`} aria-pressed={suggestion.added}
                                onClick={() => toggleCopilotFollowUp(suggestion.text)}>{suggestion.added ? <Check className="h-4 w-4" /> : "+"}</button>
                            </div>;
                          })}
                          {copilotHasMedicationReview && <div className="flex items-center gap-3 rounded-xl border border-[#D89B35] bg-[#FFF7E8] px-3 py-2" data-testid="consultation-copilot-medication-review">
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold text-[#6A4212]">Restart folic acid?</span>
                              <span className="mt-0.5 block text-xs text-[#6A4212]">{stoppedFolicAcidMedication?.name} is recorded as {stoppedFolicAcidMedication?.status}; confirm the history with the patient before deciding.</span>
                            </span>
                            <button type="button" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xl font-semibold text-[#6A3B5C]"
                              aria-label={`${folicAcidFollowUpAdded ? "Remove" : "Add"} folic acid follow-up question`} aria-pressed={folicAcidFollowUpAdded}
                              onClick={() => toggleCopilotFollowUp(folicAcidFollowUpText)}>{folicAcidFollowUpAdded ? <Check className="h-4 w-4" /> : "+"}</button>
                          </div>}
                          {(labResultsQuery.isLoading || medicationsQuery.isLoading) && <p role="status" className="text-xs text-[#6E655F]">Checking chart context for plan prompts…</p>}
                          {labResultsQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not check lab results. <button type="button" className="underline" onClick={() => void labResultsQuery.refetch()}>Retry</button></p>}
                          {medicationsQuery.isError && <p role="alert" className="text-xs text-rose-700">Could not check medication history. <button type="button" className="underline" onClick={() => void medicationsQuery.refetch()}>Retry</button></p>}
                          {!planCopilotSuggestionsForVisit.length && !copilotHasMedicationReview && labResultsQuery.isSuccess && medicationsQuery.isSuccess && <p className="text-xs text-[#6E655F]">No chart-based plan prompts right now.</p>}
                        </>}
                      </div>
                    </details>
                    <details className="group relative">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DDD3C2] bg-saivie-ivory px-3 text-sm font-semibold text-[#6A3B5C] [&::-webkit-details-marker]:hidden">+ Add <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" /></summary>
                      <div className="absolute bottom-14 left-0 z-50 grid max-h-[min(70vh,28rem)] w-[220px] gap-1 overflow-y-auto rounded-[18px] border border-saivie-border bg-saivie-ivory p-2 shadow-[0_12px_32px_rgba(60,40,30,0.2)]">
                        <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          openPlanTests();
                        }}>Order test</button>
                        <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          openPlanMedicine();
                        }}>Prescribe</button>
                        <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          focusConsultationDiagnosis();
                        }}>Diagnosis</button>
                        <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          setConsultationStep('plan');
                          requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('[data-testid="input-consultation-plan"]')?.focus());
                        }}>Advice</button>
                        <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          setConsultationStep('reason');
                          requestAnimationFrame(() => document.querySelector('[data-testid="follow-up-context"], [data-testid="consultation-history-summary"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
                        }}>Follow-up</button>
                        <div className="my-1 border-t border-saivie-border" />
                        <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          setConsultationStep('reason');
                          requestAnimationFrame(() => document.querySelector('[data-testid="consultation-other-symptoms"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
                        }}>Add symptoms</button>
                        <div className="my-1 border-t border-saivie-border" />
                        <button type="button" disabled={soapSaving || !consultationCanSave} className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted disabled:opacity-50" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          void saveConsultationNote();
                        }}>Save note</button>
                        <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          setNotePreviewOpen(true);
                        }}>Preview note</button>
                        <button type="button" disabled={soapSaving || !consultationCanSave} className="min-h-11 rounded-lg px-3 text-left text-sm hover:bg-saivie-surface-muted disabled:opacity-50" onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          void saveAndContinueConsultation();
                        }}>Save &amp; continue</button>
                        <PrescriptionPreview patient={surveyPatient || selectedPatient} providerId={activeAppointment?.providerId || clinicianProvider?.id}
                          draft={!visitHistoryQuery.isSuccess || !assessmentVisit || !consultationNoteSaved}
                          visit={{ ...assessmentVisit, date: assessmentVisit?.date || activeAppointment?.date || new Date().toISOString().slice(0, 10),
                            vitals: { ...(activeAppointment?.vitals || {}), ...(assessmentVisit?.vitals || {}) },
                            appointmentId: activeAppointment?.id || selectedPatient.appointmentId, subjective: soapSubjectiveDraft || assessmentVisit?.subjective,
                            objective: consultationObjective, assessment: consultationAssessmentText, planNotes: soapPlanDraft,
                            examination: { ...examinationRecord(assessmentVisit?.examination), consultationHistory: historyDraft },
                            prescriptions: { ...examinationRecord(assessmentVisit?.prescriptions), medicines: consultationVisitMedicines },
                            labsOrdered: orderedConsultationTests }} />
                      </div>
                    </details>
                  </div>
                  <nav className="flex min-w-0 items-center justify-center gap-1" aria-label="Consultation steps">
                    {consultationScreens.map((screen, index) => (
                      <React.Fragment key={screen.id}>
                      <button type="button" onClick={() => setConsultationStep(screen.id)}
                        aria-current={activeConsultationScreenIndex === index ? 'step' : undefined}
                        className="flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-1 text-sm font-semibold text-saivie-plum hover:bg-saivie-surface-muted">
                        <span className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs ${index < activeConsultationScreenIndex ? 'border-[#252822] bg-[#252822] text-white' : activeConsultationScreenIndex === index ? 'border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]' : 'border-[#D2C8B6] bg-saivie-ivory text-[#6E655F]'}`}>
                          {index < activeConsultationScreenIndex ? <Check className="h-4 w-4" /> : index + 1}
                        </span>
                        <span className={activeConsultationScreenIndex === index ? 'text-saivie-plum' : 'text-[#6E655F]'}>{screen.label}</span>
                      </button>
                      {index < consultationScreens.length - 1 && <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-[#DDD3C2]" />}
                      </React.Fragment>
                    ))}
                  </nav>
                  <Button type="button" className="h-12 shrink-0 rounded-xl bg-[#252822] px-5 text-base font-semibold text-white hover:bg-[#3C3F3A]" onClick={() => {
                    if (activeConsultationScreenIndex < consultationScreens.length - 1) {
                      setConsultationStep(consultationScreens[activeConsultationScreenIndex + 1].id);
                    } else {
                      setConsultationReviewOpen(true);
                    }
                  }}>
                    {activeConsultationScreenIndex < consultationScreens.length - 1
                      ? `Next: ${consultationScreens[activeConsultationScreenIndex + 1].label}`
                      : 'Review & finish'}
                      <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
                {visitHistoryQuery.isError && <p role="alert" className="text-xs text-rose-700">Visit history could not be loaded. <Button variant="link" size="sm" onClick={() => void visitHistoryQuery.refetch()}>Retry visit history</Button></p>}
              </footer>
              {consultationReviewOpen && <footer className="z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-saivie-border bg-saivie-ivory px-4 py-3" data-testid="consultation-review-bar">
                <Button type="button" variant="outline" size="sm" onClick={() => setConsultationReviewOpen(false)} className="border-saivie-border text-saivie-plum">← Edit plan</Button>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <PrescriptionPreview patient={surveyPatient || selectedPatient} providerId={activeAppointment?.providerId || clinicianProvider?.id}
                    draft={!visitHistoryQuery.isSuccess || !assessmentVisit || !consultationNoteSaved} triggerLabel="Print"
                    visit={{ ...assessmentVisit, date: assessmentVisit?.date || activeAppointment?.date || new Date().toISOString().slice(0, 10),
                      vitals: { ...(activeAppointment?.vitals || {}), ...(assessmentVisit?.vitals || {}) },
                      appointmentId: activeAppointment?.id || selectedPatient.appointmentId, subjective: soapSubjectiveDraft || assessmentVisit?.subjective,
                      objective: consultationObjective, assessment: consultationAssessmentText, planNotes: soapPlanDraft,
                      examination: { ...examinationRecord(assessmentVisit?.examination), consultationHistory: historyDraft },
                      prescriptions: { ...examinationRecord(assessmentVisit?.prescriptions), medicines: consultationVisitMedicines },
                      labsOrdered: orderedConsultationTests }} />
                  <Button type="button" variant="outline" size="sm" disabled title="Patient delivery is not available in this workflow">Send to patient</Button>
                  <Button type="button" size="sm" disabled={soapSaving || updateAppointmentMutation.isPending || diagnosisHistoryQuery.isLoading || diagnosisHistoryQuery.isError}
                    title={diagnosisHistoryQuery.isError ? "Retry diagnosis history before signing" : undefined}
                    className="bg-[#6A3B5C] text-white hover:bg-[#7A4A6B]" onClick={() => void signAndFinishConsultation()}>
                    Sign &amp; finish <CheckCircle2 className="ml-1.5 h-4 w-4" />
                  </Button>
                </div>
              </footer>}
              <Dialog open={notePreviewOpen} onOpenChange={setNotePreviewOpen}>
                <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                  <DialogHeader><DialogTitle>Consultation note · {selectedPatient.name}</DialogTitle><DialogDescription>{consultationNoteSaved ? 'Saved to visit record' : 'Unsaved preview'}</DialogDescription></DialogHeader>
                  <div className="space-y-4">
                    {[
                      { label: 'Subjective', value: soapSubjectiveDraft },
                      { label: 'History', value: consultationHistoryText(historyDraft) },
                      { label: 'Objective', value: consultationObjective },
                      { label: 'Assessment', value: consultationAssessmentText },
                      { label: 'Plan', value: soapPlanDraft },
                      { label: 'Tests ordered', value: orderedConsultationTests.join(' · ') },
                    ].map((section) => <section key={section.label}><h4 className="text-xs font-semibold text-saivie-teal">{section.label}</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm text-saivie-plum">{section.value || 'Not entered'}</p></section>)}
                  </div>
                </DialogContent>
              </Dialog>
              </>
            )}

            {patientDetailTab === 'medicine' && (
              <section className="flex-1 min-h-0 overflow-auto p-4 space-y-4" aria-label="Patient medicine" data-testid="patient-medicine-tab">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-saivie-teal">Medicine</h2>
                    <p className="mt-1 text-xs text-saivie-plum">
                      {showPregnancyContext
                        ? `Medication history and prescriptions${currentPregnancyEpisode ? ` · Pregnancy ${currentPregnancyEpisode.details.number}` : ""}${pregnancyContext ? ` · ${pregnancyContext.weeks}w ${pregnancyContext.days}d` : ""}`
                        : "Current medicines and prescriptions"}
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => setPatientDetailTab('consultation')}>Back to consultation</Button>
                </div>
                {medicationsQuery.isLoading && <p role="status" className="text-xs">Loading medicines...</p>}
                {medicationsQuery.isError && <p role="alert" className="text-xs text-destructive">Could not load medicines. <button type="button" className="underline" onClick={() => medicationsQuery.refetch()}>Retry</button></p>}
                {showPregnancyContext && visitHistoryQuery.isLoading && <p role="status" className="text-xs">Loading prescription history...</p>}
                {showPregnancyContext && visitHistoryQuery.isError && <p role="alert" className="text-xs text-destructive">Could not load prescription history. <button type="button" className="underline" onClick={() => void visitHistoryQuery.refetch()}>Retry</button></p>}
                <ReportedMedicationHistory history={selectedPatient.history} />
                {showPregnancyContext ? (
                  <>
                    <nav className="flex flex-wrap gap-2" aria-label="Medicine records">
                      {([
                        ["active", `Active · ${activeMedicationRecords.length}`],
                        ["past", `Past · ${pastMedicationRecords.length}`],
                          ["prescriptions", `Prescriptions · ${prescriptionMedicineCount}`],
                      ] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={medicineFilter === id}
                        onClick={() => { setMedicineFilter(id); if (id !== "active") setShowAddMedRow(false); }}
                        className={`min-h-10 rounded-full border px-4 py-2 text-xs font-semibold ${medicineFilter === id ? "border-saivie-teal bg-saivie-teal text-white" : "border-saivie-border bg-saivie-ivory text-saivie-plum"}`}>
                        {label}
                      </button>)}
                    </nav>
                    {pregnancyEpisodesQuery.isError && <p role="alert" className="text-xs text-destructive">{pregnancyEpisodesQuery.error.message}. <button type="button" className="underline" onClick={() => void pregnancyEpisodesQuery.refetch()}>Retry</button></p>}
                    {pregnancyMedicineRecordsReady && <p className="text-xs text-saivie-plum">
                      Active/Past show patient medication records by status. Prescriptions show visit-level records grouped by date.
                    </p>}
                    {!pregnancyMedicineRecordsReady ? null : medications.length === 0 && prescriptionMedicineCount === 0 && medicineFilter === "active" && !showAddMedRow ? (
                      <section className="rounded-2xl border border-saivie-border bg-saivie-ivory px-4 py-6 text-center sm:px-7" aria-label="No medicines or prescriptions recorded">
                        <PregnancyMedicationIllustration onAdd={() => { setMedicineFilter("active"); setShowAddMedRow(true); }} />
                        <h3 className="mt-2 font-serif text-xl font-semibold text-saivie-teal">{hasReportedMedicationHistory ? "No structured medicines or prescriptions recorded" : "No prescriptions or medicines recorded"}</h3>
                        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-saivie-plum">
                          {hasReportedMedicationHistory
                            ? "Saved medication history is shown above. Review those answers and add confirmed current medicines, or write a prescription for this visit."
                            : `No structured medication or prescription records are available for ${selectedPatient.name}. Add what she is already taking, or write a prescription for this visit.`}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                          <Button type="button" size="sm" onClick={() => { setMedicineFilter("active"); setShowAddMedRow(true); }}>
                            + Add what she’s taking
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => setPrescriptionEntryOpen(true)}>
                            Write prescription
                          </Button>
                          {pregnancyNoMedicinesAction}
                        </div>
                        {missingMedicationSafetyDetails && (
                          <div className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left text-xs text-amber-950">
                            <p><strong>Before prescribing:</strong> {[...(!medicationAllergiesKnown ? ["allergies"] : []), ...(!medicationBloodGroup ? ["blood group"] : [])].join(" and ")} not recorded. “No medicines recorded” does not mean “takes no medicines.”</p>
                            <Button type="button" size="sm" variant="outline" onClick={() => setConsultationHistoryOpen(true)}>Record allergies</Button>
                          </div>
                        )}
                      </section>
                    ) : medicineFilter === "prescriptions" ? (
                      <section className="rounded-xl border border-saivie-border bg-saivie-ivory p-4" aria-label="Prescriptions for this patient">
                        {prescriptionVisitRecords.length ? <div className="space-y-4">
                          {prescriptionVisitRecords.map((visit: { visitId: number; appointmentId: number | null; date: string; visitType: string; medicines: ReturnType<typeof visitMedicines> }) => (
                            <section key={visit.visitId} className="rounded-lg border border-saivie-border p-3" aria-label={`${visit.visitType} on ${visit.date || "undated"}`}>
                              <h3 className="text-xs font-semibold text-saivie-teal">
                                {visit.visitType} · {visit.date || "Date not recorded"}{visit.appointmentId ? ` · Appointment ${visit.appointmentId}` : ""}
                              </h3>
                              <ul className="mt-2 divide-y divide-saivie-border">
                                {visit.medicines.map((item, index) => <li key={`${visit.visitId}-${index}`} className="py-2 first:pt-0 last:pb-0">
                                  <p className="text-sm font-semibold text-saivie-teal">{item.name}</p>
                                  <p className="mt-1 text-xs text-saivie-plum">{[item.dose, item.frequency, item.duration].filter(Boolean).join(" · ") || "Prescription details not recorded"}</p>
                                </li>)}
                              </ul>
                            </section>
                          ))}
                        </div> : <p className="py-8 text-center text-sm text-saivie-plum">No prescriptions recorded across visits.</p>}
                      </section>
                    ) : (
                      <>
                        {medicineFilter === "active" && activeMedicationRecords.length === 0 && (medications.length > 0 || prescriptionMedicineCount > 0) && (
                          <section className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-saivie-border bg-saivie-ivory p-3" aria-label="No active medicines recorded">
                            <div>
                              <p className="text-sm font-semibold text-saivie-teal">No active medicines recorded.</p>
                              <p className="mt-1 text-xs text-saivie-plum">Past medicines and prescriptions for other visit dates remain in their separate views.</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">{pregnancyNoMedicinesAction}</div>
                          </section>
                        )}
                        {renderMedicineTab()}
                      </>
                    )}
                    {prescriptionEntryOpen && <PrescriptionEntryDialog appointment={activeAppointment || null} patient={selectedPatient}
                      onClose={() => setPrescriptionEntryOpen(false)}
                      onSaved={(patientId) => {
                        void queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/medications`] });
                        void queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/visit-history`] });
                      }} />}
                  </>
                ) : renderMedicineTab()}
              </section>
            )}

            {patientDetailTab === 'vaccines' && showPregnancyContext && (
              <section className="flex-1 min-h-0 overflow-auto p-4" aria-label="Patient pregnancy vaccines" data-testid="patient-vaccines-tab">
                <PregnancyVaccinesPanel patientId={Number(selectedPatient.id)} patientName={selectedPatient.name} />
              </section>
            )}
            {patientDetailTab === 'vaccines' && !showPregnancyContext && (
              <p role="status" className="p-5 text-sm text-saivie-plum">Pregnancy vaccine records are available only for patients in a pregnancy care context.</p>
            )}

            {patientDetailTab === 'investigations' && (
              <section className="flex-1 min-h-0 overflow-auto p-4 space-y-4" aria-label="Patient investigations" data-testid="patient-investigations-tab">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">Investigations</h2>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setPatientDetailTab('consultation')}>Back to consultation</Button>
                    <Button type="button" size="sm" onClick={saveConsultationNote} disabled={soapSaving || !consultationCanSave} data-testid="save-investigation-orders">{soapSaving ? 'Saving...' : 'Save orders'}</Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Select tests, then Save orders. Consultation drafts are saved with them.</p>
                {soapSavedMsg && <p role={soapSavedMsg.startsWith('Failed') ? 'alert' : 'status'} className="text-xs">{soapSavedMsg}</p>}
                {labResultsQuery.isLoading && <p role="status" className="text-xs">Loading investigation results...</p>}
                {labResultsQuery.isError && <p role="alert" className="text-xs text-destructive">Could not load investigation results. <button type="button" className="underline" onClick={() => labResultsQuery.refetch()}>Retry</button></p>}
                {labResultsQuery.isSuccess && patientDocumentsQuery.isSuccess && !labResults.length && !patientDocumentsQuery.data.some((doc: any) => reportKind(doc) === "Lab") && <RecordScenarioIllustration pregnancy={showPregnancyContext} scenario="labs" decorative />}
                {renderInvestigationsTab()}
                <PatientReportsList pregnancy={showPregnancyContext} patientId={selectedPatient.id} documents={patientDocumentsQuery.data || []}
                  isLoading={patientDocumentsQuery.isLoading} isError={patientDocumentsQuery.isError}
                  onRetry={() => patientDocumentsQuery.refetch()} onDelete={(id) => deletePatientReport(selectedPatient.id, id)} />
              </section>
            )}

            <div className={isPatientOverview ? 'hidden' : 'flex-1 flex overflow-hidden z-0'}>
              
              {/* Detailed View (Right) - Intelligent Dashboard */}
              <div className="flex-1 overflow-y-auto bg-saivie-surface-muted/50 p-6">
                {patientDetailTab === 'postop' && (
                  <PostOpDetailedView patientId={selectedPatient.id} patientName={selectedPatient.name} />
                )}
                {patientDetailTab === 'genome' && (
                  <GenomeInsightsPanel patientId={selectedPatient.id} patientName={selectedPatient.name} />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Risk Assessment Dialog */}
      <Dialog open={!!riskDialogPatient} onOpenChange={() => setRiskDialogPatient(null)}>
        <DialogContent className="max-w-lg" data-testid="dialog-risk-assessment">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              Risk Assessment — {riskDialogPatient?.name}
            </DialogTitle>
          </DialogHeader>
          {riskDialogPatient?.riskScore && (
            <div className="space-y-4 mt-1">
              {/* Level + Score */}
              <div className="flex items-center gap-3">
                <div className={`text-2xl font-bold tabular-nums ${
                  riskDialogPatient.riskScore.reviewRequired ? 'text-saivie-plum' :
                  riskDialogPatient.riskScore.level === 'Critical' ? 'text-red-600' :
                  riskDialogPatient.riskScore.level === 'High' ? 'text-orange-600' :
                  riskDialogPatient.riskScore.level === 'Medium' ? 'text-amber-600' : 'text-emerald-600'
                }`}>{riskDialogPatient.riskScore.reviewRequired ? "Review" : `${riskDialogPatient.riskScore.score}/100`}</div>
                <div>
                  <Badge className={`text-xs border-none ${
                    riskDialogPatient.riskScore.reviewRequired ? 'bg-saivie-ivory text-saivie-plum' :
                    riskDialogPatient.riskScore.level === 'Critical' ? 'bg-red-100 text-red-700' :
                    riskDialogPatient.riskScore.level === 'High' ? 'bg-orange-100 text-orange-700' :
                    riskDialogPatient.riskScore.level === 'Medium' ? 'bg-amber-100 text-amber-700' :
                    'bg-emerald-100 text-emerald-700'
                  }`}>{riskDialogPatient.riskScore.reviewRequired ? "Assessment needs review" : `${riskDialogPatient.riskScore.level} Risk`}</Badge>
                  <p className="text-[10px] text-saivie-plum mt-0.5">
                    Updated {riskDialogPatient.riskScore.updatedAt ? new Date(riskDialogPatient.riskScore.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'recently'}
                  </p>
                </div>
                {riskDialogPatient.riskScore.reviewRequired && <p role="alert" className="rounded-lg border p-3 text-xs">
                  {riskDialogPatient.riskScore.summary} Original recorded assessment: {riskDialogPatient.riskScore.originalLevel} ({riskDialogPatient.riskScore.originalScore}/100). It has not been deleted or changed.
                </p>}
              </div>

              {/* Risk Factors */}
              {riskDialogPatient.riskScore.factors?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-saivie-plum uppercase tracking-wide mb-2">Risk Factors</p>
                  <div className="space-y-2">
                    {riskDialogPatient.riskScore.factors.map((f: any, i: number) => (
                      <div key={i} className={`flex items-start gap-2 p-2.5 rounded-lg text-xs ${
                        f.severity === 'high' ? 'bg-red-50 border border-red-100' :
                        f.severity === 'medium' ? 'bg-amber-50 border border-amber-100' :
                        'bg-saivie-surface-muted border border-saivie-border'
                      }`}>
                        <span className={`mt-0.5 shrink-0 w-1.5 h-1.5 rounded-full ${
                          f.severity === 'high' ? 'bg-red-500' :
                          f.severity === 'medium' ? 'bg-amber-500' : 'bg-slate-400'
                        }`} />
                        <div>
                          <p className="font-semibold text-saivie-plum">{f.factor}</p>
                          <p className="text-saivie-plum mt-0.5">{f.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recommendations */}
              {riskDialogPatient.riskScore.recommendations?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-saivie-plum uppercase tracking-wide mb-2">Recommended Actions</p>
                  <ul className="space-y-1.5">
                    {riskDialogPatient.riskScore.recommendations.map((r: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-saivie-plum">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Re-score button */}
              <Button
                size="sm"
                variant="outline"
                className="w-full text-xs mt-1"
                data-testid="btn-rescore-patient"
                onClick={async () => {
                  setScoringPatientId(riskDialogPatient.id);
                  await fetch(`/api/patients/${riskDialogPatient.id}/risk-score`, { method: 'POST' });
                  queryClient.invalidateQueries({ queryKey: ['/api/patients', clinicianProvider?.id] });
                  setScoringPatientId(null);
                  setRiskDialogPatient(null);
                }}
              >
                {scoringPatientId === riskDialogPatient?.id ? <><Loader2 className="w-3 h-3 animate-spin mr-1.5" />Scoring…</> : <><Sparkles className="w-3 h-3 mr-1.5 text-saivie-teal" />Re-score with AI</>}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
