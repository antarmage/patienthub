import { createHash, randomUUID } from "node:crypto";
import type { Express, Request, Response } from "express";
import type { Pool } from "pg";
import { z } from "zod/v4";
import type { AccessActor } from "./clinical-access";
import { clinicDate } from "../../../lib/db/src/follow-up";
import { deleteS3Object, isS3Configured, uploadBufferToS3 } from "./lib/s3-storage";
import { logger } from "./lib/logger";

const inputSchema = z.object({
  uploadId: z.uuid(),
  fileName: z.string().trim().min(1).max(255).refine((value) => !/[\\/\x00-\x1f]/.test(value)),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  fileData: z.string().min(1).max(7_000_000),
  kind: z.enum(["lab", "investigation"]),
  confirmedPatient: z.literal(true),
}).strict();

export function readReceptionReport(body: unknown) {
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) throw Object.assign(new Error("Invalid report upload."), { status: 400 });
  const input = parsed.data;
  const prefix = `data:${input.mimeType};base64,`;
  const base64 = input.fileData.startsWith(prefix) ? input.fileData.slice(prefix.length) : input.fileData;
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) {
    throw Object.assign(new Error("Invalid report file data."), { status: 400 });
  }
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw Object.assign(new Error("Report must be 5 MB or less."), { status: 400 });
  const valid = input.mimeType === "application/pdf" ? bytes.subarray(0, 5).toString() === "%PDF-"
    : input.mimeType === "image/jpeg" ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : input.mimeType === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
  if (!valid) throw Object.assign(new Error("The file does not match its selected file type."), { status: 400 });
  return { ...input, base64, fileHash: createHash("sha256").update(bytes).digest("hex") };
}

export type ReceptionReport = ReturnType<typeof readReceptionReport>;
export interface ReceptionReportStore {
  save(appointmentId: number, actorId: string, input: ReceptionReport): Promise<void>;
  saveForPatient(patientId: number, actorId: string, input: ReceptionReport): Promise<void>;
}

type ReceptionReportObjectStore = {
  isConfigured(): boolean;
  upload(key: string, bytes: Buffer, mimeType: string): Promise<void>;
  delete(key: string): Promise<void>;
};

const s3ReportObjectStore: ReceptionReportObjectStore = {
  isConfigured: isS3Configured,
  upload: async (key, bytes, mimeType) => { await uploadBufferToS3(key, bytes, mimeType); },
  delete: deleteS3Object,
};

