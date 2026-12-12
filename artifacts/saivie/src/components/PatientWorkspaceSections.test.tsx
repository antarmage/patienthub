import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { PatientRecordSection } from "./PatientRecordSection";
import { PatientVaccinesSection } from "./PatientVaccinesSection";

test("patient record section keeps report and visit failure states distinct", () => {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <PatientRecordSection
        patientId={7}
        pregnancy={false}
        reports={{ documents: [], isLoading: true }}
        timeline={{ visits: [], isError: true, onRetry: () => {} }}
        onConsultation={() => {}}
      />
    </QueryClientProvider>,
  );
  assert.match(html, /role="status"[^>]*>Loading…/);
  assert.match(html, /Unable to load visits/);
  assert.match(html, /Retry/);
  assert.match(html, /Doctor-confirmed diagnosis history/);
});

test("vaccines section explains when pregnancy records are unavailable", () => {
  const html = renderToStaticMarkup(<PatientVaccinesSection pregnancy={false} patientId={7} patientName="Patient" />);
  assert.match(html, /role="status"/);
  assert.match(html, /only for patients in a pregnancy care context/);
});
