import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { Pool } from "pg";
import type { Express, Request, Response } from "express";
import type { AccessActor } from "./clinical-access";
import { logger } from "./lib/logger";
import { readS3ObjectAsBuffer } from "./lib/s3-storage";
import { downloadFileAsBuffer } from "./google-drive";

const exec = promisify(execFile);
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PAGES = 10;

class ReportOcrError extends Error {}

export type OcrResult = { testName: string; value: string; unit: string; referenceRange: string; status: string; flag: string };

// Only suggest rows containing a numeric value and an explicit, recognizable unit.
const KNOWN_PLAIN_UNITS = /^(?:fl|pg|g|mg|iu|u|mmol|ng|mm)$/i;
const ROW_PATTERN = /^\s*([A-Za-z][A-Za-z0-9 ()/.,%+-]{1,100}?)\s+(?:([HL])\s+)?([<>]?\s*\d+(?:\.\d+)?)\s+((?:10\^\d+\s*)?[A-Za-zµμ%/][A-Za-z0-9µμ/%^.*-]{0,24})(?:\s+(\d+(?:\.\d+)?\s*-\s*\d+(?:\.\d+)?|[<>]\s*\d+(?:\.\d+)?))?\s*$/;

export function extractReportRows(text: string): OcrResult[] {
  const rows: OcrResult[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(ROW_PATTERN);
    if (match && !/^(?:age|sex|gender|patient|date|report|sample|specimen|doctor|physician|address|phone|mobile|id)\b/i.test(match[1].trim())
        && (match[4].includes("/") || match[4].includes("%") || KNOWN_PLAIN_UNITS.test(match[4]))) {
      rows.push({ testName: match[1].trim(), value: match[3].replace(/\s+/g, ""), unit: match[4].trim(), referenceRange: match[5]?.replace(/\s+/g, " ").trim() || "", status: "", flag: match[2] || "" });
    }
  }
  return rows;
}

// Sample collection date, falling back to the reported date; dd-mm-yyyy or dd/mm/yyyy only.
export function extractReportDate(text: string): string {
  for (const label of ["collected", "reported"]) {
    const match = text.match(new RegExp(`${label}\\s*[:\\-]?\\s*(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{4})`, "i"));
    if (!match) continue;
    const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  return "";
}

export async function readReportOcr(bytes: Buffer, mimeType: string): Promise<{ rawText: string; results: OcrResult[] }> {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new ReportOcrError("Report must be 10 MB or less.");
  const extensions: Record<string, string> = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
  const extension = extensions[mimeType];
  if (!extension) throw new ReportOcrError("Unsupported report format. Use PDF, JPEG, PNG or WebP.");
  const valid = mimeType === "application/pdf" ? bytes.subarray(0, 5).toString() === "%PDF-"
    : mimeType === "image/jpeg" ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : mimeType === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
  if (!valid) throw new ReportOcrError("Report content does not match its file type.");
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "saivie-report-"));
  const input = path.join(directory, `report${extension}`);
  const env = { PATH: process.env.PATH, HOME: directory, LANG: "C", OMP_THREAD_LIMIT: "1" };
  try {
    await fs.writeFile(input, bytes, { mode: 0o600 });
    let pageCount = 1;
    if (mimeType === "application/pdf") {
      const { stdout } = await exec("pdfinfo", [input], { timeout: 30_000, maxBuffer: 1024 * 1024, env });
      pageCount = Number(stdout.match(/^Pages:\s+(\d+)\s*$/m)?.[1]);
      if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > MAX_PAGES) throw new ReportOcrError(`Reports must have between 1 and ${MAX_PAGES} readable pages.`);
    }
    const pages: string[] = [];
    for (let page = 1; page <= pageCount; page++) {
      let image = input;
      if (mimeType === "application/pdf") {
        const prefix = path.join(directory, "page");
        await exec("pdftoppm", ["-f", String(page), "-l", String(page), "-singlefile", "-scale-to", "2000", "-png", input, prefix], { timeout: 60_000, maxBuffer: 1024 * 1024, env });
        image = `${prefix}.png`;
      }
      const dimensions = await exec("identify", ["-limit", "memory", "128MiB", "-limit", "map", "128MiB", "-limit", "disk", "0", "-ping", "-format", "%w %h", image], { timeout: 15_000, maxBuffer: 4096, env });
      const match = dimensions.stdout.match(/^(\d+) (\d+)$/);
      if (!match || Number(match[1]) * Number(match[2]) > 20_000_000) throw new ReportOcrError("Report image exceeds the 20 megapixel limit or has multiple frames.");
      const { stdout } = await exec("tesseract", [image, "stdout", "-l", "eng", "--psm", "6", "-c", "preserve_interword_spaces=1"], {
        timeout: 120_000, maxBuffer: 1024 * 1024, env,
      });
      if (!stdout.trim()) throw new ReportOcrError(`No readable text was found on page ${page}.`);
      pages.push(stdout.trim());
      if (image !== input) await fs.unlink(image);
    }
    const rawText = pages.join("\n\n").trim();
    if (!rawText) throw new ReportOcrError("No readable text was found.");
    if (rawText.length > 100_000) throw new ReportOcrError("Report text exceeds the supported size.");
    return { rawText, results: extractReportRows(rawText) };
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

