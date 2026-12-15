import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { receptionRequest } from "@/lib/authenticatedFetch";

type Appointment = { id: number; patientId: number | null };
type UploadTarget = { appointment: Appointment; patient?: never } | { patient: { id: number }; appointment?: never };

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the file."));
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

export function ReceptionReportUpload({ appointment, patient, patientName }: UploadTarget & { patientName: string }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<"lab" | "investigation">("lab");
  const [confirmed, setConfirmed] = useState(false);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const queryClient = useQueryClient();
  const patientId = appointment ? appointment.patientId : patient.id;
  const reset = () => {
    setFile(null); setKind("lab"); setConfirmed(false); setError(""); setSaved(false); setUploadId(null);
  };
  const upload = async () => {
    if (!file || !confirmed || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Report must be 5 MB or less.");
      if (!globalThis.crypto?.randomUUID) throw new Error("A secure connection is required to upload reports.");
      const requestId = uploadId || globalThis.crypto.randomUUID();
      setUploadId(requestId);
      const fileData = await readFile(file);
      const endpoint = appointment ? `/api/reception/appointments/${appointment.id}/reports` : `/api/reception/patients/${patient.id}/reports`;
      await receptionRequest(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uploadId: requestId, fileName: file.name, mimeType: file.type, fileData, kind, confirmedPatient: true }),
      });
      setSaved(true);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/documents`] }),
        queryClient.invalidateQueries({ queryKey: ["reception-clinical", patientId] }),
      ]);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not upload the report.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  return <>
    <Button size="sm" variant="outline" disabled={patientId == null} onClick={() => setOpen(true)} data-testid={appointment ? `btn-upload-report-${appointment.id}` : `btn-upload-patient-report-${patient.id}`}>
      <Upload className="mr-1 h-3 w-3" />Upload report
    </Button>
    <Dialog open={open} onOpenChange={(value) => { if (!saving) { setOpen(value); if (!value) reset(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload report · {patientName}</DialogTitle>
          <DialogDescription>The original report is stored securely. Readable lab results import automatically in the background and are marked as not clinically verified.</DialogDescription>
        </DialogHeader>
        {saved ? <p role="status" className="text-sm">Report uploaded. Results will import automatically; the doctor can view the original and imported values in the patient summary.</p> : <>
          <label className="grid gap-1 text-sm">Report type
            <select className="min-h-11 rounded-md border bg-background px-2" value={kind} disabled={saving} onChange={(event) => {
              setKind(event.target.value === "investigation" ? "investigation" : "lab"); setUploadId(null);
            }}>
              <option value="lab">Lab report</option>
              <option value="investigation">Other investigation / scan</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">PDF or image (maximum 5 MB)
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => {
              setFile(event.target.files?.[0] || null); setConfirmed(false); setError(""); setUploadId(null);
            }} />
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={saving} onChange={(event) => setConfirmed(event.target.checked)} />
            I confirmed this report belongs to {patientName}.
          </label>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <Button type="button" disabled={!file || !confirmed || saving} onClick={() => void upload()}>{saving ? "Uploading..." : "Upload report"}</Button>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
