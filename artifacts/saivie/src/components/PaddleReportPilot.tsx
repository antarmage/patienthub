import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { authenticatedFetch, readApiResponse } from "@/lib/authenticatedFetch";
import { exactLabNumber } from "@/lib/labReading";
import { readPaddleReport } from "@/lib/paddleReportOcr";
import type { ReportPage } from "@/lib/paddlePdfText";
import { reviewedPaddleResult, type PilotReport } from "@/lib/paddleReportReview";

type Result = { testName: string; date: string; value?: number | null; unit?: string | null; results?: { rawValue?: string } | null };

export function PaddleReportPilot({ patientId, patientName }: { patientId: number; patientName: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<PilotReport[]>([]);
  const [selected, setSelected] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [pages, setPages] = useState<ReportPage[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [testName, setTestName] = useState("");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [date, setDate] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const savingRef = useRef(false);
  const fileUrlRef = useRef("");
  const mountedRef = useRef(false);
  const queryClient = useQueryClient();
  const report = reports.find((item) => `${item.source}:${item.id}` === selected);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = "";
    };
  }, []);

  function replaceFileUrl(url: string) {
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    fileUrlRef.current = url;
    setFileUrl(url);
  }

  async function openPilot() {
    setOpen(true);
    setBusy(true);
    setError("");
    setMessage("");
    setReports([]);
    try {
      const body = await readApiResponse(await authenticatedFetch(`/api/patients/${patientId}/ocr-pilot/reports`));
      if (!body || typeof body !== "object" || !("reports" in body) || !Array.isArray(body.reports)) throw new Error("Invalid report list.");
      setReports(body.reports);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not list reports.");
    } finally {
      setBusy(false);
    }
  }

  function chooseReport(next: string) {
    setSelected(next);
    replaceFileUrl("");
    setPages([]);
    setTestName("");
    setValue("");
    setUnit("");
    setDate("");
    setConfirmed(false);
    setMessage("");
    setError("");
  }

  async function readReport() {
    if (!report) return;
    setBusy(true);
    setError("");
    setMessage("");
    setPages([]);
    replaceFileUrl("");
    setConfirmed(false);
    try {
      const response = await authenticatedFetch(`/api/patients/${patientId}/ocr-original/${report.source}/${report.id}/file`);
      if (!response.ok) throw new Error("Could not open the report. Check your access and retry.");
      const blob = await response.blob();
      if (blob.size > 10 * 1024 * 1024) throw new Error("Reports must be 10 MB or less.");
      if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(blob.type)) throw new Error("The server did not return a supported report file.");
      if (!mountedRef.current) return;
      replaceFileUrl(URL.createObjectURL(blob));
      const text = await readPaddleReport(blob);
      setPages(text);
      if (!text.some((page) => page.nativeText.trim() || page.ocrText?.trim())) setError("No readable text was found. Check the original report.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not read the report. Check the original and retry.");
    } finally {
      setBusy(false);
    }
  }

  async function saveResult() {
    if (savingRef.current || !report || !confirmed || !testName.trim() || !date || exactLabNumber(value) === null || !unit.trim()) return;
    savingRef.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    let saving = false;
    let saveConfirmed = false;
    try {
      const payload = reviewedPaddleResult(report, { date, testName, value, unit, confirmed });
      const existing = await readApiResponse(await authenticatedFetch(`/api/patients/${patientId}/lab-results`));
      if (!Array.isArray(existing)) throw new Error("Could not check existing results. Nothing was saved.");
      const duplicate = (existing as Result[]).some((item) =>
        item.testName.trim().toLowerCase() === testName.trim().toLowerCase() && item.date.slice(0, 10) === date &&
        (item.results?.rawValue ?? String(item.value ?? "")) === value.trim() && (item.unit || "").trim() === unit.trim());
      if (duplicate) throw new Error("This result already exists in the lab record. Nothing was saved.");
      saving = true;
      const response = await authenticatedFetch(`/api/patients/${patientId}/lab-results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await readApiResponse(response);
      saveConfirmed = true;
      setMessage("Verified result added to the lab record.");
      setTestName("");
      setValue("");
      setUnit("");
      setConfirmed(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/lab-results`] }),
        queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId, "pregnancy-episodes"] }),
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/pregnancy-episodes`] }),
      ]);
    } catch (issue) {
      setError(saveConfirmed ? "The result was saved, but the display could not be refreshed. Reload the lab record."
        : saving ? "Could not confirm the save. Check the lab record before retrying."
        : issue instanceof Error ? issue.message : "Could not check the lab record. Nothing was saved.");
      setConfirmed(false);
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  const inputClass = "w-full rounded-md border border-saivie-border bg-white px-2 py-1.5 text-sm";
  return <>
    <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px] text-saivie-teal" onClick={() => void openPilot()}>
      <Sparkle className="h-3 w-3" /> Read Reports (pilot)
    </Button>
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setOpen(next); if (!next) chooseReport(""); } }}>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review report reading</DialogTitle>
          <DialogDescription>Extracted text and OCR can miss decimals or mix up text. Verify the patient, date, test, value and unit against the original before saving each result.</DialogDescription>
        </DialogHeader>
        <p className="text-sm font-medium">Patient: {patientName} (ID {patientId})</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-52 flex-1 text-sm font-medium">Stored report
            <select className={inputClass} value={selected} disabled={busy} onChange={(event) => chooseReport(event.target.value)}>
              <option value="">Select a report</option>
              {reports.map((item) => <option key={`${item.source}:${item.id}`} value={`${item.source}:${item.id}`}>{item.name} ({item.date || "date unavailable"})</option>)}
            </select>
          </label>
          <Button type="button" disabled={!report || busy} onClick={() => void readReport()}>Read report</Button>
        </div>
        {!busy && !reports.length && !error && <p className="text-sm">No stored lab reports available.</p>}
        {busy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Processing, please wait...</p>}
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
        {fileUrl && <div className="grid gap-4 lg:grid-cols-2">
          <div className="lg:sticky lg:top-0 lg:self-start">
            <h3 className="mb-2 text-sm font-semibold">Original report</h3>
            <iframe src={fileUrl} title="Original report" className="h-96 w-full rounded-md border border-saivie-border bg-white" />
            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-saivie-teal underline">Open original in a new tab</a>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Unverified report text</h3>
            <p className="mb-2 text-xs">Text may be missing, incorrect or out of order. Do not rely on it to associate a value with a test.</p>
            <div className="max-h-96 overflow-auto rounded-md border border-saivie-border p-3 text-sm">
              {pages.map((page, index) => <section key={index}>
                <h4 className="font-semibold">Page {index + 1}</h4>
                {page.nativeText && <><p className="text-xs font-medium">PDF text layer</p><pre className="whitespace-pre-wrap break-words font-sans">{page.nativeText}</pre></>}
                {page.ocrText !== null && <><p className="text-xs font-medium">OCR text</p><pre className="whitespace-pre-wrap break-words font-sans">{page.ocrText || "No text recognized."}</pre></>}
              </section>)}
            </div>
        {pages.length > 0 && <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); void saveResult(); }}>
          <h3 className="text-sm font-semibold">Enter one result from the original</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Report date<input className={inputClass} type="date" required disabled={busy} value={date} onChange={(event) => { setDate(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Test name<input className={inputClass} required disabled={busy} maxLength={100} value={testName} onChange={(event) => { setTestName(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Value<input className={inputClass} required disabled={busy} maxLength={50} inputMode="decimal" value={value} onChange={(event) => { setValue(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Unit<input className={inputClass} required disabled={busy} maxLength={25} value={unit} onChange={(event) => { setUnit(event.target.value); setConfirmed(false); }} /></label>
          </div>
          {value && exactLabNumber(value) === null && <p className="text-sm text-rose-700">Enter an exact numeric value as shown in the report.</p>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I checked the patient, report date, test, value and unit against the original report.</label>
          <Button type="submit" disabled={busy || !confirmed || !testName.trim() || !unit.trim() || !date || exactLabNumber(value) === null}>Save verified result</Button>
        </form>}
          </div>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
