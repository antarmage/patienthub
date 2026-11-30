import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PregnancyPreVisit } from "./PregnancyPreVisit";

function render(canAssign = true) {
  return renderToStaticMarkup(
    <PregnancyPreVisit
      patientName="Test patient"
      today="2026-11-30"
      arrivalLabel="Appointment · 11:30 AM"
      missingCount={2}
      readiness={76}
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
      ]}
      knownFields={[{ label: "Pregnancy status", value: "Pregnancy care context" }]}
      confirmFields={[{ label: "Age / date of birth", value: "Not recorded" }]}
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
      onAssignTask={() => undefined}
      onAssign={() => undefined}
      onSendCheckIn={() => undefined}
      onConsultation={() => undefined}
      onViewHistory={() => undefined}
    />,
  );
}

test("pre-visit layout shows dating, intake, snapshot, copilot and visit context", () => {
  const html = render();
  for (const content of [
    "Dating &amp; episode",
    "Pregnancy &amp; background details",
    "Clinical snapshot",
    "Pre-visit guidance",
    "Check-in request",
    "Visit context",
    "Appointment · 11:30 AM",
  ]) {
    assert.ok(html.includes(content), content);
  }
  assert.ok(html.includes("Assign episode review"));
  assert.ok(!html.includes("Edit details"));
});

test("read-only pre-visit hides episode and care-team assignment controls", () => {
  const html = render(false);
  assert.ok(!html.includes("Assign episode review"));
  assert.ok(html.includes("Patient details are collected through patient intake"));
  assert.match(html, /disabled=""/);
});
