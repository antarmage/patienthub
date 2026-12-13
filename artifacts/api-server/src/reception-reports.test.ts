import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { createReceptionReportStore, readReceptionReport, registerReceptionReportRoutes } from "./reception-reports";
import type { AccessActor } from "./clinical-access";
import type { Pool } from "pg";

const report = {
  uploadId: "5cd55a16-ff0c-47b6-a59b-d996d4bf950f",
  fileName: "report.pdf",
  mimeType: "application/pdf",
  fileData: Buffer.from("%PDF-test").toString("base64"),
  kind: "lab",
  confirmedPatient: true,
};

test("validates the file, patient confirmation and allowed fields", () => {
  assert.equal(readReceptionReport(report).mimeType, "application/pdf");
  assert.throws(() => readReceptionReport({ ...report, confirmedPatient: false }));
  assert.throws(() => readReceptionReport({ ...report, patientId: 7 }));
  assert.throws(() => readReceptionReport({ ...report, fileData: Buffer.from("<html>").toString("base64") }));
  assert.throws(() => readReceptionReport({ ...report, fileName: "../report.pdf" }));
  assert.throws(() => readReceptionReport({ ...report, fileData: Buffer.alloc(5 * 1024 * 1024 + 1).toString("base64") }));
});

test("only authorized staff may upload to the appointment's assigned patient", async () => {
  const app = express();
  app.use(express.json());
  const actors: Record<string, AccessActor> = {
    reception: { userId: "r1", role: "receptionist" },
    clinician: { userId: "d1", role: "clinician" },
    patient: { patientId: 7 },
    unknown: { userId: "x", role: "unknown" },
  };
  const writes: Array<[number, string]> = [];
  registerReceptionReportRoutes(app, async (req) => actors[String(req.headers["x-actor"])] || null, {
    async save(id, actor) { writes.push([id, actor]); },
    async saveForPatient() { throw new Error("Unexpected patient upload"); },
  });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = (actor?: string, body: unknown = report) => fetch(`http://127.0.0.1:${address.port}/api/reception/appointments/42/reports`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(actor ? { "X-Actor": actor } : {}) }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await request()).status, 401);
    for (const actor of ["patient", "unknown"]) assert.equal((await request(actor)).status, 403);
    assert.equal((await request("reception", { ...report, patientId: 10 })).status, 400);
    assert.equal((await request("reception")).status, 201);
    assert.equal((await request("clinician")).status, 201);
    assert.deepEqual(writes, [[42, "r1"], [42, "d1"]]);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("patient report upload requires authorized staff and uses the patient ID from the path", async () => {
  const app = express();
  app.use(express.json());
  const actors: Record<string, AccessActor> = {
    reception: { userId: "r1", role: "receptionist" },
    clinician: { userId: "d1", role: "clinician" },
    patient: { patientId: 7 },
    unknown: { userId: "x", role: "unknown" },
  };
  const writes: Array<[number, string]> = [];
  registerReceptionReportRoutes(app, async (req) => actors[String(req.headers["x-actor"])] || null, {
    async save() { throw new Error("Unexpected appointment upload"); },
    async saveForPatient(id, actor) { writes.push([id, actor]); },
  });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = (id: string, actor?: string, body: unknown = report) => fetch(`http://127.0.0.1:${address.port}/api/reception/patients/${id}/reports`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(actor ? { "X-Actor": actor } : {}) }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await request("7")).status, 401);
    for (const actor of ["patient", "unknown"]) assert.equal((await request("7", actor)).status, 403);
    assert.equal((await request("0", "reception")).status, 400);
    assert.equal((await request("7", "reception", { ...report, patientId: 10 })).status, 400);
    assert.equal((await request("7", "reception")).status, 201);
    assert.equal((await request("8", "clinician")).status, 201);
    assert.deepEqual(writes, [[7, "r1"], [8, "d1"]]);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("stores the original report in S3 and keeps only its S3 key in the database", async () => {
  const statements: Array<{ sql: string; values: unknown[] }> = [];
  const s3Objects: Array<{ key: string; bytes: Buffer; mimeType: string }> = [];
  const client = {
    async query(sql: string, values: unknown[] = []) {
      statements.push({ sql, values });
      if (sql.includes("SELECT patient_id FROM appointments")) return { rows: [{ patient_id: 7 }] };
      if (sql.includes("SELECT metadata FROM documents")) return { rows: [] };
      if (sql.includes("INSERT INTO patient_documents")) return { rows: [{ id: 19 }] };
      return { rows: [] };
    },
    release() {},
  };
  const pool = {
    async query() { return { rows: [{ patient_id: 7 }] }; },
    async connect() { return client; },
  } as unknown as Pool;
  const store = createReceptionReportStore(pool, {
    isConfigured: () => true,
    async upload(key, bytes, mimeType) { s3Objects.push({ key, bytes, mimeType }); },
    async delete() { throw new Error("Unexpected S3 cleanup"); },
  });

  await store.save(42, "staff-1", readReceptionReport(report));

  assert.equal(s3Objects.length, 1);
  assert.equal(s3Objects[0].mimeType, "application/pdf");
  assert.equal(s3Objects[0].bytes.toString(), "%PDF-test");
  const patientDocumentInsert = statements.find(({ sql }) => sql.includes("INSERT INTO patient_documents"));
  assert.ok(patientDocumentInsert);
  assert.match(patientDocumentInsert.sql, /VALUES \(\$1, \$2, NULL, \$3/);
  assert.equal(patientDocumentInsert.values[2], s3Objects[0].key);
  assert.ok(!patientDocumentInsert.values.includes(Buffer.from("%PDF-test").toString("base64")));
  const documentInsert = statements.find(({ sql }) => sql.startsWith("INSERT INTO documents"));
  assert.ok(documentInsert);
  assert.equal(JSON.parse(String(documentInsert.values[6])).s3Key, s3Objects[0].key);
});

test("refuses report uploads when no S3 bucket is configured", async () => {
  let uploaded = false;
  const store = createReceptionReportStore({} as unknown as Pool, {
    isConfigured: () => false,
    async upload() { uploaded = true; },
    async delete() {},
  });

  await assert.rejects(
    store.save(42, "staff-1", readReceptionReport(report)),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 503,
  );
  assert.equal(uploaded, false);
});

test("patient upload stores an unreviewed report without inventing an appointment", async () => {
  const statements: Array<{ sql: string; values: unknown[] }> = [];
  const client = {
    async query(sql: string, values: unknown[] = []) {
      statements.push({ sql, values });
      if (sql.includes("SELECT id AS patient_id")) return { rows: [{ patient_id: 7 }] };
      if (sql.includes("SELECT metadata FROM documents")) return { rows: [] };
      if (sql.includes("INSERT INTO patient_documents")) return { rows: [{ id: 19 }] };
      return { rows: [] };
    },
    release() {},
  };
  const pool = {
    async query(sql: string, values: unknown[]) {
      assert.match(sql, /SELECT id AS patient_id FROM patients/);
      assert.deepEqual(values, [7]);
      return { rows: [{ patient_id: 7 }] };
    },
    async connect() { return client; },
  } as unknown as Pool;
  const store = createReceptionReportStore(pool, {
    isConfigured: () => true,
    async upload() {},
    async delete() { throw new Error("Unexpected S3 cleanup"); },
  });

  await store.saveForPatient(7, "reception-1", readReceptionReport(report));
  assert.ok(statements.some(({ sql, values }) => sql.includes("FROM patients") && sql.includes("FOR SHARE") && values[0] === 7));
  const insert = statements.find(({ sql }) => sql.startsWith("INSERT INTO documents"));
  assert.ok(insert);
  assert.equal(insert.values[0], 7);
  const metadata = JSON.parse(String(insert.values[6]));
  assert.equal(metadata.patientDocumentId, 19);
  assert.equal(metadata.receivedBy, "reception-1");
  assert.equal(metadata.reviewed, false);
  assert.equal(metadata.dateKind, "upload");
  assert.equal("appointmentId" in metadata, false);
  assert.ok(!statements.some(({ sql }) => sql.includes("INSERT INTO lab_results")));
});

test("patient upload rejects a missing patient before uploading a file", async () => {
  let uploaded = false;
  const pool = { async query() { return { rows: [] }; } } as unknown as Pool;
  const store = createReceptionReportStore(pool, {
    isConfigured: () => true,
    async upload() { uploaded = true; },
    async delete() {},
  });
  await assert.rejects(store.saveForPatient(7, "reception-1", readReceptionReport(report)), /Patient not found/);
  assert.equal(uploaded, false);
});

test("patient upload removes the file if the patient disappears before saving", async () => {
  const statements: string[] = [];
  const deletedKeys: string[] = [];
  const pool = {
    async query() { return { rows: [{ patient_id: 7 }] }; },
    async connect() {
      return {
        async query(sql: string) {
          statements.push(sql);
          return { rows: [] };
        },
        release() {},
      };
    },
  } as unknown as Pool;
  const store = createReceptionReportStore(pool, {
    isConfigured: () => true,
    async upload() {},
    async delete(key) { deletedKeys.push(key); },
  });
  await assert.rejects(store.saveForPatient(7, "reception-1", readReceptionReport(report)), /Patient not found/);
  assert.ok(statements.includes("ROLLBACK"));
  assert.equal(deletedKeys.length, 1);
  assert.ok(!statements.some((sql) => sql.includes("INSERT INTO documents")));
});

test("patient upload rejects reuse of an upload ID for a different report", async () => {
  const statements: string[] = [];
  const deletedKeys: string[] = [];
  const pool = {
    async query() { return { rows: [{ patient_id: 7 }] }; },
    async connect() {
      return {
        async query(sql: string) {
          statements.push(sql);
          if (sql.includes("SELECT id AS patient_id")) return { rows: [{ patient_id: 7 }] };
          if (sql.includes("SELECT metadata FROM documents")) return { rows: [{ metadata: { payloadHash: "different" } }] };
          return { rows: [] };
        },
        release() {},
      };
    },
  } as unknown as Pool;
  const store = createReceptionReportStore(pool, {
    isConfigured: () => true,
    async upload() {},
    async delete(key) { deletedKeys.push(key); },
  });
  await assert.rejects(store.saveForPatient(7, "reception-1", readReceptionReport(report)), /Upload ID already used/);
  assert.ok(statements.includes("ROLLBACK"));
  assert.equal(deletedKeys.length, 1);
  assert.ok(!statements.some((sql) => sql.includes("INSERT INTO documents")));
});

test("retains the uploaded file when the database commit outcome is unknown", async () => {
  const deletedKeys: string[] = [];
  let discarded = false;
  const pool = {
    async query() { return { rows: [{ patient_id: 7 }] }; },
    async connect() {
      return {
        async query(sql: string) {
          if (sql.includes("SELECT id AS patient_id")) return { rows: [{ patient_id: 7 }] };
          if (sql.includes("INSERT INTO patient_documents")) return { rows: [{ id: 19 }] };
          if (sql === "COMMIT") throw new Error("Connection lost during commit");
          return { rows: [] };
        },
        release(destroy: boolean) { discarded = destroy; },
      };
    },
  } as unknown as Pool;
  const store = createReceptionReportStore(pool, {
    isConfigured: () => true,
    async upload() {},
    async delete(key) { deletedKeys.push(key); },
  });
  await assert.rejects(store.saveForPatient(7, "reception-1", readReceptionReport(report)), /Connection lost during commit/);
  assert.deepEqual(deletedKeys, []);
  assert.equal(discarded, true);
});
