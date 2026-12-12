import { authenticatedFetch as fetch } from "@/lib/authenticatedFetch";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { exactLabNumber } from "@/lib/labReading";
import { PaddleReportPilot } from "./PaddleReportPilot";

interface ReadResult {
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  status: string;
  flag: string;
}

interface ReadDocument {
  id: number;
  name: string;
  date: string;
  uploadDate?: string;
  results: ReadResult[];
  rawText: string;
  warnings: string[];
  provider: string;
  sourceUrl?: string;
}

function validDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000-")) return false;
  const parsed = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === date;
}

export function ReportReadingButton({ patientId, patientName }: { patientId: number; patientName: string }) {
  if (import.meta.env.VITE_PADDLE_REPORT_OCR_PILOT === "true") return <PaddleReportPilot patientId={patientId} patientName={patientName} />;
  return <ExistingReportReadingButton patientId={patientId} />;
}

function ExistingReportReadingButton({ patientId }: { patientId: number }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(0);
  const [notes, setNotes] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const readAndSave = async (retry = false) => {
    setOpen(true);
    setBusy(true);
    setSaved(0);
    setNotes([]);
    setErrors([]);
    let count = 0;
    try {
      const response = await fetch(
        `/api/patients/${patientId}/extract-lab-results`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ retry }) },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not read reports.");
      if (data.documents && !Array.isArray(data.documents)) throw new Error("Invalid report reading response.");
      const documents: ReadDocument[] = data.documents || [];
      const problems: string[] = [...(data.errors || [])];
      const skipped: string[] = [];

      const existingResponse = await fetch(`/api/patients/${patientId}/lab-results`);
      if (!existingResponse.ok) throw new Error("Could not check existing results. Nothing was saved.");
      const existing: { testName: string; date: string; results?: { rawValue?: string }; value?: number | null; unit?: string | null }[] = await existingResponse.json();
      const key = (name: string, date: string, value: string, unit: string) =>
        JSON.stringify([name.trim().toLowerCase(), date, value.trim(), unit.trim()]);
      const seen = new Set(existing.map((item) => key(item.testName, item.date, item.results?.rawValue ?? String(item.value ?? ""), item.unit || "")));

      for (const doc of documents) {
        const rows = doc.results.filter((row) => row.testName.trim() && row.value.trim());
        if (!rows.length) {
          skipped.push(`${doc.name}: no lab values were found.`);
          continue;
        }
        const usedUploadDate = !validDate(doc.date);
        const date = usedUploadDate ? doc.uploadDate || "" : doc.date;
        if (!validDate(date)) {
          problems.push(`${doc.name}: no valid date, so its results were not saved.`);
          continue;
        }
        if (usedUploadDate) skipped.push(`${doc.name}: no report date was read, so the upload date (${date}) was used.`);
        for (const result of rows) {
          const resultKey = key(result.testName, date, result.value, result.unit);
          if (seen.has(resultKey)) continue;
          const saveResponse = await fetch(`/api/patients/${patientId}/lab-results`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              date,
              testName: result.testName,
              value: exactLabNumber(result.value),
              unit: result.unit || null,
              status: result.status || null,
              results: {
                rawValue: result.value,
                referenceRange: result.referenceRange,
                flag: result.flag,
                ...(doc.id > 0 ? { sourceDocumentId: doc.id } : { sourcePatientDocumentId: -doc.id }),
                provider: doc.provider,
                autoRead: true,
                reviewed: false,
                dateKind: usedUploadDate ? "upload" : "report",
                rawText: doc.rawText,
              },
            }),
          });
          if (!saveResponse.ok) {
            problems.push(`${doc.name}: could not save ${result.testName}.`);
            continue;
          }
          seen.add(resultKey);
          count += 1;
          setSaved(count);
        }
      }
      setNotes(skipped);
      setErrors(problems.length || count || skipped.length ? problems : [data.message || "No readable reports found."]);
      if (count) toast({ title: `${count} lab result(s) added`, description: "Auto-read from reports and not verified." });
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "Could not read reports."]);
    } finally {
      if (count) {
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/lab-results`] });
        queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId, "pregnancy-episodes"] });
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/pregnancy-episodes`] });
      }
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-7 gap-1 text-[11px] text-saivie-teal"
        onClick={() => void readAndSave()}
        disabled={busy}
        data-testid="button-read-reports-investigation"
      >
        <Sparkle className="h-3 w-3" /> Read Reports
      </Button>
      <Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add lab results from reports</DialogTitle>
            <DialogDescription>
              Values are read from the reports and added to the lab record automatically, marked as auto-read and not verified. Check them against the original reports.
            </DialogDescription>
          </DialogHeader>
          {busy && (
            <p role="status" className="flex items-center gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Reading reports and saving results...
            </p>
          )}
          {!busy && saved > 0 && <p role="status" className="text-sm font-medium">{saved} result(s) added to the lab record.</p>}
          {notes.map((note, index) => <p key={index} className="text-xs text-amber-800">{note}</p>)}
          {errors.map((error, index) => <p role="alert" key={index} className="text-sm text-rose-700">{error}</p>)}
          {errors.length > 0 && !busy && <Button variant="outline" size="sm" onClick={() => void readAndSave(true)}>Retry failed reports</Button>}
        </DialogContent>
      </Dialog>
    </>
  );
}
