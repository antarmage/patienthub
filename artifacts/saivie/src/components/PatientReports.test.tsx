import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { fetchReportFile, PatientReportsList, reportFileLink, reportKind } from "./PatientReports";

test("stored reports use the staff token and reject failed file responses", async (t) => {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { href: "https://example.test/clinician", origin: "https://example.test" } } });
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: () => "staff-token" } });
  t.after(() => {
    if (oldWindow) Object.defineProperty(globalThis, "window", oldWindow); else Reflect.deleteProperty(globalThis, "window");
    if (oldStorage) Object.defineProperty(globalThis, "sessionStorage", oldStorage); else Reflect.deleteProperty(globalThis, "sessionStorage");
  });
  const request = t.mock.method(globalThis, "fetch", async (_input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer staff-token");
    return new Response("report bytes", { headers: { "Content-Type": "application/pdf" } });
  });
  const signal = new AbortController().signal;
  assert.equal(await (await fetchReportFile("/api/patients/7/documents/3/file", signal)).text(), "report bytes");
  assert.equal(request.mock.calls.length, 1);
  request.mock.mockImplementation(async () => new Response('{"error":"Forbidden"}', { status: 403 }));
  await assert.rejects(fetchReportFile("/api/patients/7/documents/3/file", signal), /Could not open/);
  request.mock.mockImplementation(async () => new Response("<html></html>", { headers: { "Content-Type": "text/html" } }));
  await assert.rejects(fetchReportFile("/api/patients/7/documents/3/file", signal), /did not return a report file/);
});

test("reportKind recognises lab and USG documents only", () => {
  assert.equal(reportKind({ type: "Lab Report", category: "blood" }), "Lab");
  assert.equal(reportKind({ type: "lab_report", category: "Lab Report" }), "Lab");
  assert.equal(reportKind({ type: "USG Report", category: "usg" }), "USG");
  assert.equal(reportKind({ type: "Investigation Report", category: "investigation" }), "Investigation");
  assert.equal(reportKind({ type: "Prescription", category: "prescription" }), null);
});

test("reception reports show their upload date and unreviewed status", () => {
  const html = renderToStaticMarkup(<PatientReportsList patientId={7} documents={[
    { id: 1, name: "Report", type: "Investigation Report", date: "2026-12-10", metadata: { patientDocumentId: 2, reviewed: false, dateKind: "upload" } },
  ]} />);
  assert.match(html, /Not clinically reviewed/);
  assert.match(html, /Uploaded /);
  assert.match(html, /button-view-report-1/);
});

test("the report list offers delete beside view only when deletion is enabled", () => {
  const documents = [{ id: 1, name: "Report", type: "Lab Report", metadata: { patientDocumentId: 2 } }];
  const enabled = renderToStaticMarkup(<PatientReportsList patientId={7} documents={documents} onDelete={async () => {}} />);
  const readOnly = renderToStaticMarkup(<PatientReportsList patientId={7} documents={documents} />);
  assert.ok(enabled.indexOf("button-view-report-1") < enabled.indexOf("button-delete-report-1"));
  assert.match(enabled, /aria-label="Delete Report"/);
  assert.ok(!readOnly.includes("button-delete-report-1"));
});

test("reportFileLink prefers the stored file, then a Drive link", () => {
  assert.deepEqual(reportFileLink(7, { id: 3, metadata: { patientDocumentId: 9 } }), { url: "/api/patients/7/documents/3/file", external: false });
  assert.deepEqual(reportFileLink(7, { id: 4, metadata: { driveViewUrl: "https://drive.google.com/file/d/x/view" } }), { url: "https://drive.google.com/file/d/x/view", external: true });
  assert.equal(reportFileLink(7, { id: 5, metadata: { driveViewUrl: "javascript:alert(1)" } }), null);
  assert.equal(reportFileLink(7, { id: 6, metadata: {} }), null);
});

test("PatientReportsList shows lab/USG reports newest first and skips prescriptions", () => {
  const html = renderToStaticMarkup(
    <PatientReportsList
      patientId={7}
      documents={[
        { id: 1, name: "CBC", type: "Lab Report", category: "blood", date: "2025-01-02", metadata: { patientDocumentId: 11 } },
        { id: 2, name: "Rx", type: "Prescription", category: "prescription", date: "2025-03-01" },
        { id: 3, name: "Anomaly scan", type: "USG Report", category: "usg", date: "2025-02-10", metadata: {} },
      ]}
    />,
  );
  assert.ok(html.indexOf("Anomaly scan") < html.indexOf("CBC"));
  assert.ok(!html.includes(">Rx<"));
  assert.ok(html.includes("button-view-report-1"));
  assert.ok(html.includes("No file"));
});

test("PatientReportsList empty state", () => {
  const html = renderToStaticMarkup(<PatientReportsList patientId={7} documents={[]} />);
  assert.ok(html.includes("No lab or USG reports uploaded."));
  assert.match(html, /<tbody[^>]*><tr><td colSpan="4"[^>]*data-testid="reports-empty-state">/);
  assert.match(html, /data-illustration-part="woman"/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /<th scope="col"[^>]*>Report<\/th>/);
});

test("shows all imported results, honest processing states and the standalone original without a delete action", () => {
  const source = { id: -9, name: "Patient report", type: "Investigation Report", metadata: {
    patientDocumentOnly: true, patientDocumentId: 9, reportImport: { state: "ready", importedCount: 24, warning: "Report date was not readable." },
  } };
  assert.deepEqual(reportFileLink(7, source), { url: "/api/patients/7/ocr-original/patient-document/9/file", external: false });
  const html = renderToStaticMarkup(<PatientReportsList patientId={7} documents={[source]} onDelete={async () => {}}
    labResults={Array.from({ length: 24 }, (_, i) => ({ id: i + 1, testName: `Test ${i + 1}`, date: "2026-12-10", unit: "mg/dL", value: null,
      results: { sourcePatientDocumentId: 9, autoRead: true, reviewed: false, rawValue: "<0.01", dateKind: "upload", referenceRange: "0 - 1", flag: "L" } }))} />);
  assert.match(html, /View all 24 results/);
  assert.match(html, /Test 24/);
  assert.match(html, /&lt;0\.01 mg\/dL/);
  assert.match(html, /not clinically verified/);
  assert.match(html, /Upload date \(report date unreadable\)/);
  assert.match(html, /Recorded flag: L/);
  assert.ok(!html.includes("button-delete-report--9"));
  for (const [state, expected] of [["pending", /Importing results automatically/], ["failed", /Automatic import failed/], ["disabled", /Automatic import is disabled/]] as const) {
    assert.match(renderToStaticMarkup(<PatientReportsList patientId={7} documents={[{ ...source, metadata: { ...source.metadata, reportImport: { state } } }]} />), expected);
  }
});

test("report artwork appears only for empty results, not loading, failures or populated records", () => {
  for (const props of [
    { isLoading: true },
    { isError: true },
    { documents: [{ id: 1, name: "CBC", type: "Lab Report" }] },
  ]) {
    const html = renderToStaticMarkup(<PatientReportsList patientId={7} documents={[]} {...props} />);
    assert.ok(!html.includes('data-testid="reports-empty-state"'));
    assert.ok(!html.includes('data-illustration-part="woman"'));
  }
});
