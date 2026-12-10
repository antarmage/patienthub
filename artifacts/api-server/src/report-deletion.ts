import type { Express, Request, Response } from "express";
import type { Pool } from "pg";
import type { AccessActor } from "./clinical-access";
import { deleteS3Object, isS3Configured } from "./lib/s3-storage";
import { logger } from "./lib/logger";

type ReportRow = {
  type: string | null;
  category: string | null;
  metadata: Record<string, unknown> | null;
};

function failure(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}

export async function deleteUnusedReport(pool: Pool, patientId: number, documentId: number, actorId: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const report = await client.query<ReportRow>(
      "SELECT type, category, metadata FROM documents WHERE id=$1 AND patient_id=$2 FOR UPDATE",
      [documentId, patientId],
    );
    const row = report.rows[0];
    if (!row || !/lab|blood|usg|ultrasound|investigation/i.test(`${row.type || ""} ${row.category || ""}`)) {
      throw failure(404, "Report not found.");
    }
    if (row.metadata?.reviewed === true) throw failure(409, "This report has been reviewed and cannot be deleted here.");

    const sourceId = Number(row.metadata?.patientDocumentId);
    if (!Number.isSafeInteger(sourceId) || sourceId < 1) {
      throw failure(409, "The original file is not stored in this system. Delete it from its original source.");
    }
    const source = await client.query<{ s3_key: string | null; doc_type: string | null }>(
      "SELECT s3_key, doc_type FROM patient_documents WHERE id=$1 AND patient_id=$2 FOR UPDATE",
      [sourceId, patientId],
    );
    const file = source.rows[0];
    if (!file) throw failure(409, "The original report could not be found; deletion was cancelled.");
    if (/prescription/i.test(file.doc_type || "")) {
      throw failure(409, "This file is a prescription and cannot be deleted as a report.");
    }

    const linked = await client.query(
      `SELECT 1 FROM lab_results
       WHERE patient_id=$1 AND (
         results->>'sourceDocumentId' = $2 OR
         results->>'sourceDocumentId' = $3 OR
         results->>'sourcePatientDocumentId' = $3
       ) LIMIT 1`,
      [patientId, String(documentId), String(sourceId)],
    );
    if (linked.rowCount) throw failure(409, "This report is linked to saved lab results and cannot be deleted.");
    const shared = await client.query(
      `SELECT 1 FROM documents WHERE id<>$1 AND metadata->>'patientDocumentId'=$2
       UNION ALL SELECT 1 FROM patient_documents WHERE id<>$3 AND s3_key IS NOT NULL AND s3_key=$4 LIMIT 1`,
      [documentId, String(sourceId), sourceId, file.s3_key],
    );
    if (shared.rowCount) throw failure(409, "This report file is shared with another record and cannot be deleted.");
    if (file.s3_key) {
      const bucket = process.env.AWS_S3_BUCKET;
      if (!bucket || !isS3Configured()) throw failure(503, "Report storage is unavailable. Try again when S3 is configured.");
      await client.query("INSERT INTO report_file_deletions (bucket, s3_key) VALUES ($1, $2) ON CONFLICT DO NOTHING", [bucket, file.s3_key]);
    }
    await client.query(
      "INSERT INTO report_deletion_audit (patient_id, document_id, patient_document_id, deleted_by) VALUES ($1,$2,$3,$4)",
      [patientId, documentId, sourceId, actorId],
    );
    await client.query("DELETE FROM documents WHERE id=$1 AND patient_id=$2", [documentId, patientId]);
    await client.query("DELETE FROM patient_documents WHERE id=$1 AND patient_id=$2", [sourceId, patientId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function startReportFileDeletionWorker(pool: Pool): () => void {
  let running = false;
  let stopped = false;
  async function tick() {
    if (running || stopped) return;
    running = true;
    try {
      const bucket = process.env.AWS_S3_BUCKET;
      if (!bucket || !isS3Configured()) return;
      const client = await pool.connect();
      let rolledBack = false;
      try {
        await client.query("BEGIN");
        const job = await client.query<{ s3_key: string }>(
          "SELECT s3_key FROM report_file_deletions WHERE bucket=$1 AND next_attempt_at <= now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1",
          [bucket],
        );
        if (job.rows[0]) {
          try {
            const referenced = await client.query("SELECT 1 FROM patient_documents WHERE s3_key=$1 LIMIT 1", [job.rows[0].s3_key]);
            if (referenced.rowCount) throw new Error("Queued report file is still referenced.");
            await deleteS3Object(job.rows[0].s3_key);
            await client.query("DELETE FROM report_file_deletions WHERE bucket=$1 AND s3_key=$2", [bucket, job.rows[0].s3_key]);
          } catch (error) {
            await client.query("ROLLBACK");
            rolledBack = true;
            await client.query(
              "UPDATE report_file_deletions SET next_attempt_at=now()+interval '5 minutes' WHERE bucket=$1 AND s3_key=$2",
              [bucket, job.rows[0].s3_key],
            );
            throw error;
          }
        }
        await client.query("COMMIT");
      } catch (error) {
        if (!rolledBack) await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      logger.error({ errorType: error instanceof Error ? error.name : "Unknown" }, "Report file deletion failed; will retry");
    } finally {
      running = false;
    }
  }
  const timer = setInterval(() => { void tick(); }, 10_000);
  timer.unref();
  void tick();
  return () => { stopped = true; clearInterval(timer); };
}

export function registerReportDeletion(
  app: Express,
  authenticate: (req: Request, res: Response) => Promise<AccessActor | null>,
  pool: Pool,
): void {
  app.delete("/api/patients/:id/reports/:reportId", async (req, res) => {
    const actor = await authenticate(req, res);
    if (!actor) { if (!res.headersSent) res.status(401).json({ error: "Authentication required." }); return; }
    if (!("role" in actor) || !["clinician", "owner"].includes(actor.role)) {
      return res.status(403).json({ error: "Clinician access required." });
    }
    const patientId = Number(req.params.id);
    const reportId = Number(req.params.reportId);
    if (!/^[1-9]\d*$/.test(String(req.params.id)) || !/^[1-9]\d*$/.test(String(req.params.reportId)) ||
      !Number.isSafeInteger(patientId) || !Number.isSafeInteger(reportId)) {
      return res.status(400).json({ error: "Invalid patient or report ID." });
    }
    await deleteUnusedReport(pool, patientId, reportId, actor.userId);
    res.setHeader("Cache-Control", "private, no-store");
    res.status(204).send();
  });
}
