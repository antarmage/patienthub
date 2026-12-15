import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";
import { Pool } from "pg";
import express from "express";
import type { AccessActor } from "./clinical-access";
import { ensureReportOcrSchema, extractReportDate, extractReportRows, readReportOcr, registerReportOcrOriginalRoute, startReportOcrWorker } from "./report-ocr";

const exec = promisify(execFile);

function syntheticPdf(pageCount = 1): Buffer {
  const content = "BT /F1 25 Tf 30 730 Td (SYNTHETIC LAB REPORT) Tj 0 -50 Td (Hemoglobin    12.4    g/dL) Tj ET";
  const fontId = pageCount + 3;
  const contentId = pageCount + 4;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${Array.from({ length: pageCount }, (_, index) => `${index + 3} 0 R`).join(" ")}] /Count ${pageCount} >>`,
    ...Array.from({ length: pageCount }, () => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  return Buffer.from(`${pdf}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}

test("suggests numeric laboratory rows without treating demographic lines as results", () => {
  assert.deepEqual(extractReportRows("Hemoglobin    12.4    g/dL    12 - 16\nAge    30    years\nPatient ID    123    mg/dL\nNot a result\nGlucose 92 mg/dL"), [{
    testName: "Hemoglobin", value: "12.4", unit: "g/dL", referenceRange: "12 - 16", status: "", flag: "",
  }, {
    testName: "Glucose", value: "92", unit: "mg/dL", referenceRange: "", status: "", flag: "",
  }]);
});

test("reads flags, 10^ units and the collected date from a CBC layout", () => {
  const text = "Collected: 09-12-2026 09:00\nReported: 09-12-2026 19:36\nHaemoglobin L 11.7 g/dL 12.0 - 15.0\nTotal WBC Count 4.78 10^3/uL 4.0 - 10.0\nMCV 87.0 fL 83 - 101";
  assert.equal(extractReportDate(text), "2026-12-09");
  assert.equal(extractReportDate("Collected: 31-02-2026"), "");
  const rows = extractReportRows(text);
  assert.deepEqual(rows.map((r) => [r.testName, r.value, r.unit, r.flag, r.referenceRange]), [
    ["Haemoglobin", "11.7", "g/dL", "L", "12.0 - 15.0"],
    ["Total WBC Count", "4.78", "10^3/uL", "", "4.0 - 10.0"],
    ["MCV", "87.0", "fL", "", "83 - 101"],
  ]);
});

test("rejects mismatched and unsupported files without running OCR", async () => {
  await assert.rejects(readReportOcr(Buffer.from("<html>"), "application/pdf"), /does not match/);
  await assert.rejects(readReportOcr(Buffer.from("x"), "text/html"), /Unsupported/);
  await assert.rejects(readReportOcr(Buffer.alloc(10 * 1024 * 1024 + 1), "application/pdf"), /10 MB/);
});

