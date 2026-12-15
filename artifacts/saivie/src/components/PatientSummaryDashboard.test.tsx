import React from "react";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PatientSummaryDashboard } from "./PatientSummaryDashboard.tsx";
import { visitTrail } from "@/lib/visitTrail";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const props = {
  patient: { name: "Summary Demo", history: { onboardingAppointmentId: 42, onboarding: { chiefComplaint: "Patient concern", consultation: { directions: ["Ovulatory timing"], answers: { "Are cycles regular?": "Irregular" } } } } },
  appointmentId: 42, visits: [], labs: [], bpLogs: [], weightLogs: [], medications: [],
  pregnancy: false, pregnancyContext: null, sources: [], onConsultation() {},
};

it("shows a patient dashboard with matching survey responses, not an older record editor", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props} />);
  assert.ok(html.includes("Patient Summary"));
  assert.ok(html.includes("Patient concern"));
  assert.ok(html.includes("Irregular"));
  assert.ok(html.includes("Open consultation"));
  assert.ok(html.includes("No dated numeric blood sugar results"));
  assert.ok(!html.includes("Pregnancy overview"));
  assert.ok(!html.includes("Save SOAP"));
});

it("uses the pre-visit layout for a non-pregnancy summary without pregnancy-only details", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props}
    complaint="Headache"
    patient={{ ...props.patient, riskScore: { level: "Moderate" } }}
    labs={[{ date: "2026-01-02", testName: "Haemoglobin", value: 12, status: "Normal" }]}
    medications={[{ id: 1, name: "Iron", dose: "20 mg", status: "Active" }]}
    onRecord={() => {}}
  />);
  const sections = ["Chief complaint", "Before you walk in", "Last investigations", "Current medications", "Allergies &amp; medical history", "Visit timeline"];
  let position = -1;
  for (const section of sections) {
    const next = html.indexOf(section, position + 1);
    assert.ok(next > position, section);
    position = next;
  }
  for (const value of ["Headache", "Haemoglobin", "Iron", "Moderate", "Irregular", "Open consultation", "Open full date trail"]) {
    assert.ok(html.includes(value), value);
  }
  assert.doesNotMatch(html, /pregnancy-pre-visit|Gravida \/ parity|Fetal heart rate|EDD · LMP estimate/);
});

it("does not claim empty results or medications when records are unavailable", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props}
    sources={[{ label: "Lab results", loading: false, failed: true, retry() {} }]} />);
  assert.match(html, /Lab results unavailable/);
  assert.match(html, /Retry lab results/);
  assert.match(html, /Results are loading or unavailable/);
  assert.match(html, /Medication records are loading or unavailable/);
  assert.doesNotMatch(html, /No results recorded\.|No active medicines recorded\./);
});

it("general summary uses recorded lab flags and reference ranges without treating qualified values as exact", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props}
    labs={[
      { date: "2026-01-02", testName: "Haemoglobin", value: 11.7, unit: "g/dL", results: { flag: "Low", referenceRange: "12–15", autoRead: true, reviewed: false } },
      { date: "2026-01-01", testName: "TSH", value: 0.01, results: { rawValue: "<0.01", referenceRange: "0.5–4", dateKind: "upload" } },
    ]} />);
  assert.match(html, /aria-label="Result 11.7 g\/dL; reference range 12–15"/);
  assert.match(html, /&lt;0.01/);
  assert.equal((html.match(/aria-label="Result /g) || []).length, 1);
  assert.match(html, /1 with recorded flag/);
  assert.match(html, /not clinically verified/);
  assert.match(html, /Report date unreadable; dated by upload/);
});

it("general summary offers recorded categories and numeric reference limits", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props}
    labs={[
      { date: "2026-01-02", testName: "Haemoglobin", value: 11.7, category: "Blood count", referenceMin: 12, referenceMax: 15 },
      { date: "2026-01-01", testName: "TSH", value: 2, category: "Thyroid" },
    ]} />);
  assert.match(html, /Blood count · 1/);
  assert.match(html, /Thyroid · 1/);
  assert.match(html, /aria-label="Result 11.7; reference range 12–15"/);
  assert.doesNotMatch(html, />Sugar ·/);
});

it("general summary uses non-pregnant art only for successfully loaded missing vitals and allergies", () => {
  const empty = renderToStaticMarkup(<PatientSummaryDashboard {...props} />);
  assert.match(empty, /data-records-scenario="vitals"/);
  assert.match(empty, /data-records-scenario="allergies"/);
  assert.match(empty, /data-patient-context="general"/);
  assert.doesNotMatch(empty, /#3F7F72/);
  for (const state of [{ loading: true, failed: false }, { loading: false, failed: true }]) {
    const html = renderToStaticMarkup(<PatientSummaryDashboard {...props} sources={[{ label: "Patient", ...state, retry() {} }]} />);
    assert.doesNotMatch(html, /data-records-scenario/);
  }
  const recorded = renderToStaticMarkup(<PatientSummaryDashboard {...props} checkInVitals={{ bp: "120/80" }} patient={{ name: "Synthetic", history: { allergies: "None known" } }} />);
  assert.doesNotMatch(recorded, /data-records-scenario="vitals"|data-records-scenario="allergies"/);
  const survey = renderToStaticMarkup(<PatientSummaryDashboard {...props} patient={{ name: "Synthetic", history: { onboardingAppointmentId: 42, onboarding: { health: { allergies: "Penicillin" } } } }} />);
  assert.doesNotMatch(survey, /data-records-scenario="allergies"/);
});

it("does not present another appointment's survey as today's concern or responses", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props} appointmentId={43} />);
  assert.ok(!html.includes("Patient concern"));
  assert.ok(!html.includes("Irregular"));
  assert.ok(html.includes("No pre-visit topics selected for this appointment."));
});

