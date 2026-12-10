import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import { readReceptionReport, registerReceptionReportRoutes } from "./reception-reports";
import type { AccessActor } from "./clinical-access";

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
