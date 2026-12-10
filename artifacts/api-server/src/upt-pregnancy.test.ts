import assert from "node:assert/strict";
import test from "node:test";
import { isPositiveUptText } from "./upt-pregnancy";

test("recognises positive UPT wording and ignores negatives", () => {
  for (const text of ["Upt+ ve", "UPT positive", "upt: +ve", "Positive UPT", "urine pregnancy test positive"]) assert.equal(isPositiveUptText(text), true, text);
  for (const text of ["UPT negative", "upt -ve", "Tiredness", "", null]) assert.equal(isPositiveUptText(text), false, String(text));
});
