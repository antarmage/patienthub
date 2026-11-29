import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultPregnancyInvestigationSop,
  pregnancyInvestigationRulesForWeek,
} from "./pregnancyInvestigationSop.ts";

test("pregnancy SOP returns the configured visit range", () => {
  assert.ok(pregnancyInvestigationRulesForWeek(defaultPregnancyInvestigationSop, 8)
    .some((rule) => rule.label === "First consultation"));
  assert.ok(pregnancyInvestigationRulesForWeek(defaultPregnancyInvestigationSop, 12)
    .some((rule) => rule.tests.includes("NT Scan")));
  assert.ok(pregnancyInvestigationRulesForWeek(defaultPregnancyInvestigationSop, 19)
    .some((rule) => rule.tests.includes("Anomaly Scan (TIFFA)")
      || rule.tests.includes("Quadruple Marker")));
  assert.ok(pregnancyInvestigationRulesForWeek(defaultPregnancyInvestigationSop, 29)
    .some((rule) => rule.tests.includes("Growth Scan")));
  assert.ok(pregnancyInvestigationRulesForWeek(defaultPregnancyInvestigationSop, 34)
    .some((rule) => rule.tests.includes("Growth Scan")));
});
