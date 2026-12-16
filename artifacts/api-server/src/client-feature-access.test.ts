import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import express from "express";
import { readClientInstallation, type ClientFeature, type Installation } from "@workspace/api-zod/client-installation";
import { registerClientFeatureAccess } from "./client-feature-access";
import { registerClinicalAccess, type AccessActor } from "./clinical-access";
import { registerReceptionAccessRoutes } from "./reception-access";

function configuration(plan = "reception", overrides: Partial<Record<ClientFeature, boolean>> = {}) {
  return {
    isolation: "dedicated", clientId: "test-clinic", clientName: "Test Clinic", clientType: "single_clinic",
    branch: { id: "main-branch", name: "Main branch" }, plan: { id: plan, overrides },
  };
}
const resolve = (plan = "reception", overrides: Partial<Record<ClientFeature, boolean>> = {}) =>
  readClientInstallation(JSON.stringify(configuration(plan, overrides)));

test("configuration is strict, dependencies are enforced and legacy compatibility is explicit", () => {
  const legacy = readClientInstallation(undefined);
  assert.equal(legacy.mode, "legacy");
  assert.ok(Object.values(legacy.features).every(Boolean));
  assert.equal(resolve().features.emr, false);
  assert.equal(resolve("consultation").features.consultation, true);
  assert.equal(resolve("reception", { billing: true, vitals: true }).features.billing, true);
  for (const raw of ["", "null", "{", "{}", JSON.stringify({ ...configuration(), typo: true }),
    JSON.stringify(configuration("unknown")), JSON.stringify({ ...configuration(), plan: { id: "reception", overrides: { unknown: true } } }),
    JSON.stringify({ ...configuration(), isolation: "shared" }),
    JSON.stringify({ ...configuration(), clientType: "organisation_branch" })]) {
    assert.throws(() => readClientInstallation(raw), /CLIENT_INSTALLATION_CONFIG/);
  }
  assert.throws(() => resolve("reception", { appointments: false, vitals: true }), /vitals requires appointments/);
  assert.throws(() => resolve("consultation", { emr: false }), /consultation requires emr/);
  assert.throws(() => resolve("reception", { report_extraction: true }), /report_extraction requires reports, emr/);
  assert.equal(readClientInstallation(JSON.stringify({
    ...configuration(), clientType: "organisation_branch", organisationId: "test-group",
  })).mode, "dedicated");
  assert.throws(() => readClientInstallation('{"secret":"not-to-be-logged"}'), (error: unknown) =>
    error instanceof Error && !error.message.includes("not-to-be-logged"));
});

