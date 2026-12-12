import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PregnancyPreVisit } from "./PregnancyPreVisit";
import { PreVisitCareTeam } from "./PreVisitCareTeam";
import { PreVisitInvestigations } from "./PreVisitInvestigations";
import { PatientConcernCard } from "./PatientSummaryLayout";

function render(canAssign = true, receptionIntake = false) {
  return renderToStaticMarkup(
    <PregnancyPreVisit
      today="2026-11-30"
      missingCount={2}
      pending={false}
      canAssign={canAssign}
      dating={{
        hasEpisode: false,
        lmp: "2026-10-08",
        lmpSource: "Patient-entered · not yet validated",
        cycleLength: "Not recorded",
        pog: "Not calculated",
        edd: "Not recorded",
        explanation: "Confirm the LMP before dating.",
      }}
      intakeFields={[
        { label: "Gravida / parity", value: "G2 · parity not recorded" },
        { label: "Chief complaint", value: "Tiredness", description: "From reception" },
        { label: "Past medical history", value: "Hypothyroidism" },
        { label: "Past surgical history", value: "Previous caesarean" },
        { label: "Married since", value: "2019" },
        { label: "Method of contraception", value: "Oral pills" },
      ]}
      checkInItems={["Date of birth", "Allergies"]}
      priorityItems={[
        {
          label: "Patient date of birth / age",
          button: "Assign to reception",
          action: () => undefined,
        },
      ]}
      visitContext={{
        appointmentDate: "2026-11-30",
        appointmentTime: "11:30 AM",
        visitType: "Pregnancy confirmation",
        lastVisit: "None on record",
      }}
      investigations={[
        {
        id: "lab-1",
        testName: "Haemoglobin",
        date: "2026-11-02",
        value: "9.8 g/dL",
        status: "Low",
        referenceRange: "11.0–15.0",
        },
      ]}
      investigationsReady
      medications={[
        {
        id: 1,
        name: "Ferrous sulphate",
        dose: "200 mg",
        frequency: "Once daily",
        status: "Active",
        },
      ]}
      medicationRecordsAvailable
      allergies="Penicillin (rash)"
      reportedMedicationHistory="Patient-reported iron supplement"
      onAssign={() => undefined}
      onSendCheckIn={() => undefined}
      onConsultation={() => undefined}
      onViewHistory={() => undefined}
      onOpenIntake={receptionIntake ? () => undefined : undefined}
    />,
  );
}

test("pre-visit layout shows complaint, brief, investigations, medicines and care-team tasks", () => {
  const html = render();
  for (const content of [
    "Why she is here",
    "Before you walk in",
    "Last investigations",
    "Current medicines",
    "History",
    "Care team",
    "Pregnancy confirmation · Today · 11:30 AM",
    "Haemoglobin",
    "Ferrous sulphate",
    "Send check-in request",
  ]) {
    assert.ok(html.includes(content), content);
  }
  assert.ok(html.includes(">Edit</button>"));
  assert.ok(html.includes('data-testid="pregnancy-edit-complaint"'));
  assert.ok(html.includes("bg-[#21241F]"));
  assert.ok(html.includes("text-[#6E415F]"));
  assert.doesNotMatch(html, /#5B3FD0|#FAF9FD|#1E1B3A/);
  assert.ok(!html.includes("Review in consultation"));
});

test("chief complaint retains the recorded text and exposes a clearly labelled edit action", () => {
  const html = renderToStaticMarkup(<PatientConcernCard label="Chief complaint" value={"First concern\nSecond concern"}
    description="From reception" onEdit={() => undefined} />);
  assert.match(html, /First concern\nSecond concern/);
  assert.match(html, /From reception/);
  assert.match(html, /aria-label="Edit chief complaint"/);
  assert.doesNotMatch(renderToStaticMarkup(<PatientConcernCard label="Chief complaint" value="Not recorded" />), /<button/);
});

test("read-only pre-visit hides care-team assignment controls", () => {
  const html = render(false);
  assert.ok(!html.includes("Assign to reception"));
  assert.ok(html.includes("This view is read-only. Patient details are not entered by the clinician here."));
  assert.match(html, /disabled=""/);
});

test("reception can update intake without adding clinician edit controls", () => {
  const html = render(false, true);
  assert.ok(html.includes("Update intake details"));
  assert.ok(!html.includes("Edit intake details"));
});

test("care team shows empty tasks and disables requests while pending", () => {
  const html = renderToStaticMarkup(
    <PreVisitCareTeam
      missingCount={0}
      pending
      canAssign
      checkInItems={["Allergies"]}
      priorityItems={[]}
      onAssign={() => undefined}
      onSendCheckIn={() => undefined}
    />,
  );
  assert.match(html, /Up to date/);
  assert.match(html, /No outstanding care-team tasks are recorded/);
  assert.match(html, /disabled=""[^>]*>Sending request…/);
});

test("investigations emphasize recorded flags and show scales only for exact results and ranges", () => {
  const html = renderToStaticMarkup(<PreVisitInvestigations ready emptyMessage="No results"
    investigations={[
      { id: "1", testName: "Pending result", date: "2026-12-10", value: "See report", status: "Pending" },
      { id: "2", testName: "Haemoglobin", date: "2026-12-09", value: "11.7 g/dL", numericValue: 11.7, status: "Low", referenceRange: "12.0–15.0" },
      { id: "3", testName: "TSH", date: "2026-12-08", value: "<0.01", numericValue: null, referenceRange: "0.5–4" },
      { id: "4", testName: "Other", date: "2026-12-07", value: "1", numericValue: 1, referenceRange: "< 2" },
    ]} />);
  assert.ok(html.indexOf("Haemoglobin") < html.indexOf("Pending result"));
  assert.match(html, /1 with recorded flag/);
  assert.match(html, /aria-label="Result 11.7 g\/dL; reference range 12.0–15.0"/);
  assert.equal((html.match(/aria-label="Result /g) || []).length, 1);
  assert.match(html, /&lt;0.01/);
  assert.match(html, /Pending/);
  assert.doesNotMatch(html, /in range|no action/i);
});

test("investigations retain partial-data warning and disclose a clipped scale marker", () => {
  const html = renderToStaticMarkup(<PreVisitInvestigations ready={false} emptyMessage="No results"
    investigations={[{ id: "1", testName: "Example", date: "", value: "30", numericValue: 30, referenceRange: "1–2" }]} />);
  assert.match(html, /results may be incomplete/);
  assert.match(html, /marker at the edge of the displayed scale/);
  assert.match(html, /Date not recorded/);
  assert.doesNotMatch(html, /No results/);
});

test("investigations separate recorded normal results from results with unknown status", () => {
  const html = renderToStaticMarkup(<PreVisitInvestigations ready emptyMessage="No results"
    investigations={[
      { id: "1", testName: "Recorded normal", date: "", value: "2", status: "Normal" },
      { id: "2", testName: "Awaiting review", date: "", value: "See report", status: "Pending" },
    ]} />);
  assert.match(html, /Recorded as normal/);
  assert.match(html, /Other results/);
  assert.ok(html.indexOf("Recorded normal") < html.indexOf("Other results"));
  assert.ok(html.indexOf("Awaiting review") > html.indexOf("Other results"));
  assert.doesNotMatch(html, /no action/i);
});
