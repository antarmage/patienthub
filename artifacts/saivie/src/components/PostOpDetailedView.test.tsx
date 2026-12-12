import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import { PostOpDetailedView } from "./PostOpDetailedView";

test("PostOpDetailedView identifies the external record source and patient", () => {
  const markup = renderToStaticMarkup(<PostOpDetailedView patientName="Asha Roy" />);

  assert.match(markup, /Post-Op Observations/);
  assert.match(markup, /Asha Roy/);
  assert.match(markup, /SaivieRecover/);
  assert.match(markup, /href="\/recover\/"/);
  assert.match(markup, /rel="noopener noreferrer"/);
});

