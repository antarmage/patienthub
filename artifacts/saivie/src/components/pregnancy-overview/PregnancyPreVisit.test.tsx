import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PregnancyPreVisit } from "./PregnancyPreVisit";
import { PreVisitCareTeam } from "./PreVisitCareTeam";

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