type Request = (path: string, actor?: string, method?: string, body?: unknown) => Promise<Response>;
async function readJson(response: Response): Promise<unknown> {
  return await response.json();
}
async function harness(config: Installation, run: (request: Request, writes: () => number) => Promise<void>) {
  const app = express();
  app.use(express.json());
  registerClientFeatureAccess(app, config);
  const actors: Record<string, AccessActor> = {
    owner: { userId: "owner", role: "owner" },
    doctor: { userId: "doctor", role: "clinician" },
    reception: { userId: "reception", role: "receptionist" },
    patient: { patientId: 7 },
  };
  const authenticate = async (req: express.Request) => actors[String(req.headers["x-test-actor"])] ?? null;
  registerClinicalAccess(app, {
    features: config.features, authenticate,
    appointmentPatientId: async () => 7, clinicalDetailsVisible: async () => true,
  });
  let writes = 0;
  registerReceptionAccessRoutes(app, {
    authenticate, clinicalDetailsVisible: async () => config.features.emr,
    canRecordVitals: config.features.vitals,
    async saveClinicalDetailsVisible() { writes++; },
    async getVitals() { return { appointmentId: 4, patientId: 7, vitals: null, lmp: null }; },
    async saveVitals() { writes++; return { appointmentId: 4, patientId: 7, vitals: null, lmp: null }; },
  });
  app.use((req, res) => {
    if (!["GET", "HEAD"].includes(req.method)) writes++;
    if (/\/appointments/.test(req.path)) return res.json({ id: 4, patientId: 7, date: "2026-01-01", notes: "PRIVATE", vitals: { bp: "PRIVATE" }, ...req.body });
    if (/\/invoices/.test(req.path)) return res.json({ id: 1, total: 500, diagnoses: ["PRIVATE"], diagnosisEncounterId: 1 });
    if (req.path.endsWith("/documents")) return res.json([{ id: 1, title: "Original report" }]);
    res.json({ id: 7, name: "Test Patient", phone: "0000000000", history: { private: true }, riskScore: "PRIVATE", ...req.body });
  });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const request: Request = (path, actor, method = "GET", body) => fetch(`http://127.0.0.1:${address.port}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json", "X-Test-Actor": actor ?? "",
      "X-Client-Id": "another-client", "X-Enabled-Features": "emr,consultation,billing",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  try { await run(request, () => writes); }
  finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

test("Reception blocks disabled direct APIs and unclassified routes before handlers, including aliases", async () => {
  await harness(resolve(), async (request, writes) => {
    for (const [path, method] of [
      ["/api/patients/7/clinical-notes", "POST"], ["/API/PATIENTS/7/LAB-RESULTS/", "GET"],
      ["/api/invoices", "GET"], ["/api/patients/7/invoices", "POST"],
      ["/api/reception/patients/7/reports", "POST"], ["/api/appointments/4/reception-vitals", "POST"],
      ["/api/mobile/ai-chat", "POST"], ["/api/genome/upload", "POST"],
      ["/api/google-sheets/sync", "POST"], ["/api/google-drive/import-lab-reports", "POST"],
      ["/api/whatsapp/webhook", "POST"], ["/api/some-new-route", "POST"],
    ]) {
      const response = await request(`${path}?features=all`, "owner", method, method === "GET" ? undefined : {});
      assert.equal(response.status, 403, path);
      assert.match((await readJson(response) as { code: string }).code, /^CLIENT_(FEATURE_DISABLED|ROUTE_NOT_ENABLED)$/);
    }
    assert.equal(writes(), 0);
    assert.equal((await request("/api/livez")).status, 200);
    assert.equal((await request("/api/staff/session/renew", undefined, "POST", {})).status, 200);
    const response = await request("/api/installation");
    const capabilities = await readJson(response) as { features: Record<string, boolean>; clientId?: unknown };
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(capabilities.features.emr, false);
    assert.equal("clientId" in capabilities, false);
    assert.equal((await request("/api/installation", "owner", "PUT", { features: ["emr"] })).status, 403);
  });
});

test("Reception restricts shared patient and appointment data even for owners and rejects clinical/billing writes", async () => {
  await harness(resolve(), async (request, writes) => {
    assert.equal((await request("/api/patients/7")).status, 401);
    for (const actor of ["owner", "doctor", "reception"]) {
      for (const path of ["/api/patients/7", "/api/desk/patients/7", "/api/patients"]) {
        const response = await request(path, actor);
        assert.equal(response.status, 200);
        const patient = await readJson(response) as Record<string, unknown>;
        assert.equal(patient.name, "Test Patient");
        assert.equal("history" in patient, false);
        assert.equal("riskScore" in patient, false);
      }
      const appointment = await readJson(await request("/api/appointments", actor)) as Record<string, unknown>;
      assert.equal("vitals" in appointment, false);
      assert.equal("notes" in appointment, false);
      assert.equal((await request("/api/patients/7", actor, "PATCH", { history: {} })).status, 403);
      for (const body of [{ notes: "x" }, { status: "completed" }, { vitals: {} },
        { billingAmount: 100 }, { visitMode: "telemedicine" }, { reason: "clinical history" }]) {
        assert.equal((await request("/api/appointments/4", actor, "PATCH", body)).status, 403, JSON.stringify(body));
      }
    }
    assert.equal(writes(), 0);
    assert.equal((await request("/api/patients/7", "owner", "PATCH", { name: "Updated" })).status, 200);
    assert.equal((await request("/api/desk/appointments", "reception", "POST", { patientId: 7, date: "2026-01-01", time: "10:00" })).status, 200);
    assert.equal(writes(), 2);
    const settings = await readJson(await request("/api/clinic/reception-access", "owner"));
    assert.deepEqual(settings, { clinicalDetailsVisible: false, canRecordVitals: false });
  });
});

test("optional reports and billing do not re-enable EMR or grant clinical roles", async () => {
  await harness(resolve("reception", { reports: true, billing: true }), async (request) => {
    assert.equal((await request("/api/patients/7/documents", "owner")).status, 200);
    assert.equal((await request("/api/patients/7/documents", "reception")).status, 403);
    const invoice = await readJson(await request("/api/invoices", "owner")) as Record<string, unknown>;
    assert.equal(invoice.total, 500);
    assert.equal("diagnoses" in invoice, false);
    assert.equal((await request("/api/patients/7/invoices", "owner", "POST", { diagnosisEncounterId: 1 })).status, 403);
    assert.equal((await request("/api/patients/7/extract-lab-results", "owner", "POST", {})).status, 403);
    assert.equal((await request("/api/patients/7/clinical-notes", "owner")).status, 403);
  });
});

test("EMR and consultation upgrades retain role restrictions and do not imply AI or telemedicine", async () => {
  await harness(resolve("emr"), async (request) => {
    assert.equal((await request("/api/patients/7", "owner")).status, 200);
    assert.ok((await readJson(await request("/api/patients/7", "owner")) as Record<string, unknown>).history);
    assert.equal((await request("/api/patients/7/visit-history", "owner", "POST", {})).status, 403);
  });
  await harness(resolve("consultation"), async (request) => {
    assert.equal((await request("/api/patients/7/visit-history", "owner", "POST", {})).status, 200);
    assert.equal((await request("/api/patients/7/visit-history", "reception", "POST", {})).status, 403);
    assert.equal((await request("/api/patients/7/risk-score", "owner", "POST", {})).status, 403);
    assert.equal((await request("/api/appointments/4", "owner", "PATCH", { visitMode: "telemedicine" })).status, 403);
  });
});

test("legacy installations keep existing response and unclassified-route behaviour", async () => {
  await harness(readClientInstallation(undefined), async (request) => {
    assert.ok((await readJson(await request("/api/patients/7", "owner")) as Record<string, unknown>).history);
    assert.equal((await request("/api/unclassified-existing-route", "owner")).status, 200);
    assert.equal((await request("/api/patients/7/clinical-notes", "reception", "POST", {})).status, 403);
  });
});
