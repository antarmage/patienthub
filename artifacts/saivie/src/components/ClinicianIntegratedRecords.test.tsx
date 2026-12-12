import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import { GenomeInsightsPanelView, PostOpDetailedView } from "./ClinicianIntegratedRecords";

test("PostOpDetailedView identifies the external record source and patient", () => {
  const markup = renderToStaticMarkup(<PostOpDetailedView patientName="Asha Roy" />);

  assert.match(markup, /Post-Op Observations/);
  assert.match(markup, /Asha Roy/);
  assert.match(markup, /SaivieRecover/);
  assert.match(markup, /href="\/recover\/"/);
  assert.match(markup, /rel="noopener noreferrer"/);
});

test("GenomeInsightsPanelView renders typed summary data and clinical disclaimer", () => {
  const markup = renderToStaticMarkup(
    <GenomeInsightsPanelView
      patientName="Asha Roy"
      data={{
        snpCount: 1234,
        fileName: "genome.txt",
        healthRisks: [{ name: "Cardiac risk", description: "Example result", risk: "high" }],
        pharmacogenomics: [{ drug: "Example drug", response: "sensitive", gene: "EX1", recommendation: "Review dosage" }],
        predispositions: [{ name: "Example predisposition", likelihood: "elevated", gene: "EX2", description: "Example finding" }],
      }}
    />,
  );

  assert.match(markup, /1,234/);
  assert.match(markup, /High Risks/);
  assert.match(markup, /Drug Flags/);
  assert.match(markup, /Health Risks/);
  assert.match(markup, /Pharmacogenomic Flags/);
  assert.match(markup, /Predispositions/);
  assert.match(markup, /Not a substitute for clinical judgement/);
});
