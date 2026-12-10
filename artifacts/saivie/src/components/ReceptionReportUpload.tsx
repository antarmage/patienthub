import { useState } from "react";
import { Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { receptionRequest } from "@/lib/authenticatedFetch";

type Appointment = { id: number; patientId: number | null };

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the file."));
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

export function ReceptionReportUpload({ appointment, patientName }: { appointment: Appointment; patientName: string }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<"lab" | "investigation">("lab");
  const [confirmed, setConfirmed] = useState(false);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const queryClient = useQueryClient();
  const reset = () => {
    setFile(null); setKind("lab"); setConfirmed(false); setError(""); setSaved(false); setUploadId(null);
  };
  const upload = async () => {
    if (!file || !confirmed || saving) return;
    setSaving(true);
    setError("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Report must be 5 MB or less.");
      if (!globalThis.crypto?.randomUUID) throw new Error("A secure connection is required to upload reports.");
      const requestId = uploadId || globalThis.crypto.randomUUID();
      setUploadId(requestId);
      const fileData = await readFile(file);
      await receptionRequest(`/api/reception/appointments/${appointment.id}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uploadId: requestId, fileName: file.name, mimeType: file.type, fileData, kind, confirmedPatient: true }),
      });
      setSaved(true);
      await queryClient.invalidateQueries({ queryKey: [`/api/patients/${appointment.patientId}/documents`] });
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not upload the report.");
    } finally {
      setSaving(false);
    }
  };
  return <>
    <Button size="sm" variant="outline" disabled={appointment.patientId == null} onClick={() => setOpen(true)} data-testid={`btn-upload-report-${appointment.id}`}>
      <Upload className="mr-1 h-3 w-3" />Upload report
    </Button>
    <Dialog open={open} onOpenChange={(value) => { if (!saving) { setOpen(value); if (!value) reset(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload report · {patientName}</DialogTitle>
          <DialogDescription>The original is stored in the clinic S3 bucket. A clinician can add its lab values to the record with Read Reports; they are marked auto-read and not verified.</DialogDescription>
        </DialogHeader>
        {saved ? <p role="status" className="text-sm">Report uploaded. A clinician can add its values with Read Reports.</p> : <>
          <label className="grid gap-1 text-sm">Report type
            <select className="min-h-11 rounded-md border bg-background px-2" value={kind} onChange={(event) => {
              setKind(event.target.value === "investigation" ? "investigation" : "lab"); setUploadId(null);
            }}>
              <option value="lab">Lab report</option>
              <option value="investigation">Other investigation / scan</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">PDF or image (maximum 5 MB)
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => {
              setFile(event.target.files?.[0] || null); setConfirmed(false); setError(""); setUploadId(null);
            }} />
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            I confirmed this report belongs to {patientName}.
          </label>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <Button type="button" disabled={!file || !confirmed || saving} onClick={() => void upload()}>{saving ? "Uploading..." : "Upload report"}</Button>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