it("shows pregnancy dating and explicit source failures without claiming a complete normal overview", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props} pregnancy pregnancyContext={{ weeks: 24, days: 2, dueDate: "12 Feb 2027", trimester: "Second trimester" }} sources={[{ label: "Lab results", loading: false, failed: true, retry() {} }]} />);
  assert.ok(html.includes("24w 2d"));
  assert.ok(html.includes("12 Feb 2027"));
  assert.ok(html.includes("Lab results unavailable"));
  assert.ok(html.includes("Retry lab results"));
  assert.ok(html.includes("Hemoglobin"));
});

it("summary trail includes appointment-only dates without counting them as saved consultations", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props} onRecord={() => {}}
    trail={visitTrail([], [{ id: 9, date: "2024-10-04", status: "Completed", type: "Consultation" }])} />);
  assert.ok(html.includes("4 Oct 2024"));
  assert.ok(html.includes("Completed appointment"));
  assert.ok(html.includes("Consultation note unavailable"));
  assert.ok(html.includes("Open full date trail"));
  assert.ok(html.includes("0 recorded visits"));
  assert.ok(!html.includes("Saved clinical encounter"));
});

it("general trends include check-in BP, weight and pulse before a consultation is saved", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props}
    checkInVitals={{ bp: "118/76", weight: 61, pulse: 82 }}
    trail={visitTrail([], [{ id: 42, date: "2026-11-09", vitals: { bp: "118/76", weight: 61, pulse: 82 } }])} />);
  for (const value of ['data-testid="summary-trend-Blood pressure"', 'data-testid="summary-trend-Weight"',
    'data-testid="summary-trend-Pulse"', "118/76", "61", "82", "2026-11-09", "Check-in"]) {
    assert.ok(html.includes(value), value);
  }
  assert.ok(html.includes("0 recorded visits"));
});

it("doctor pregnancy summary uses saved-episode overview rather than global historical readings", () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["/api/patients", 1, "pregnancy-episodes"], []);
  try {
    const html = renderToStaticMarkup(<QueryClientProvider client={client}><PatientSummaryDashboard {...props} pregnancy
      pregnancyData={{ patient: { ...props.patient, id: 1 }, appointments: [], visits: [], labs: [], ready: true }} /></QueryClientProvider>);
    assert.ok(html.includes('data-testid="pregnancy-overview"'));
    assert.ok(html.includes("Before you walk in"));
    assert.ok(html.includes("No investigation results are linked to this pregnancy."));
    assert.ok(!html.includes("Last recorded prescription"));
    assert.ok(!html.includes("Add pregnancy"));
  } finally { client.clear(); }
});

it("shows newly uploaded reports before results exist in both general and pregnancy summaries", () => {
  const reports = { documents: [{ id: 76, name: "Synthetic uploaded PDF", type: "Lab Report", date: "2026-12-14",
    metadata: { patientDocumentId: 50, reviewed: false, dateKind: "upload" } }] };
  const general = renderToStaticMarkup(<PatientSummaryDashboard {...props} patient={{ ...props.patient, id: 1 }} reports={reports} reportReading={<button>Review report rows</button>} />);
  const client = new QueryClient();
  client.setQueryData(["/api/patients", 1, "pregnancy-episodes"], []);
  try {
    const pregnancy = renderToStaticMarkup(<QueryClientProvider client={client}><PatientSummaryDashboard {...props} pregnancy reports={reports}
      reportReading={<button>Review report rows</button>}
      pregnancyData={{ patient: { ...props.patient, id: 1 }, appointments: [], visits: [], labs: [], documents: reports.documents, ready: true }} /></QueryClientProvider>);
    for (const html of [general, pregnancy]) {
      assert.match(html, /Synthetic uploaded PDF/);
      assert.match(html, /button-view-report-76/);
      assert.match(html, /Not clinically reviewed/);
      assert.match(html, /Review report rows/);
      assert.ok(html.indexOf("Synthetic uploaded PDF") > html.indexOf("Last investigations"));
      assert.ok(html.indexOf("Synthetic uploaded PDF") < html.indexOf(html === general ? "Current medications" : "Current medicines"));
      assert.match(html, /Uploaded reports are patient-wide/);
    }
  } finally { client.clear(); }
});

it("does not present report fetch failures as an empty upload list", () => {
  const html = renderToStaticMarkup(<PatientSummaryDashboard {...props} reports={{ documents: [], isError: true, onRetry() {} }} />);
  assert.match(html, /Couldn&#x27;t load reports/);
  assert.doesNotMatch(html, /No lab or USG reports uploaded/);
});