export async function ensureReportOcrSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS report_ocr_jobs (
      id bigserial PRIMARY KEY,
      patient_id integer NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      document_id integer UNIQUE REFERENCES documents(id) ON DELETE CASCADE,
      patient_document_id integer UNIQUE REFERENCES patient_documents(id) ON DELETE CASCADE,
      state text NOT NULL DEFAULT 'pending',
      raw_text text,
      error text,
      started_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK (num_nonnulls(document_id, patient_document_id) = 1)
    )
  `);
}

type Job = { id: string; patient_id: number; document_id: number | null; patient_document_id: number | null };
type Source = { patientId: number; mimeType: string | null; fileData: string | null; s3Key: string | null; docType?: string | null };

export function registerReportOcrOriginalRoute(app: Express, dependencies: {
  authenticate(req: Request, res: Response): Promise<AccessActor | null>;
  getDocuments(patientId: number): Promise<Array<{ id: number; metadata: unknown; name?: string; date?: string; type?: string | null; category?: string | null }>>;
  getPatientDocument(id: number): Promise<Source | undefined>;
  getPatientDocuments?(patientId: number): Promise<Array<{ id: number; fileName: string; docType: string | null; uploadedAt: string }>>;
  downloadDriveFile?(id: string, maxBytes: number): Promise<Buffer>;
}) {
  app.get("/api/patients/:id/ocr-pilot/reports", async (req, res) => {
    const actor = await dependencies.authenticate(req, res);
    if (!actor) { if (!res.headersSent) res.status(401).json({ error: "Authentication required." }); return; }
    if (!("role" in actor) || !["clinician", "owner"].includes(actor.role)) return res.status(403).json({ error: "Clinician access required." });
    const patientId = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(String(req.params.id)) || !Number.isSafeInteger(patientId)) return res.status(400).json({ error: "Invalid ID." });
    try {
      if (!dependencies.getPatientDocuments) throw new Error("Report listing is unavailable.");
      const documents = await dependencies.getDocuments(patientId);
      const linked = new Set<number>();
      const reports = documents.flatMap((doc) => {
        const metadata = doc.metadata && typeof doc.metadata === "object" ? doc.metadata as Record<string, unknown> : {};
        const sourceId = Number(metadata.patientDocumentId);
        if (Number.isSafeInteger(sourceId) && sourceId > 0) linked.add(sourceId);
        if (!/(?:lab|blood|investigation)/i.test(`${doc.type || ""} ${doc.category || ""}`) ||
            !(Number.isSafeInteger(sourceId) && sourceId > 0) && typeof metadata.driveFileId !== "string") return [];
        return [{ source: "document", id: doc.id, name: doc.name || "Lab report", date: doc.date || "" }];
      });
      for (const doc of await dependencies.getPatientDocuments(patientId)) {
        if (doc.docType?.toLowerCase() === "diagnostic" && !linked.has(doc.id)) {
          reports.push({ source: "patient-document", id: doc.id, name: doc.fileName, date: doc.uploadedAt.slice(0, 10) });
        }
      }
      res.setHeader("Cache-Control", "private, no-store");
      return res.json({ reports });
    } catch (error) {
      logger.error({ errorType: error instanceof Error ? error.name : "Unknown" }, "Could not list OCR pilot reports");
      return res.status(500).json({ error: "Could not list reports. Please retry." });
    }
  });
  app.get("/api/patients/:id/ocr-original/:source/:docId/file", async (req, res) => {
    const actor = await dependencies.authenticate(req, res);
    if (!actor) { if (!res.headersSent) res.status(401).json({ error: "Authentication required." }); return; }
    if (!("role" in actor) || !["clinician", "owner"].includes(actor.role)) return res.status(403).json({ error: "Clinician access required." });
    const patientId = Number(req.params.id);
    const docId = Number(req.params.docId);
    if (!/^[1-9]\d*$/.test(String(req.params.id)) || !/^[1-9]\d*$/.test(String(req.params.docId)) || !Number.isSafeInteger(patientId) || !Number.isSafeInteger(docId)) return res.status(400).json({ error: "Invalid ID." });
    let fileId = docId;
    let driveFileId: string | undefined;
    if (req.params.source === "document") {
      const doc = (await dependencies.getDocuments(patientId)).find((item) => item.id === docId);
      if (!doc) return res.status(404).json({ error: "Report file not found." });
      const metadata = doc?.metadata && typeof doc.metadata === "object" ? doc.metadata as Record<string, unknown> : {};
      fileId = Number(metadata.patientDocumentId);
      if ((!Number.isSafeInteger(fileId) || fileId <= 0) && typeof metadata.driveFileId === "string" && metadata.driveFileId) driveFileId = metadata.driveFileId;
      if ((!Number.isSafeInteger(fileId) || fileId <= 0) && !driveFileId) return res.status(404).json({ error: "Report file not found." });
    } else if (req.params.source !== "patient-document") {
      return res.status(400).json({ error: "Invalid report source." });
    }
    const file = driveFileId ? undefined : await dependencies.getPatientDocument(fileId);
    if (!driveFileId && (!file || file.patientId !== patientId || (req.params.source === "patient-document" && file.docType?.toLowerCase() !== "diagnostic"))) return res.status(404).json({ error: "Report not found." });
    res.setHeader("Cache-Control", "private, no-store");
    const types = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    const type = driveFileId ? "application/pdf" : file?.mimeType && types.includes(file.mimeType) ? file.mimeType : "application/octet-stream";
    try {
      const bytes = driveFileId ? await dependencies.downloadDriveFile?.(driveFileId, MAX_BYTES)
        : file?.s3Key ? await readS3ObjectAsBuffer(file.s3Key, MAX_BYTES)
        : file?.fileData ? Buffer.from(file.fileData.replace(/^data:[^;]+;base64,/, ""), "base64") : null;
      if (!bytes) return res.status(404).json({ error: "Report file not found." });
      if (bytes.length > MAX_BYTES) return res.status(413).json({ error: "Report exceeds 10 MB." });
      if (driveFileId && bytes.subarray(0, 5).toString() !== "%PDF-") return res.status(415).json({ error: "Drive report is not a PDF." });
      res.setHeader("Content-Type", type);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", type === "application/octet-stream" ? "attachment" : "inline");
      res.send(bytes);
    } catch {
      res.status(502).json({ error: "Could not open report." });
    }
  });
}

export async function processReportOcrJob(
  pool: Pool,
  job: Job,
  dependencies: {
    getDocument(id: number, patientId: number): Promise<{ metadata: unknown } | undefined>;
    getPatientDocument(id: number): Promise<Source | undefined>;
  },
): Promise<void> {
  try {
    let sourceId = job.patient_document_id;
    let driveId: string | undefined;
    let driveSize: number | undefined;
    if (job.document_id) {
      const doc = await dependencies.getDocument(job.document_id, job.patient_id);
      if (!doc) throw new ReportOcrError("The report no longer exists.");
      const metadata = doc.metadata && typeof doc.metadata === "object" ? doc.metadata as Record<string, unknown> : {};
      const candidate = Number(metadata.patientDocumentId);
      if (Number.isSafeInteger(candidate) && candidate > 0) sourceId = candidate;
      if (typeof metadata.driveFileId === "string") driveId = metadata.driveFileId;
      if (typeof metadata.fileSize === "string" || typeof metadata.fileSize === "number") driveSize = Number(metadata.fileSize);
    }
    let bytes: Buffer;
    let mimeType: string;
    if (sourceId) {
      const file = await dependencies.getPatientDocument(sourceId);
      if (!file || file.patientId !== job.patient_id) throw new ReportOcrError("The original report could not be found.");
      if (file.fileData) {
        const data = file.fileData.replace(/^data:[^;]+;base64,/, "");
        if (data.length > Math.ceil(MAX_BYTES / 3) * 4) throw new ReportOcrError("Report must be 10 MB or less.");
        bytes = Buffer.from(data, "base64");
      } else if (file.s3Key) {
        bytes = await readS3ObjectAsBuffer(file.s3Key, MAX_BYTES);
      } else throw new ReportOcrError("The original report could not be found.");
      mimeType = file.mimeType || "";
    } else if (driveId) {
      if (!Number.isFinite(driveSize) || !driveSize || driveSize > MAX_BYTES) throw new ReportOcrError("The Drive report size is missing or exceeds 10 MB.");
      bytes = await downloadFileAsBuffer(driveId, MAX_BYTES);
      mimeType = "application/pdf";
    } else throw new ReportOcrError("The original report could not be found.");
    const result = await readReportOcr(bytes, mimeType);
    await pool.query("UPDATE report_ocr_jobs SET state = 'ready', raw_text = $2, error = NULL, updated_at = now() WHERE id = $1", [job.id, result.rawText]);
  } catch (error) {
    logger.error({ jobId: job.id, errorType: error instanceof Error ? error.name : "Unknown" }, "Report OCR failed");
    const message = error instanceof ReportOcrError ? error.message : "Report reading failed. Check the original and retry.";
    await pool.query("UPDATE report_ocr_jobs SET state = 'failed', error = $2, updated_at = now() WHERE id = $1", [job.id, message]);
  }
}

export function startReportOcrWorker(pool: Pool, dependencies: Parameters<typeof processReportOcrJob>[2]): () => void {
  let running = false;
  let stopped = false;
  async function tick() {
    if (running || stopped) return;
    running = true;
    try {
      await pool.query(`
        INSERT INTO report_ocr_jobs (patient_id, document_id)
        SELECT d.patient_id, d.id FROM documents d
        WHERE d.patient_id IS NOT NULL AND (coalesce(d.type,'') || ' ' || coalesce(d.category,'')) ~* '(lab|blood|investigation|usg|ultrasound|scan)'
          AND (d.metadata->>'patientDocumentId' IS NOT NULL OR d.metadata->>'driveFileId' IS NOT NULL)
          AND coalesce(d.metadata->>'reviewed', '') <> 'true'
        ON CONFLICT (document_id) DO NOTHING
      `);
      await pool.query(`
        INSERT INTO report_ocr_jobs (patient_id, patient_document_id)
        SELECT p.patient_id, p.id FROM patient_documents p
        WHERE lower(coalesce(p.doc_type,'')) = 'diagnostic'
          AND NOT EXISTS (SELECT 1 FROM documents d WHERE d.patient_id = p.patient_id AND d.metadata->>'patientDocumentId' = p.id::text)
          AND EXISTS (
            SELECT 1 FROM lab_results r WHERE r.patient_id = p.patient_id
              AND r.results->>'source' = 'Patient-uploaded lab report'
              AND r.results->>'sourceDocumentId' = p.id::text
          )
        ON CONFLICT (patient_document_id) DO NOTHING
      `);
      const claimed = await pool.query<Job>(`
        UPDATE report_ocr_jobs SET state='processing', started_at=now(), updated_at=now()
        WHERE id = (
          SELECT id FROM report_ocr_jobs
          WHERE state='pending' OR (state='processing' AND started_at < now() - interval '45 minutes')
          ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1
        ) RETURNING id, patient_id, document_id, patient_document_id
      `);
      if (claimed.rows[0]) await processReportOcrJob(pool, claimed.rows[0], dependencies);
    } catch (error) {
      logger.error({ errorType: error instanceof Error ? error.name : "Unknown" }, "Report OCR worker failed");
    } finally {
      running = false;
    }
  }
  const timer = setInterval(() => { void tick(); }, 10_000);
  timer.unref();
  void tick();
  return () => { stopped = true; clearInterval(timer); };
}
