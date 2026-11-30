import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NoRecordMatching } from "./NoRecordMatching";

test("no-record state shows an illustration, explanation and action-items control", () => {
  const html = renderToStaticMarkup(
    <NoRecordMatching
      title="No records match Pregnancy 2"
      description="Unassigned records remain in All patient dates."
      actionItems={[{ label: "Review pregnancy record assignments" }]}
    />,
  );

  assert.match(html, /viewBox="0 0 320 180"/);
  assert.match(html, /No records match Pregnancy 2/);
  assert.match(html, /Unassigned records remain in All patient dates/);
  assert.match(html, /Action items \(1\)/);
  assert.match(html, /aria-expanded="false"/);
});
