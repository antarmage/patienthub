import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { receptionRequest } from "@/lib/authenticatedFetch";
import {
  commonHistoryFields, consultationHistoryPatch, consultationObstetricFields, editableHistoryText,
  patientReportedHistory, type CommonHistoryKey, type ObstetricHistoryKey,
} from "@/lib/consultationPatientHistory";
import { historyRecord, historyText } from "@/lib/receptionPatientHistory";

type PatientHistory = { id: number; history?: Record<string, unknown> | null; contraception?: string | null };

export function ConsultationHistoryForm({ patient, careMode, onClose, onSaved }: {
  patient: PatientHistory; careMode: string; onClose: () => void; onSaved: () => void;
}) {
  const history = historyRecord(patient.history);
  const obstetric = historyRecord(history.obstetric);
  const onboarding = historyRecord(history.onboarding);
  const obstetricEditable = history.obstetric == null ||
    (typeof history.obstetric === "object" && !Array.isArray(history.obstetric));
  const [values, setValues] = useState<Partial<Record<CommonHistoryKey, string>>>({});
  const [obstetricValues, setObstetricValues] = useState<Partial<Record<ObstetricHistoryKey, string>>>({});
  const [contraception, setContraception] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const save = useMutation({
    mutationFn: async () => {
      const patch = consultationHistoryPatch(history, values, obstetricValues);
      const body = {
        ...(Object.keys(patch).length ? { history: patch } : {}),
        ...(contraception !== null ? { contraception: contraception.trim() || null } : {}),
      };
      if (!Object.keys(body).length) throw new Error("Make a change before saving.");
      const result = await receptionRequest<PatientHistory>(`/api/patients/${patient.id}/reception-details-edit`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (result.id !== patient.id) throw new Error("The API did not confirm the patient update. Reload before retrying.");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/patients"] }),
        queryClient.invalidateQueries({ queryKey: ["reception-clinical", patient.id] }),
      ]);
      onSaved();
      toast({ title: "Patient history updated" });
      onClose();
    },
    onError: (error: Error) => toast({ title: "Could not update patient history", description: error.message, variant: "destructive" }),
  });

  return <form className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
      {commonHistoryFields.map(({ key, label, reportedKey }) => {
        const existing = editableHistoryText(history[key]);
        const reported = patientReportedHistory(history, reportedKey);
        return <div key={key} className="space-y-1">
          <Label htmlFor={`consultation-history-${key}`}>{label}</Label>
          {existing === null
            ? <p className="text-sm text-muted-foreground">This history has a structured format. Use the full patient details editor to review it.</p>
            : <Textarea id={`consultation-history-${key}`} value={values[key] ?? existing} disabled={save.isPending}
              onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
              placeholder="Not recorded" />}
          {(key === "allergies" || Array.isArray(history[key])) && existing !== null && <p className="text-xs text-muted-foreground">One entry per line.</p>}
          {reported && <p className="text-xs text-muted-foreground">Patient-reported: {reported}</p>}
        </div>;
      })}
      <div className="space-y-1">
        <Label htmlFor="consultation-history-contraception">Contraception</Label>
        <Input id="consultation-history-contraception" value={contraception ?? patient.contraception ?? ""} disabled={save.isPending}
          onChange={(event) => setContraception(event.target.value)} placeholder="Not recorded" />
        {historyText(historyRecord(onboarding.gyn).birthControl) && <p className="text-xs text-muted-foreground">Patient-reported: {historyText(historyRecord(onboarding.gyn).birthControl)}</p>}
      </div>
      {!obstetricEditable && <p className="text-sm text-muted-foreground">The obstetric history has a structured format and cannot be edited here.</p>}
      {obstetricEditable && <div className="grid gap-4 sm:grid-cols-2">
        {consultationObstetricFields(careMode, obstetric.surgicalHistory != null).map(({ key, label }) => {
          const existing = editableHistoryText(obstetric[key]);
          return <div key={key} className="space-y-1">
            <Label htmlFor={`consultation-history-${key}`}>{label}</Label>
            {existing === null ? <p className="text-sm text-muted-foreground">This value has a structured format and cannot be edited here.</p>
              : key === "eod" ? <DateInput id={`consultation-history-${key}`} value={obstetricValues[key] ?? existing} disabled={save.isPending}
                onValueChange={(value) => setObstetricValues((current) => ({ ...current, [key]: value }))} />
                : Array.isArray(obstetric[key]) ? <Textarea id={`consultation-history-${key}`} value={obstetricValues[key] ?? existing} disabled={save.isPending}
                  onChange={(event) => setObstetricValues((current) => ({ ...current, [key]: event.target.value }))} placeholder="Not recorded" />
                : <Input id={`consultation-history-${key}`} value={obstetricValues[key] ?? existing} disabled={save.isPending}
                  onChange={(event) => setObstetricValues((current) => ({ ...current, [key]: event.target.value }))} placeholder="Not recorded" />}
          </div>;
        })}
      </div>}
    </div>
    <div className="flex shrink-0 justify-end gap-2 border-t pt-3">
      <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Cancel</Button>
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save history"}</Button>
    </div>
  </form>;
}

export function ConsultationHistoryEdit({ patient, careMode, onClose, onSaved }: {
  patient: { id: number; name: string }; careMode: string; onClose: () => void; onSaved: () => void;
}) {
  const record = useQuery({
    queryKey: ["consultation-history-edit", patient.id],
    queryFn: async ({ signal }) => {
      const result = await receptionRequest<PatientHistory>(`/api/patients/${patient.id}/reception-details-edit`, { signal });
      if (!result || result.id !== patient.id) throw new Error("The API returned invalid patient details.");
      return result;
    },
    gcTime: 0, retry: false,
  });
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Edit patient history · {patient.name}</DialogTitle>
        <DialogDescription>Changes are recorded in the patient history and audited. Patient-reported information remains separate.</DialogDescription>
      </DialogHeader>
      {record.isPending && <p role="status">Loading patient history...</p>}
      {record.isError && <p role="alert" className="text-rose-700">{record.error.message} <Button variant="link" onClick={() => void record.refetch()}>Retry</Button></p>}
      {record.isSuccess && <ConsultationHistoryForm patient={record.data} careMode={careMode} onClose={onClose} onSaved={onSaved} />}
    </DialogContent>
  </Dialog>;
}
