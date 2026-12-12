import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RiskAssessmentDetails } from "./RiskAssessmentDialog";

test("risk assessment displays the score, factors, and recommendations", () => {
  const html = renderToStaticMarkup(<RiskAssessmentDetails
    risk={{
      level: "High",
      score: 75,
      factors: [{ factor: "Example factor", detail: "Recorded detail", severity: "high" }],
      recommendations: ["Review the record"],
    }}
    isScoring={false}
    onRescore={() => {}}
  />);

  assert.match(html, /75\/100/);
  assert.match(html, /High Risk/);
  assert.match(html, /Example factor/);
  assert.match(html, /Recorded detail/);
  assert.match(html, /Review the record/);
  assert.match(html, /Re-score with AI/);
});

test("review-required assessments preserve the original score and show scoring progress", () => {
  const html = renderToStaticMarkup(<RiskAssessmentDetails
    risk={{
      level: "Review required",
      score: null,
      reviewRequired: true,
      summary: "Review the recorded assessment.",
      originalLevel: "Critical",
      originalScore: 90,
    }}
    isScoring
    onRescore={() => {}}
  />);

  assert.match(html, /role="alert"/);
  assert.match(html, /Assessment needs review/);
  assert.match(html, /Critical \(90\/100\)/);
  assert.match(html, /Scoring…/);
  assert.doesNotMatch(html, /null\/100/);
});