test("original reports require clinician access and must belong to the selected patient", async () => {
  const app = express();
  const actors: Record<string, AccessActor> = {
    clinician: { userId: "doctor", role: "clinician" },
    reception: { userId: "reception", role: "receptionist" },
    patient: { patientId: 1 },
  };
  registerReportOcrOriginalRoute(app, {
    authenticate: async (req) => actors[String(req.headers["x-actor"])] || null,
    getDocuments: async (id) => id === 1 ? [{ id: 3, metadata: { patientDocumentId: 4 } }] : [],
    getPatientDocument: async (id) => id === 4 ? { patientId: 1, mimeType: "application/pdf", fileData: syntheticPdf().toString("base64"), s3Key: null, docType: "Diagnostic" } : undefined,
  });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = (patient: number, actor?: string) => fetch(`http://127.0.0.1:${address.port}/api/patients/${patient}/ocr-original/document/3/file`, {
    headers: actor ? { "X-Actor": actor } : {},
  });
  try {
    assert.equal((await request(1)).status, 401);
    assert.equal((await request(1, "reception")).status, 403);
    assert.equal((await request(1, "patient")).status, 403);
    assert.equal((await request(2, "clinician")).status, 404);
    const response = await request(1, "clinician");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control") || "", /no-store/);
    assert.equal(response.headers.get("content-type"), "application/pdf");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), syntheticPdf());
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("pilot lists only stored lab reports and serves Drive PDFs only to clinicians", async () => {
  const app = express();
  const actors: Record<string, AccessActor> = {
    clinician: { userId: "doctor", role: "clinician" },
    patient: { patientId: 1 },
  };
  registerReportOcrOriginalRoute(app, {
    authenticate: async (req) => actors[String(req.headers["x-actor"])] || null,
    getDocuments: async (id) => id === 1 ? [
      { id: 3, name: "CBC", date: "2026-12-01", type: "Lab Report", metadata: { patientDocumentId: 4 } },
      { id: 5, name: "Drive CBC", date: "2026-12-02", category: "blood", metadata: { driveFileId: "drive-id" } },
      { id: 6, name: "Prescription", type: "Prescription", metadata: { patientDocumentId: 7 } },
    ] : [],
    getPatientDocuments: async () => [
      { id: 4, fileName: "linked.pdf", docType: "Diagnostic", uploadedAt: "2026-12-01" },
      { id: 8, fileName: "upload.pdf", docType: "Diagnostic", uploadedAt: "2026-12-03T00:00:00Z" },
      { id: 9, fileName: "rx.pdf", docType: "Prescription", uploadedAt: "2026-12-03" },
    ],
    getPatientDocument: async () => undefined,
    downloadDriveFile: async (id, maxBytes) => {
      assert.equal(id, "drive-id");
      assert.equal(maxBytes, 10 * 1024 * 1024);
      return syntheticPdf();
    },
  });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = (url: string, actor: string) => fetch(`http://127.0.0.1:${address.port}${url}`, { headers: { "X-Actor": actor } });
  try {
    const listUrl = "/api/patients/1/ocr-pilot/reports";
    assert.equal((await request(listUrl, "patient")).status, 403);
    const list = await request(listUrl, "clinician");
    assert.match(list.headers.get("cache-control") || "", /no-store/);
    const body: unknown = await list.json();
    assert.ok(body && typeof body === "object" && "reports" in body);
    assert.deepEqual(body.reports, [
      { source: "document", id: 3, name: "CBC", date: "2026-12-01" },
      { source: "document", id: 5, name: "Drive CBC", date: "2026-12-02" },
      { source: "patient-document", id: 8, name: "upload.pdf", date: "2026-12-03" },
    ]);
    const fileUrl = "/api/patients/1/ocr-original/document/5/file";
    assert.equal((await request(fileUrl, "patient")).status, 403);
    assert.equal((await request("/api/patients/2/ocr-original/document/5/file", "clinician")).status, 404);
    const file = await request(fileUrl, "clinician");
    assert.equal(file.status, 200);
    assert.equal(file.headers.get("content-type"), "application/pdf");
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), syntheticPdf());
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("reads a synthetic PDF and its rendered image locally", { skip: process.env.RUN_LOCAL_OCR_TESTS !== "true" }, async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "saivie-ocr-test-"));
  try {
    const pdf = syntheticPdf();
    const pdfReading = await readReportOcr(pdf, "application/pdf");
    assert.match(pdfReading.rawText, /SYNTHETIC LAB REPORT/i);
    assert.match(pdfReading.rawText, /12\.4/);
    assert.equal(pdfReading.provider, "pdf-text");
    assert.ok(pdfReading.results.some((row) => row.testName === "Hemoglobin" && row.value === "12.4" && row.unit === "g/dL"), pdfReading.rawText);
    await fs.writeFile(path.join(directory, "synthetic.pdf"), pdf);
    await exec("pdftoppm", ["-singlefile", "-png", path.join(directory, "synthetic.pdf"), path.join(directory, "synthetic")]);
    const imageReading = await readReportOcr(await fs.readFile(path.join(directory, "synthetic.png")), "image/png");
    assert.match(imageReading.rawText, /SYNTHETIC LAB REPORT/i);
    assert.match(imageReading.rawText, /12\.4/);
    assert.equal(imageReading.provider, "tesseract");
    await assert.rejects(readReportOcr(syntheticPdf(11), "application/pdf"), /between 1 and 10/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("automatically imports stored and standalone reports, including previously ready OCR jobs", { skip: !process.env.TEST_OCR_DATABASE_URL || process.env.RUN_LOCAL_OCR_TESTS !== "true", timeout: 60_000 }, async () => {
  const testUrl = new URL(process.env.TEST_OCR_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(testUrl.hostname) && testUrl.pathname === "/saivie_report_import_test", "Use the isolated local report test database only.");
  const pool = new Pool({ connectionString: process.env.TEST_OCR_DATABASE_URL, options: "-c search_path=report_worker_test" });
  let stop = () => {};
  try {
    await pool.query(`
      CREATE SCHEMA report_worker_test;
      CREATE TABLE patients (id serial PRIMARY KEY);
      CREATE TABLE patient_documents (id serial PRIMARY KEY, patient_id integer REFERENCES patients(id), doc_type text);
      CREATE TABLE documents (id serial PRIMARY KEY, patient_id integer REFERENCES patients(id), type text, category text, metadata jsonb);
      CREATE TABLE lab_results (id serial PRIMARY KEY, patient_id integer, test_name text, date date, value real, unit text, results jsonb, notes text);
      CREATE TABLE pregnancy_episodes (id serial PRIMARY KEY, patient_id integer, details jsonb);
      CREATE TABLE pregnancy_episode_records (episode_id integer, patient_id integer, lab_result_id integer UNIQUE);
      INSERT INTO patients(id) VALUES (1),(2);
      INSERT INTO patient_documents(id,patient_id,doc_type) VALUES (2,1,'lab'),(4,2,'lab'),(6,1,'Diagnostic'),(7,1,'Prescription');
      INSERT INTO documents(id,patient_id,type,category,metadata) VALUES
        (3,1,'Lab Report','blood','{"patientDocumentId":2}'),
        (5,1,'Lab Report','blood','{"patientDocumentId":4}');
    `);
    await ensureReportOcrSchema(pool);
    await pool.query("INSERT INTO report_ocr_jobs(patient_id,document_id,state,raw_text) VALUES (1,3,'ready','old OCR')");
    stop = startReportOcrWorker(pool, {
      getDocument: async (id, patientId) => patientId === 1 && (id === 3 || id === 5) ? { metadata: { patientDocumentId: id === 3 ? 2 : 4 }, date: "2026-12-10" } : undefined,
      getPatientDocument: async (id) => id === 2 || id === 4 || id === 6 ? { patientId: id === 4 ? 2 : 1, mimeType: "application/pdf", fileData: syntheticPdf().toString("base64"), s3Key: null, uploadedAt: "2026-12-10" } : undefined,
    });
    const deadline = Date.now() + 40_000;
    let rows: { state: string; raw_text: string | null }[] = [];
    while (Date.now() < deadline) {
      rows = (await pool.query("SELECT state,raw_text FROM report_ocr_jobs WHERE document_id=3 AND imported_at IS NOT NULL")).rows;
      if (rows[0]?.state === "ready" || rows[0]?.state === "failed") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.equal(rows[0]?.state, "ready");
    assert.match(rows[0].raw_text || "", /12\.4/);
    let other: { state: string; error: string | null }[] = [];
    while (Date.now() < deadline) {
      other = (await pool.query("SELECT state,error FROM report_ocr_jobs WHERE document_id=5")).rows;
      if (other[0]?.state === "failed") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.equal(other[0]?.state, "failed");
    assert.match(other[0].error || "", /original report could not be found/i);
    let patientUpload: { state: string }[] = [];
    while (Date.now() < deadline) {
      patientUpload = (await pool.query("SELECT state FROM report_ocr_jobs WHERE patient_document_id=6")).rows;
      if (patientUpload[0]?.state === "ready" || patientUpload[0]?.state === "failed") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.equal(patientUpload[0]?.state, "ready");
    assert.equal(Number((await pool.query("SELECT count(*) FROM report_ocr_jobs")).rows[0].count), 3);
    assert.equal(Number((await pool.query("SELECT count(*) FROM report_ocr_jobs WHERE patient_document_id=7")).rows[0].count), 0);
    assert.equal(Number((await pool.query("SELECT count(*) FROM lab_results")).rows[0].count), 2);
    assert.equal(Number((await pool.query("SELECT count(*) FROM lab_results WHERE results->>'autoRead'='true' AND results->>'reviewed'='false'")).rows[0].count), 2);
    assert.equal(Number((await pool.query("SELECT count(*) FROM report_ocr_jobs WHERE imported_count=1")).rows[0].count), 2);
  } finally {
    stop();
    await pool.query("DROP SCHEMA IF EXISTS report_worker_test CASCADE");
    await pool.end();
  }
});
