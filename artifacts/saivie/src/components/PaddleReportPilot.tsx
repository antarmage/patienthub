import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { authenticatedFetch, readApiResponse } from "@/lib/authenticatedFetch";
import { exactLabNumber } from "@/lib/labReading";
import { readPaddleReport } from "@/lib/paddleReportOcr";
import type { ReportPage } from "@/lib/paddlePdfText";
import { reportDrafts, reviewedPaddleResult, type PilotReport, type ReportDraft } from "@/lib/paddleReportReview";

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
  const [referenceRange, setReferenceRange] = useState("");
  const [flag, setFlag] = useState("");
  const [drafts, setDrafts] = useState<ReportDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const savingRef = useRef(false);
  const dateInputRef = useRef<HTMLInputElement>(null);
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
    setReferenceRange("");
    setFlag("");
    setDrafts([]);
    setActiveDraftId(null);
    setConfirmed(false);
    setMessage("");
    setError("");
  }

  function reviewDraft(draft?: ReportDraft) {
    setActiveDraftId(draft?.id ?? null);
    setTestName(draft?.testName ?? "");
    setValue(draft?.value ?? "");
    setUnit(draft?.unit ?? "");
    setDate(draft?.date ?? "");
    setReferenceRange(draft?.referenceRange ?? "");
    setFlag(draft?.flag ?? "");
    setConfirmed(false);
    setError("");
    setMessage("");
    requestAnimationFrame(() => dateInputRef.current?.focus());
  }

  async function readReport() {
    if (!report) return;
    setBusy(true);
    setError("");
    setMessage("");
    setPages([]);
    setDrafts([]);
    reviewDraft();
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
      const candidates = reportDrafts(text);
      setDrafts(candidates);
      setMessage(candidates.length
        ? `${candidates.length} unverified draft row(s) found. Review each against the original before saving. PDF and OCR suggestions may overlap or disagree.`
        : "No supported test rows were identified. Check the original and enter missing results manually.");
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
      const payload = reviewedPaddleResult(report, { date, testName, value, unit, referenceRange, flag, confirmed });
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
      setReferenceRange("");
      setFlag("");
      setDrafts((current) => current.filter((draft) => draft.id !== activeDraftId));
      setActiveDraftId(null);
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
          <DialogDescription>Reading creates unverified draft rows, not saved results. Extraction can miss rows or decimals and mix up columns. Verify each result against the original before saving it to the summary.</DialogDescription>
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
        {pages.length > 0 && <div className="mt-4 space-y-4">
          {drafts.length > 0 && <section aria-label="Unverified extracted rows">
            <h3 className="text-sm font-semibold">Unverified extracted rows</h3>
            <p className="mt-1 text-xs">Review one row at a time below. Missing rows must be entered manually. Nothing here is saved yet.</p>
            <ul className="mt-3 max-h-80 space-y-2 overflow-auto">
              {drafts.map((draft) => <li key={draft.id} className="rounded-md border border-saivie-border p-3">
                <p className="break-words text-sm font-medium">{draft.testName}: {draft.value} {draft.unit}</p>
                <p className="mt-1 text-xs">Page {draft.page} · {draft.source}{draft.referenceRange ? ` · Ref ${draft.referenceRange}` : ""}{draft.flag ? ` · Flag ${draft.flag}` : ""}</p>
                <Button type="button" className="mt-2" size="sm" variant="outline" disabled={busy} aria-pressed={activeDraftId === draft.id} onClick={() => reviewDraft(draft)}>Review {draft.testName}</Button>
              </li>)}
            </ul>
          </section>}
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => reviewDraft()}>Enter a result manually</Button>
          <form className="space-y-3 rounded-md border border-saivie-border p-3" onSubmit={(event) => { event.preventDefault(); void saveResult(); }}>
          <h3 className="text-sm font-semibold">{activeDraftId ? "Check and edit selected result" : "Enter one result from the original"}</h3>
          {activeDraftId && <p className="break-words text-xs">Extracted line: {drafts.find((draft) => draft.id === activeDraftId)?.sourceLine}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Report date<input ref={dateInputRef} className={inputClass} type="date" required disabled={busy} value={date} onChange={(event) => { setDate(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Test name<input className={inputClass} required disabled={busy} maxLength={100} value={testName} onChange={(event) => { setTestName(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Value<input className={inputClass} required disabled={busy} maxLength={50} inputMode="decimal" value={value} onChange={(event) => { setValue(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Unit<input className={inputClass} required disabled={busy} maxLength={25} value={unit} onChange={(event) => { setUnit(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Reference range (if recorded)<input className={inputClass} disabled={busy} maxLength={100} value={referenceRange} onChange={(event) => { setReferenceRange(event.target.value); setConfirmed(false); }} /></label>
            <label className="text-sm">Flag (only as recorded)<input className={inputClass} disabled={busy} maxLength={50} value={flag} onChange={(event) => { setFlag(event.target.value); setConfirmed(false); }} /></label>
          </div>
          {value && exactLabNumber(value) === null && <p className="text-sm text-rose-700">This form supports exact numeric values only. Do not remove qualifiers such as &lt; or &gt; to save a result; use the original report.</p>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I checked the patient, report date, test, value, unit, reference range and flag against the original report.</label>
          <Button type="submit" disabled={busy || !confirmed || !testName.trim() || !unit.trim() || !date || exactLabNumber(value) === null}>Save verified result</Button>
        </form></div>}
          </div>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
