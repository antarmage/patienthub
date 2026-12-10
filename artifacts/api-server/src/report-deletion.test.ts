import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import type { Pool } from "pg";
import { deleteUnusedReport, registerReportDeletion } from "./report-deletion";

function fakePool(options: { linked?: boolean; shared?: boolean; reviewed?: boolean; missing?: boolean; s3Key?: string } = {}) {
  const statements: Array<{ sql: string; values: unknown[] }> = [];
  const client = {
    async query(sql: string, values: unknown[] = []) {
      statements.push({ sql, values });
      if (sql.startsWith("SELECT type, category")) return {
        rows: options.missing ? [] : [{ type: "Lab Report", category: "blood", metadata: { patientDocumentId: 9, reviewed: options.reviewed } }],
        rowCount: options.missing ? 0 : 1,
      };
      if (sql.startsWith("SELECT s3_key, doc_type FROM patient_documents")) return { rows: [{ s3_key: options.s3Key || null, doc_type: "Diagnostic" }], rowCount: 1 };
      if (sql.includes("FROM lab_results")) return { rows: options.linked ? [{}] : [], rowCount: options.linked ? 1 : 0 };
      if (sql.includes("UNION ALL")) return { rows: options.shared ? [{}] : [], rowCount: options.shared ? 1 : 0 };
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };
  return { pool: { connect: async () => client } as unknown as Pool, statements };
}

test("deletes an unused report and its stored file in the same transaction with an audit record", async () => {
  const { pool, statements } = fakePool();
  await deleteUnusedReport(pool, 7, 3, "clinician-1");
  assert.ok(statements.some(({ sql }) => sql.startsWith("INSERT INTO report_deletion_audit")));
  assert.ok(statements.some(({ sql, values }) => sql.startsWith("DELETE FROM documents") && values[0] === 3 && values[1] === 7));
  assert.ok(statements.some(({ sql, values }) => sql.startsWith("DELETE FROM patient_documents") && values[0] === 9 && values[1] === 7));
  assert.equal(statements.at(-1)?.sql, "COMMIT");
});

test("queues removal of an unused S3 object in the same transaction", async (t) => {
  const previous = process.env.AWS_S3_BUCKET;
  process.env.AWS_S3_BUCKET = "test-bucket";
  t.after(() => {
    if (previous === undefined) delete process.env.AWS_S3_BUCKET;
    else process.env.AWS_S3_BUCKET = previous;
  });
  const { pool, statements } = fakePool({ s3Key: "reports/test.pdf" });
  await deleteUnusedReport(pool, 7, 3, "clinician-1");
  assert.ok(statements.some(({ sql, values }) => sql.startsWith("INSERT INTO report_file_deletions") && values[0] === "test-bucket" && values[1] === "reports/test.pdf"));
  assert.equal(statements.at(-1)?.sql, "COMMIT");
});

test("does not delete reports that are linked to lab results, reviewed, or share a file", async () => {
  for (const options of [{ linked: true }, { reviewed: true }, { shared: true }]) {
    const { pool, statements } = fakePool(options);
    await assert.rejects(deleteUnusedReport(pool, 7, 3, "clinician-1"), { status: 409 });
    assert.ok(!statements.some(({ sql }) => sql.startsWith("DELETE FROM")));
    assert.equal(statements.at(-1)?.sql, "ROLLBACK");
  }
});

test("does not delete a report belonging to another patient", async () => {
  const { pool, statements } = fakePool({ missing: true });
  await assert.rejects(deleteUnusedReport(pool, 7, 3, "clinician-1"), { status: 404 });
  assert.ok(!statements.some(({ sql }) => sql.startsWith("DELETE FROM")));
});

test("only clinicians and owners can delete a report", async () => {
  const { pool, statements } = fakePool();
  const app = express();
  registerReportDeletion(app, async (req) => {
    if (req.headers["x-actor"] === "patient") return { patientId: 7 };
    if (req.headers["x-actor"] === "staff") return { userId: "s1", role: "staff" };
    if (req.headers["x-actor"] === "clinician") return { userId: "d1", role: "clinician" };
    return null;
  }, pool);
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request = (actor?: string) => fetch(`http://127.0.0.1:${address.port}/api/patients/7/reports/3`, {
    method: "DELETE", headers: actor ? { "x-actor": actor } : {},
  });
  try {
    assert.equal((await request()).status, 401);
    assert.equal((await request("patient")).status, 403);
    assert.equal((await request("staff")).status, 403);
    assert.equal(statements.length, 0);
    assert.equal((await request("clinician")).status, 204);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
