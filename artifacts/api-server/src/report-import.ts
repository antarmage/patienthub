import type { Pool } from "pg";
import { exactLabNumber } from "@workspace/api-zod/lab-reading";
import { extractReportDate, type OcrResult } from "../../../lib/db/src/report-reading";
import { logger } from "./lib/logger";

export type ReportJob = { id: string; patient_id: number; document_id: number | null; patient_document_id: number | null };

export async function saveReportImport(pool: Pool, job: ReportJob, reading: {
  rawText: string; results: OcrResult[]; provider: string; uploadDate: string;
}): Promise<void> {
  const reportDate = extractReportDate(reading.rawText);
  const date = reportDate || reading.uploadDate.slice(0, 10);
  const parsed = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== date) {
    throw new Error("No valid report or upload date is available.");
  }
  const warnings = [
    !reportDate ? `Report date was not readable. Results are dated by upload (${date}), not by collection.` : "",
    !reading.results.length ? "No supported lab rows could be extracted. Open the original report; no values were invented." : "",
  ].filter(Boolean);
  const rows = reading.results.map((row) => ({
    test_name: row.testName, date, value: exactLabNumber(row.value), unit: row.unit || null,
    results: {
      rawValue: row.value, referenceRange: row.referenceRange, flag: row.flag,
      provider: reading.provider, autoRead: true, reviewed: false,
      dateKind: reportDate ? "report" : "upload",
      ...(job.document_id !== null ? { sourceDocumentId: job.document_id } : { sourcePatientDocumentId: job.patient_document_id }),
    },
  }));
  const sourceKey = job.document_id !== null ? "sourceDocumentId" : "sourcePatientDocumentId";
  const sourceId = String(job.document_id ?? job.patient_document_id);
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const source = job.document_id !== null
      ? await client.query("SELECT id FROM documents WHERE id=$1 AND patient_id=$2 FOR SHARE", [job.document_id, job.patient_id])
      : await client.query("SELECT id FROM patient_documents WHERE id=$1 AND patient_id=$2 FOR SHARE", [job.patient_document_id, job.patient_id]);
    if (!source.rowCount) throw new Error("The source report no longer exists.");
    const locked = await client.query<{ imported_at: string | null }>(
      "SELECT imported_at FROM report_ocr_jobs WHERE id=$1 AND patient_id=$2 FOR UPDATE", [job.id, job.patient_id],
    );
    if (!locked.rowCount) throw new Error("The report import job no longer exists.");
    if (locked.rows[0].imported_at) {
      await client.query("UPDATE report_ocr_jobs SET state='ready', error=NULL, updated_at=now() WHERE id=$1", [job.id]);
      await client.query("COMMIT");
      return;
    }

    await client.query("SELECT pg_advisory_xact_lock($1::int, $2::int)", [84721, job.patient_id]);
    await client.query(`
      INSERT INTO lab_results(patient_id, test_name, date, value, unit, results, notes)
      SELECT $1, r.test_name, r.date, r.value, r.unit, r.results, 'Automatically extracted; not clinically verified. Compare with the original report.'
      FROM (
        SELECT DISTINCT ON (lower(trim(test_name)), date, results->>'rawValue', coalesce(unit,''))
          test_name, date, value, unit, results
        FROM jsonb_to_recordset($2::jsonb) AS x(test_name text, date date, value real, unit text, results jsonb)
      ) r
      WHERE NOT EXISTS (
        SELECT 1 FROM lab_results l WHERE l.patient_id=$1 AND l.date=r.date
          AND ((l.results->>$3=$4 AND ($3<>'sourceDocumentId' OR coalesce(l.results->>'source','')<>'Patient-uploaded lab report')) OR ($3='sourcePatientDocumentId'
            AND l.results->>'source'='Patient-uploaded lab report' AND l.results->>'sourceDocumentId'=$4))
          AND lower(trim(l.test_name))=lower(trim(r.test_name))
          AND coalesce(l.results->>'rawValue', l.value::text, '')=r.results->>'rawValue'
          AND coalesce(l.unit,'')=coalesce(r.unit,'')
      )
    `, [job.patient_id, JSON.stringify(rows), sourceKey, sourceId]);
    await client.query(`
      INSERT INTO pregnancy_episode_records(episode_id, patient_id, lab_result_id)
      SELECT e.id, e.patient_id, l.id FROM pregnancy_episodes e
      JOIN lab_results l ON l.patient_id=e.patient_id
      WHERE e.patient_id=$1 AND e.details->>'status'='current'
        AND ((l.results->>$2=$3 AND ($2<>'sourceDocumentId' OR coalesce(l.results->>'source','')<>'Patient-uploaded lab report')) OR ($2='sourcePatientDocumentId'
          AND l.results->>'source'='Patient-uploaded lab report' AND l.results->>'sourceDocumentId'=$3))
        AND l.date=$4::date AND coalesce(l.results->>'dateKind','report')='report'
        AND (coalesce(e.details->>'startDate',e.details->>'lmp') IS NULL
          OR l.date::text>=coalesce(e.details->>'startDate',e.details->>'lmp'))
      ON CONFLICT DO NOTHING
    `, [job.patient_id, sourceKey, sourceId, reportDate || null]);
    await client.query(`
      UPDATE report_ocr_jobs SET state='ready', raw_text=$2, error=NULL, warning=$3,
        imported_at=now(), imported_count=(SELECT count(*) FROM lab_results l WHERE patient_id=$4
          AND ((l.results->>$5=$6 AND ($5<>'sourceDocumentId' OR coalesce(l.results->>'source','')<>'Patient-uploaded lab report'))
            OR ($5='sourcePatientDocumentId' AND l.results->>'source'='Patient-uploaded lab report' AND l.results->>'sourceDocumentId'=$6))),
        updated_at=now() WHERE id=$1
    `, [job.id, reading.rawText, warnings.join(" ") || null, job.patient_id, sourceKey, sourceId]);
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); }
    catch (rollbackError) {
      discard = true;
      logger.error({ errorType: rollbackError instanceof Error ? rollbackError.name : "Unknown" }, "Report import rollback failed");
    }
    throw error;
  } finally {
    client.release(discard);
  }
}

export async function reportImportStatuses(pool: Pool, patientId: number) {
  const { rows } = await pool.query<{
    document_id: number | null; patient_document_id: number | null;
    state: string; imported_count: number | null; error: string | null; warning: string | null;
  }>(`SELECT document_id, patient_document_id, state, imported_count, error, warning
      FROM report_ocr_jobs WHERE patient_id=$1`, [patientId]);
  return rows.map((row) => ({
    documentId: row.document_id, patientDocumentId: row.patient_document_id,
    state: row.state, importedCount: row.imported_count, error: row.error, warning: row.warning,
  }));
}
