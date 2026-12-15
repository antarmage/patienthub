import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { PatientReportsList } from "./components/PatientReports";
import { ReportReadingButton } from "./components/ReportReadingButton";
import "./index.css";

let ready = false;
const requests: string[] = [];
Object.assign(window, { reportCheckRequests: requests });
const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input);
  if (!url.startsWith("/api/patients/999991/")) return originalFetch(input, init);
  requests.push(`${init?.method || "GET"} ${url}`);
  if (url.endsWith("/extract-lab-results")) { ready = true; return Response.json({ reports: [] }); }
  if (url.endsWith("/file")) {
    return new Response(Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aPRsAAAAASUVORK5CYII="), (c) => c.charCodeAt(0)), { headers: { "Content-Type": "image/png" } });
  }
  if (url.endsWith("/documents")) return Response.json([{
    id: -9, name: "Synthetic uploaded report", date: "2026-12-10", type: "Investigation Report",
    metadata: { patientDocumentOnly: true, patientDocumentId: 9, dateKind: "upload", reportImport: { state: ready ? "ready" : "pending", importedCount: ready ? 24 : null } },
  }]);
  return Response.json(ready ? Array.from({ length: 24 }, (_, i) => ({
    id: i + 1, testName: `Synthetic test ${i + 1}`, date: "2026-12-09", value: 12.4, unit: "g/dL",
    results: { rawValue: i ? "12.4" : "<0.01", sourcePatientDocumentId: 9, autoRead: true, reviewed: false, dateKind: "report", referenceRange: "12 - 15", flag: i ? "" : "L" },
  })) : []);
};
const queryClient = new QueryClient();
function Check() {
  const documents = useQuery({ queryKey: ["/api/patients/999991/documents"], queryFn: async () => (await fetch("/api/patients/999991/documents")).json() });
  const labs = useQuery({ queryKey: ["/api/patients/999991/lab-results"], queryFn: async () => (await fetch("/api/patients/999991/lab-results")).json() });
  return <main className="mx-auto max-w-5xl space-y-4 p-4">
    <h1 className="text-xl">Last investigations · synthetic validation</h1>
    <p>Reports import automatically. View the original to review extracted values.</p>
    <ReportReadingButton patientId={999991} patientName="Synthetic" />
    <PatientReportsList patientId={999991} documents={documents.data || []} labResults={labs.data || []} isLoading={documents.isPending} />
  </main>;
}
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={queryClient}><Check /></QueryClientProvider>);
