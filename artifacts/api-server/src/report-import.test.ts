import assert from "node:assert/strict";
import test from "node:test";
import { Pool } from "pg";
import { saveReportImport, reportImportStatuses, type ReportJob } from "./report-import";
import { ensureReportOcrSchema, extractReportRows } from "./report-ocr";

test("bulk report import is atomic, source-scoped and safe to retry", { skip: !process.env.TEST_OCR_DATABASE_URL }, async (t) => {
  const url = new URL(process.env.TEST_OCR_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/saivie_report_import_test", "Use the isolated local report test database only.");
  const pool = new Pool({ connectionString: url.toString(), options: "-c search_path=report_import_test" });
  try {
    await pool.query(`
      CREATE SCHEMA report_import_test;
      CREATE TABLE patients(id serial PRIMARY KEY);
      CREATE TABLE documents(id serial PRIMARY KEY, patient_id integer REFERENCES patients(id));
      CREATE TABLE patient_documents(id serial PRIMARY KEY, patient_id integer REFERENCES patients(id));
      CREATE TABLE lab_results(id serial PRIMARY KEY, patient_id integer, test_name text, date date, value real, unit text, results jsonb, notes text);
      CREATE TABLE pregnancy_episodes(id serial PRIMARY KEY, patient_id integer, details jsonb);
      CREATE TABLE pregnancy_episode_records(episode_id integer, patient_id integer, lab_result_id integer UNIQUE);
      INSERT INTO patients(id) VALUES(1),(2);
      INSERT INTO documents(id,patient_id) VALUES(1,1),(2,1),(3,2),(4,1),(5,1),(6,1);
      INSERT INTO patient_documents(id,patient_id) VALUES(9,1);
      INSERT INTO pregnancy_episodes(id,patient_id,details) VALUES(1,1,'{"status":"current","lmp":"2026-01-01"}');
      INSERT INTO lab_results(patient_id,test_name,date,value,unit,results)
        VALUES(1,'Hemoglobin','2026-02-01',12.4,'g/dL','{"sourceDocumentId":1,"rawValue":"12.4","reviewed":true,"doctorNote":"keep"}');
    `);
    await ensureReportOcrSchema(pool);
    const makeJob = async (documentId: number | null, patientDocumentId: number | null = null): Promise<ReportJob> =>
      (await pool.query<ReportJob>(`INSERT INTO report_ocr_jobs(patient_id,document_id,patient_document_id,state)
        VALUES(1,$1,$2,'processing') RETURNING id,patient_id,document_id,patient_document_id`, [documentId, patientDocumentId])).rows[0];
    const text = "Collected: 01-02-2026\nHemoglobin 12.4 g/dL\nGlucose 92 mg/dL\nGlucose 92 mg/dL\nTSH <0.01 mIU/L";
    const reading = { rawText: text, results: extractReportRows(text), provider: "pdf-text", uploadDate: "2026-02-10" };
    const job = await makeJob(1);
    await t.test("imports all rows together, retains exact qualifiers and preserves clinician-reviewed values", async () => {
      await Promise.all([saveReportImport(pool, job, reading), saveReportImport(pool, job, reading)]);
      const { rows } = await pool.query("SELECT * FROM lab_results ORDER BY id");
      assert.equal(rows.length, 3);
      assert.equal(rows[0].results.doctorNote, "keep");
      assert.equal(rows[0].results.reviewed, true);
      assert.equal(rows[1].results.reviewed, false);
      assert.equal(rows[1].results.provider, "pdf-text");
      const qualified = rows.find((row) => row.test_name === "TSH");
      assert.equal(qualified?.results.rawValue, "<0.01");
      assert.equal(qualified?.value, null);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM pregnancy_episode_records")).rows[0].n, 3);
      assert.equal((await reportImportStatuses(pool, 1))[0].importedCount, 3);
      assert.equal((await reportImportStatuses(pool, 2)).length, 0);
      await pool.query("UPDATE report_ocr_jobs SET imported_at=NULL, state='processing' WHERE id=$1", [job.id]);
      await saveReportImport(pool, job, reading);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM lab_results")).rows[0].n, 3);
    });
    await t.test("retains another report with the same results", async () => {
      await saveReportImport(pool, await makeJob(2), reading);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM lab_results")).rows[0].n, 6);
    });
    await t.test("does not attribute upload-date fallback values to a pregnancy", async () => {
      await saveReportImport(pool, await makeJob(null, 9), { ...reading, rawText: "No report date" });
      const rows = (await pool.query("SELECT * FROM lab_results WHERE results->>'sourcePatientDocumentId'='9'")).rows;
      assert.equal(rows.length, 3);
      assert.equal(rows[0].results.dateKind, "upload");
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM pregnancy_episode_records")).rows[0].n, 6);
      assert.match((await reportImportStatuses(pool, 1)).find((item) => item.patientDocumentId === 9)?.warning || "", /not by collection/);
    });
    await t.test("rolls back every value and completion marker when linking fails", async () => {
      const rollbackJob = await makeJob(4);
      await pool.query(`CREATE FUNCTION reject_link() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic linkage failure'; END $$;
        CREATE TRIGGER reject_link BEFORE INSERT ON pregnancy_episode_records FOR EACH ROW EXECUTE FUNCTION reject_link()`);
      await assert.rejects(saveReportImport(pool, rollbackJob, reading), /synthetic linkage failure/);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM lab_results WHERE results->>'sourceDocumentId'='4'")).rows[0].n, 0);
      assert.equal((await pool.query("SELECT imported_at FROM report_ocr_jobs WHERE id=$1", [rollbackJob.id])).rows[0].imported_at, null);
      await pool.query("DROP TRIGGER reject_link ON pregnancy_episode_records; DROP FUNCTION reject_link()");
      await saveReportImport(pool, rollbackJob, reading);
    });
    await t.test("rejects foreign, deleted and invalid-date sources without inserting rows", async () => {
      await assert.rejects(saveReportImport(pool, await makeJob(3), reading), /source report no longer exists/);
      const deletedJob = await makeJob(5);
      await pool.query("DELETE FROM documents WHERE id=5");
      await assert.rejects(saveReportImport(pool, deletedJob, reading), /source report no longer exists/);
      await assert.rejects(saveReportImport(pool, job, { ...reading, rawText: "", uploadDate: "2026-02-30" }), /No valid report or upload date/);
    });
    await t.test("completes unsupported reports explicitly without inventing results", async () => {
      await saveReportImport(pool, await makeJob(6), { ...reading, results: [] });
      const status = (await reportImportStatuses(pool, 1)).find((item) => item.documentId === 6);
      assert.equal(status?.state, "ready");
      assert.equal(status?.importedCount, 0);
      assert.match(status?.warning || "", /No supported lab rows/);
    });
    await t.test("preserves legacy patient-upload results without confusing them with a same-numbered document", async () => {
      await pool.query(`
        INSERT INTO documents(id,patient_id) VALUES(7,1);
        INSERT INTO patient_documents(id,patient_id) VALUES(7,1);
        INSERT INTO lab_results(patient_id,test_name,date,value,unit,results) VALUES
          (1,'Glucose','2026-02-01',92,'mg/dL','{"source":"Patient-uploaded lab report","sourceDocumentId":7,"reviewed":true}');
      `);
      await saveReportImport(pool, await makeJob(7), reading);
      await saveReportImport(pool, await makeJob(null, 7), reading);
      const statuses = await reportImportStatuses(pool, 1);
      assert.equal(statuses.find((item) => item.documentId === 7)?.importedCount, 3);
      assert.equal(statuses.find((item) => item.patientDocumentId === 7)?.importedCount, 3);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM lab_results WHERE results->>'sourcePatientDocumentId'='7'")).rows[0].n, 2);
      assert.equal((await pool.query("SELECT results->>'reviewed' AS reviewed FROM lab_results WHERE results->>'source'='Patient-uploaded lab report'")).rows[0].reviewed, "true");
    });
  } finally {
    await pool.query("DROP SCHEMA IF EXISTS report_import_test CASCADE");
    await pool.end();
  }
});
