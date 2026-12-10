import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { clinicalCareMode } from "@/lib/clinicalCareMode";
import { consultationHistoryPatch, editableHistoryText } from "@/lib/consultationPatientHistory";
import { ConsultationHistoryForm } from "./ConsultationHistoryEdit";

function renderHistory(type: string) {
  const patient = {
    id: 1,
    history: {
      medical: ["PCOS", "Thyroid condition"],
      surgical: ["Appendectomy"],
      allergies: ["Penicillin"],
      family: { maternal: "Diabetes" },
      onboarding: { health: { conditions: ["Reported condition"] } },
      obstetric: { gravida: 2, parity: "1", bloodGroup: "O+", eod: "2027-01-01", surgicalHistory: "Previous procedure" },
    },
  };
  return renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}>
    <ConsultationHistoryForm patient={patient} careMode={clinicalCareMode({ type })} onClose={() => {}} onSaved={() => {}} />
  </QueryClientProvider>);
}

test("history editor offers common history fields without pregnancy fields for non-pregnancy care", () => {
  for (const type of ["PCOS", "Irregular period", "General", "Gynecology", "Menopause", "Fertility", "IVF", "IUI", "Ovulation induction", "MTP"]) {
    const html = renderHistory(type);
    for (const label of ["Medical conditions", "Past surgeries", "Medication history", "Allergies", "Family history", "Contraception", "Blood group"]) {
      assert.ok(html.includes(label), `${type}: ${label}`);
    }
    assert.ok(html.includes("Patient-reported: Reported condition"), type);
    assert.ok(html.includes("structured format"), type);
    assert.ok(html.includes("Past surgery (obstetric record)"), type);
    assert.ok(!html.includes("Recorded expected delivery date"), type);
    assert.ok(!html.includes(">Gravida<"), type);
  }
});

test("pregnancy and postpartum history fields follow the selected care mode", () => {
  for (const type of ["Pregnant", "Pregnancy", "Antenatal", "OBS"]) {
    const html = renderHistory(type);
    assert.ok(html.includes(">Gravida<"), type);
    assert.ok(html.includes(">Parity<"), type);
    assert.ok(html.includes("Recorded expected delivery date"), type);
  }
  const postpartum = renderHistory("Postpartum");
  assert.ok(postpartum.includes(">Gravida<"));
  assert.ok(postpartum.includes(">Parity<"));
  assert.ok(!postpartum.includes("Recorded expected delivery date"));
});

test("only changed history fields are patched, preserving arrays and unrelated structured history", () => {
  const history = { medical: ["PCOS"], family: { maternal: "Diabetes" }, allergies: "Penicillin", obstetric: { gravida: 2, parity: 1 } };
  assert.deepEqual(consultationHistoryPatch(history, { medical: "PCOS\n Thyroid condition ", allergies: "Penicillin\nLatex" }, { gravida: "3", surgicalHistory: "Procedure" }), {
    medical: ["PCOS", "Thyroid condition"], allergies: ["Penicillin", "Latex"], obstetric: { gravida: "3", surgicalHistory: "Procedure" },
  });
  assert.deepEqual(consultationHistoryPatch(history, { medical: "" }, {}), { medical: [] });
  assert.deepEqual(consultationHistoryPatch({ obstetric: { surgicalHistory: ["First"] } }, {}, { surgicalHistory: "First\nSecond" }), {
    obstetric: { surgicalHistory: ["First", "Second"] },
  });
  assert.equal(editableHistoryText(history.family), null);
  assert.equal(editableHistoryText([{ condition: "Diabetes" }]), null);
  assert.equal(editableHistoryText(2), "2");
});
