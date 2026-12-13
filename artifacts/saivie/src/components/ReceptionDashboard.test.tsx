import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReceptionDashboard, getArrivalState } from "./ReceptionDashboard";
import { ReceptionReportUpload } from "./ReceptionReportUpload";

for (const logisticsOnly of [true, false]) test(`reception dashboard keeps survey actions and appointment-context printing in ${logisticsOnly ? "logistics" : "clinical"} layout`, () => {
  const client = new QueryClient({ defaultOptions: { queries: {
    retry: false,
    queryFn: async () => { throw new Error("Unexpected network request during static dashboard rendering"); },
  } } });
  const noop = () => {};
  const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  try {
    const html = renderToStaticMarkup(<QueryClientProvider client={client}><ReceptionDashboard
      logisticsOnly={logisticsOnly} clinicalDetailsVisible={false}
      appointments={[{ id: 11, patientId: 1, patient: "Synthetic", date: today, time: "09:00", status: "checked-in" },
        { id: 12, patientId: 1, patient: "Synthetic", date: today, time: "10:00", status: "in-consultation" },
        { id: 13, patientId: 1, patient: "Synthetic", date: today, time: "11:00", status: "scheduled", surveyOptional: true, surveyCompleted: false },
        { id: 14, patientId: 1, patient: "Synthetic", date: today, time: "12:00", status: "completed", surveyCompleted: true },
        { id: 15, patientId: 1, patient: "Synthetic", date: today, time: "13:00", status: "cancelled" },
        { id: 16, patientId: 1, patient: "Synthetic", date: today, time: "14:00", status: "no-show" }]}
      patients={[{ id: 1, name: "Synthetic" }]} tasks={[]} followUps={[]} pendingAppointmentId={null}
      sheetStatus={null} syncResult={null} lastSyncedAt={null} isSyncing={false} onSync={noop}
      onUpdateAppointment={noop} onCheckIn={noop} onComplete={noop} onAfterVisit={noop}
      onRecordPrescription={noop} onUploadPrescription={noop} prescribedAppointmentIds={new Set()}
      onOpenTask={noop} onOpenPatient={noop} onRegisterPatient={noop} onUploadReport={noop}
      onViewSchedule={noop} onFindPatient={noop} onViewFollowUps={noop} upcomingAppointments={[]} onCallFollowUp={noop}
    /></QueryClientProvider>);
    if (logisticsOnly) {
      assert.ok(html.includes('data-testid="flow-reception-complete-11"'));
      assert.ok(html.includes('data-testid="queue-reception-complete-11"'));
      assert.ok(html.includes('data-testid="flow-reception-complete-12"'));
      assert.ok(!html.includes('data-testid="flow-reception-complete-13"'));
      assert.match(html, /Doctor permission is required to print clinical details/);
    } else {
      assert.ok(html.includes('data-testid="queue-print-summary-11"'));
    }
    assert.ok(html.includes('data-testid="btn-print-summary-11"'));
    assert.ok(html.includes('data-testid="btn-upload-report-13"'));
    assert.match(html, /Survey optional/);
    assert.match(html, /Optional survey/);
    assert.match(html, /Create survey link/);
    assert.ok(html.includes('data-testid="card-referrals"'));
    assert.ok(html.includes('data-testid="btn-new-referral"'));
    for (const id of [11, 12, 13, 14]) assert.ok(html.includes(`data-testid="btn-refill-survey-${id}"`));
    for (const id of [15, 16]) assert.ok(!html.includes(`data-testid="btn-refill-survey-${id}"`));
    assert.ok(html.includes("Fill / correct survey"));
  } finally { client.clear(); }
});

test("reception stages recognize status-only attendance and consultation records", () => {
  for (const status of ["seen", "in-consultation", "in-progress", "with_doctor"]) {
    assert.equal(getArrivalState({ status }), "in-consultation");
  }
  assert.equal(getArrivalState({ status: "arrived" }), "waiting");
  assert.equal(getArrivalState({ status: "completed", seenAt: "recorded" }), "completed");
});

test("patient report upload is available without an appointment", () => {
  const client = new QueryClient();
  try {
    const html = renderToStaticMarkup(<QueryClientProvider client={client}>
      <ReceptionReportUpload patient={{ id: 7 }} patientName="Synthetic patient" />
    </QueryClientProvider>);
    assert.match(html, /data-testid="btn-upload-patient-report-7"/);
    assert.match(html, />Upload report</);
    assert.doesNotMatch(html, /disabled=""/);
  } finally { client.clear(); }
});