export function createReceptionReportStore(
  pool: Pool,
  objectStore: ReceptionReportObjectStore = s3ReportObjectStore,
): ReceptionReportStore {
  async function saveReport(target: { appointmentId: number } | { patientId: number }, actorId: string, input: ReceptionReport) {
    if (!objectStore.isConfigured()) {
      throw Object.assign(new Error("Report uploads require an AWS S3 bucket."), { status: 503 });
    }
    const appointmentId = "appointmentId" in target ? target.appointmentId : null;
    const initial = "appointmentId" in target
      ? await pool.query<{ patient_id: number | null }>("SELECT patient_id FROM appointments WHERE id = $1", [target.appointmentId])
      : await pool.query<{ patient_id: number | null }>("SELECT id AS patient_id FROM patients WHERE id = $1", [target.patientId]);
    const initialPatientId = initial.rows[0]?.patient_id;
    if (!initialPatientId) throw Object.assign(new Error(appointmentId !== null ? "Appointment or assigned patient not found." : "Patient not found."), { status: 404 });

    const extension = {
      "application/pdf": "pdf",
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    }[input.mimeType];
    const s3Key = `documents/${initialPatientId}/reports/${randomUUID()}.${extension}`;
    const bytes = Buffer.from(input.base64, "base64");
    let uploaded = false;
    let keepObject = false;
    try {
      await objectStore.upload(s3Key, bytes, input.mimeType);
      uploaded = true;
      const client = await pool.connect();
      let commitPending = false;
      let discardClient = false;
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [input.uploadId]);
        const current = appointmentId !== null
          ? await client.query<{ patient_id: number | null }>("SELECT patient_id FROM appointments WHERE id = $1 FOR SHARE", [appointmentId])
          : await client.query<{ patient_id: number | null }>("SELECT id AS patient_id FROM patients WHERE id = $1 FOR SHARE", [initialPatientId]);
        const patientId = current.rows[0]?.patient_id;
        if (!patientId) throw Object.assign(new Error(appointmentId !== null ? "Appointment or assigned patient not found." : "Patient not found."), { status: 404 });
        if (patientId !== initialPatientId) throw Object.assign(new Error("Appointment patient changed during upload. Please retry."), { status: 409 });
        const previous = await client.query<{ metadata: { payloadHash: string } }>(
          "SELECT metadata FROM documents WHERE metadata->>'receptionUploadId' = $1", [input.uploadId],
        );
        const payloadHash = createHash("sha256").update(JSON.stringify([appointmentId, patientId, input.fileName, input.mimeType, input.kind, input.fileHash])).digest("hex");
        if (previous.rows[0]) {
          if (previous.rows[0].metadata.payloadHash !== payloadHash) throw Object.assign(new Error("Upload ID already used for a different report."), { status: 409 });
          await client.query("COMMIT");
          return;
        }
        const file = await client.query<{ id: number }>(
          `INSERT INTO patient_documents (patient_id, file_name, file_data, s3_key, mime_type, doc_type, label, uploaded_at)
           VALUES ($1, $2, NULL, $3, $4, $5, $6, $7) RETURNING id`,
          [patientId, input.fileName, s3Key, input.mimeType, "Diagnostic", "Unreviewed report", new Date().toISOString()],
        );
        const metadata = { patientDocumentId: file.rows[0].id, s3Key, ...(appointmentId !== null ? { appointmentId } : {}), receptionUploadId: input.uploadId, payloadHash, receivedBy: actorId, reviewed: false, dateKind: "upload" };
        await client.query(
          "INSERT INTO documents (patient_id, name, type, category, date, description, metadata) VALUES ($1, $2, $3, $4, $5, $6, $7)",
          [patientId, input.fileName, input.kind === "lab" ? "Lab Report" : "Investigation Report", input.kind === "lab" ? "blood" : "investigation", clinicDate(), "Original report uploaded by reception; not clinically reviewed.", JSON.stringify(metadata)],
        );
        keepObject = true;
        commitPending = true;
        await client.query("COMMIT");
        commitPending = false;
      } catch (error) {
        if (commitPending) {
          discardClient = true;
          logger.error({ err: error, s3Key }, "Reception report commit outcome unknown; retaining uploaded object");
        }
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          discardClient = true;
          logger.error({ err: rollbackError }, "Failed to roll back reception report transaction");
        }
        throw error;
      } finally {
        client.release(discardClient);
      }
    } finally {
      if (uploaded && !keepObject) {
        try {
          await objectStore.delete(s3Key);
        } catch (error) {
          logger.error({ err: error, s3Key }, "Failed to clean up uncommitted reception report");
        }
      }
    }
  }
  return {
    save: (appointmentId, actorId, input) => saveReport({ appointmentId }, actorId, input),
    saveForPatient: (patientId, actorId, input) => saveReport({ patientId }, actorId, input),
  };
}

export function registerReceptionReportRoutes(app: Express, authenticate: (req: Request, res: Response) => Promise<AccessActor | null>, store: ReceptionReportStore) {
  async function upload(req: Request, res: Response, target: "appointment" | "patient") {
    const actor = await authenticate(req, res);
    if (!actor) { if (!res.headersSent) res.status(401).json({ error: "Authentication required." }); return; }
    if (!("role" in actor) || !["staff", "receptionist", "clinician", "owner"].includes(actor.role)) {
      return res.status(403).json({ error: "Reception or clinician access required." });
    }
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(String(req.params.id)) || !Number.isSafeInteger(id)) return res.status(400).json({ error: target === "appointment" ? "Invalid appointment ID." : "Invalid patient ID." });
    try {
      const report = readReceptionReport(req.body);
      if (target === "appointment") await store.save(id, actor.userId, report);
      else await store.saveForPatient(id, actor.userId, report);
      res.setHeader("Cache-Control", "private, no-store");
      res.status(201).json({ saved: true });
    } catch (error) {
      const status = error instanceof Error && "status" in error && typeof error.status === "number" ? error.status : 500;
      if (status === 500) console.error("Reception report upload failed.");
      res.status(status).json({ error: status === 500 ? "Could not save report. Please retry." : error instanceof Error ? error.message : "Could not save report." });
    }
  }
  app.post("/api/reception/appointments/:id/reports", (req, res) => upload(req, res, "appointment"));
  app.post("/api/reception/patients/:id/reports", (req, res) => upload(req, res, "patient"));
}
