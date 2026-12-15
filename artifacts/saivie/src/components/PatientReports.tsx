import React, { useEffect, useState } from "react";
import { ExternalLink, Eye, FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { authenticatedFetch } from "@/lib/authenticatedFetch";
import { RecordScenarioIllustration } from "./RecordScenarioIllustration";
import { recordedLabValue, recordedLabReferenceRange } from "@/lib/labReading";

type AnyRecord = Record<string, any>;

export type ReportKind = "Lab" | "USG" | "Investigation";

export function reportKind(doc: AnyRecord | null | undefined): ReportKind | null {
  const text = `${doc?.type || ""} ${doc?.category || ""}`;
  if (/usg|ultrasound/i.test(text)) return "USG";
  if (/lab|blood/i.test(text)) return "Lab";
  if (/investigation/i.test(text)) return "Investigation";
  return null;
}

export function reportFileLink(patientId: number | string | null | undefined, doc: AnyRecord | null | undefined): { url: string; external: boolean } | null {
  if (!doc) return null;
  if (patientId != null && doc.metadata?.patientDocumentOnly === true && Number.isSafeInteger(doc.metadata.patientDocumentId) && doc.metadata.patientDocumentId > 0) {
    return { url: `/api/patients/${patientId}/ocr-original/patient-document/${doc.metadata.patientDocumentId}/file`, external: false };
  }
  if (patientId != null && doc.id != null && doc.metadata?.patientDocumentId) {
    return { url: `/api/patients/${patientId}/documents/${doc.id}/file`, external: false };
  }
  const drive = doc.metadata?.driveViewUrl;
  if (typeof drive === "string" && /^https:\/\//.test(drive)) return { url: drive, external: true };
  return null;
}

function formatDate(value: unknown): string {
  if (!value) return "";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export async function fetchReportFile(url: string, signal: AbortSignal): Promise<Blob> {
  const response = await authenticatedFetch(url, { signal });
  if (!response.ok) throw new Error(response.status === 401 ? "Your session has expired. Please sign in again." : "Could not open the report. Check your access and try again.");
  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!contentType || !["application/pdf", "image/jpeg", "image/png", "image/webp", "application/octet-stream"].includes(contentType)) {
    throw new Error("The server did not return a report file.");
  }
  return response.blob();
}

export function ReportViewButton({ patientId, doc, className = "" }: { patientId: number | string | null | undefined; doc: AnyRecord; className?: string }) {
  const [open, setOpen] = useState(false);
  const [fileUrl, setFileUrl] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const link = reportFileLink(patientId, doc);
  const localUrl = link && !link.external ? link.url : null;
  useEffect(() => {
    if (!open || !localUrl) return;
    const controller = new AbortController();
    let objectUrl = "";
    setFileUrl("");
    setError("");
    void (async () => {
      try {
        const file = await fetchReportFile(localUrl, controller.signal);
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(file);
        setFileUrl(objectUrl);
      } catch (issue) {
        if (!controller.signal.aborted) setError(issue instanceof Error ? issue.message : "Could not open the report. Please try again.");
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, localUrl, attempt]);
  if (!link) return null;
  const testId = `button-view-report-${doc.id}`;
  if (link.external) {
    return (
      <a href={link.url} target="_blank" rel="noopener noreferrer" data-testid={testId} className={`inline-flex h-7 items-center gap-1 rounded-md border border-saivie-border px-2 text-[11px] font-medium text-saivie-teal hover:bg-saivie-surface-muted ${className}`}>
        <ExternalLink className="h-3 w-3" /> View
      </a>
    );
  }
  return (
    <>
      <Button type="button" size="sm" variant="outline" className={`h-7 gap-1 px-2 text-[11px] text-saivie-teal ${className}`} onClick={() => setOpen(true)} data-testid={testId}>
        <Eye className="h-3 w-3" /> View
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="flex h-[90vh] max-w-5xl flex-col gap-2 p-3">
          <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0 pr-8">
            <DialogTitle className="truncate text-sm">{doc.name || "Report"}</DialogTitle>
            {fileUrl && <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs text-saivie-teal hover:underline">
              <ExternalLink className="h-3 w-3" /> New tab
            </a>}
          </DialogHeader>
          {error ? <div role="alert" className="text-sm text-rose-700">{error} <button type="button" className="underline" onClick={() => setAttempt((value) => value + 1)}>Retry</button></div>
            : !fileUrl ? <p role="status" className="text-sm">Loading report...</p>
            : <iframe src={fileUrl} title={doc.name || "Report"} className="min-h-0 w-full flex-1 rounded border border-saivie-border bg-white" data-testid="report-viewer-frame" />}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PatientReportsList({ patientId, documents, labResults = [], isLoading, isError, onRetry, onDelete, pregnancy = false }: { patientId: number | string | null | undefined; documents: AnyRecord[]; labResults?: { id?: number; testName: string; date: string; value?: number | null; unit?: string | null; results?: unknown }[]; isLoading?: boolean; isError?: boolean; onRetry?: () => void; onDelete?: (id: number) => Promise<void>; pregnancy?: boolean }) {
  const [selectedReport, setSelectedReport] = useState<AnyRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const reports = documents
    .filter((doc) => reportKind(doc))
    .sort((a, b) => String(b.date || b.createdAt || "").localeCompare(String(a.date || a.createdAt || "")));

  return (
    <section className="rounded-lg border border-saivie-border bg-white" data-testid="patient-reports">
      <h3 className="flex items-center gap-2 border-b border-saivie-border px-3 py-2 text-xs font-bold uppercase tracking-wide text-saivie-plum">
        <FileText className="h-3.5 w-3.5 text-saivie-teal" /> Reports
        {reports.length > 0 && <span className="ml-auto rounded-full bg-saivie-sage px-1.5 text-[10px] text-saivie-teal">{reports.length}</span>}
      </h3>
      <div className="overflow-x-auto">
      <table className="w-full text-left text-xs" aria-label="Lab and USG reports">
        <thead className="border-b border-saivie-border bg-saivie-surface-muted text-saivie-plum">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Type</th>
            <th scope="col" className="px-3 py-2 font-medium">Report</th>
            <th scope="col" className="px-3 py-2 font-medium">Date</th>
            <th scope="col" className="px-3 py-2 font-medium">File</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
      {isLoading ? (
        <tr><td colSpan={4}><p role="status" className="px-3 py-2 text-xs text-saivie-plum">Loading…</p></td></tr>
      ) : isError ? (
        <tr><td colSpan={4}><p role="alert" className="px-3 py-2 text-xs text-rose-700">
          Couldn't load reports. {onRetry && <button type="button" className="font-semibold underline" onClick={onRetry}>Retry</button>}
        </p></td></tr>
      ) : reports.length === 0 ? (
        <tr><td colSpan={4} className="px-4 py-6 text-center" data-testid="reports-empty-state">
          <RecordScenarioIllustration scenario="scans" pregnancy={pregnancy} decorative />
          <p className="mt-2 text-xs text-saivie-plum">No lab or USG reports uploaded.</p>
        </td></tr>
      ) : (
        <>
          {reports.map((doc) => {
            const rows = labResults.filter((lab) => {
              if (!lab.results || typeof lab.results !== "object") return false;
              const details = lab.results as Record<string, unknown>;
              const patientSource = details.sourcePatientDocumentId ??
                (details.source === "Patient-uploaded lab report" ? details.sourceDocumentId : undefined);
              return (doc.metadata?.patientDocumentOnly !== true && details.source !== "Patient-uploaded lab report" && Number(details.sourceDocumentId) === doc.id) ||
                (doc.metadata?.patientDocumentId != null && Number(patientSource) === Number(doc.metadata.patientDocumentId));
            });
            return <React.Fragment key={doc.id}>
            <tr data-testid={`report-row-${doc.id}`} className="[&>td]:align-top">
              <td className="px-3 py-2"><span className={`rounded px-1 text-center text-[10px] font-bold ${reportKind(doc) === "USG" ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700"}`}>{reportKind(doc)}</span></td>
              <td className="max-w-48 break-words px-3 py-2 font-medium text-saivie-plum">
                {doc.name || "Report"}{doc.metadata?.reviewed === false && <span className="block text-[10px] text-amber-800">Not clinically reviewed</span>}
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-[10px] text-saivie-plum">{doc.metadata?.dateKind === "upload" && <span className="block">Uploaded </span>}{formatDate(doc.date)}</td>
              <td className="px-3 py-2"><div className="flex items-center gap-2">
                {reportFileLink(patientId, doc) ? <ReportViewButton patientId={patientId} doc={doc} /> : <span className="text-[10px] text-slate-400">No file</span>}
                {onDelete && doc.id > 0 && <Button type="button" variant="outline" size="sm" className="h-7 gap-1 px-2 text-[11px] text-rose-700" aria-label={`Delete ${doc.name || "report"}`} data-testid={`button-delete-report-${doc.id}`} onClick={() => { setDeleteError(""); setSelectedReport(doc); }}>
                  <Trash2 className="h-3 w-3" /> Delete
                </Button>}
              </div></td>
            </tr>
            {(doc.metadata?.reportImport || rows.length > 0) && <tr><td colSpan={4} className="px-3 pb-3 text-saivie-plum">
                {doc.metadata?.reportImport && <div className="mt-1 text-xs">
                  {["pending", "processing"].includes(doc.metadata.reportImport.state) && <p role="status">Importing results automatically...</p>}
                  {doc.metadata.reportImport.state === "ready" && <p>{doc.metadata.reportImport.importedCount ?? rows.length} results on file. Auto-extracted values are not clinically verified. Extraction can miss results; view the original for the complete report.</p>}
                  {doc.metadata.reportImport.state === "failed" && <p role="alert" className="text-rose-700">{doc.metadata.reportImport.error || "Automatic import failed. Use Refresh / retry imports."}</p>}
                  {doc.metadata.reportImport.state === "disabled" && <p role="alert" className="text-amber-800">Automatic import is disabled on this server.</p>}
                  {doc.metadata.reportImport.warning && <p className="mt-1 text-amber-800">{doc.metadata.reportImport.warning}</p>}
                </div>}
                {rows.length > 0 && <details className="mt-2">
                    <summary className="cursor-pointer py-2 text-sm text-saivie-teal">View all {rows.length} results</summary>
                    <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {rows.map((lab, index) => {
                        const details = lab.results as Record<string, unknown>;
                        return <li key={lab.id ?? index} className="min-w-0 break-words border-t border-saivie-border pt-2">
                          <p>{lab.testName}</p><p className="font-semibold">{recordedLabValue(lab)}</p>
                          {recordedLabReferenceRange(lab) && <p>Ref {recordedLabReferenceRange(lab)}</p>}
                          {typeof details.flag === "string" && details.flag && <p>Recorded flag: {details.flag}</p>}
                          <p>{details.dateKind === "upload" ? "Upload date (report date unreadable): " : "Report date: "}{formatDate(lab.date)}</p>
                          {details.autoRead === true && details.reviewed !== true && <p className="text-amber-800">Auto-extracted · not clinically verified</p>}
                        </li>;
                      })}
                    </ul>
                  </details>}
            </td></tr>}
            </React.Fragment>;
          })}
        </>
      )}
        </tbody>
      </table>
      </div>
      <AlertDialog open={selectedReport !== null} onOpenChange={(open) => { if (!open && !deleting) setSelectedReport(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this report?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedReport?.name || "This report"} will be removed. Its stored file will be deleted from the system. Reports linked to saved lab results cannot be deleted here.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="text-sm text-rose-700">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={deleting} onClick={() => {
              if (!selectedReport || !onDelete) return;
              setDeleting(true);
              setDeleteError("");
              void onDelete(selectedReport.id).then(() => setSelectedReport(null))
                .catch((error: unknown) => setDeleteError(error instanceof Error ? error.message : "Could not delete the report. Try again."))
                .finally(() => setDeleting(false));
            }}>{deleting ? "Deleting..." : "Delete report"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
