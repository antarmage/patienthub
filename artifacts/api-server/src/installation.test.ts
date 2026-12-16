import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { transform } from "esbuild";
import { Pool } from "pg";
import { readClientInstallation, type Installation } from "@workspace/api-zod/client-installation";
import { ensureInstallationIdentity } from "./installation";

const config = (clientId = "test-clinic", branchId = "main-branch", plan = "reception") =>
  readClientInstallation(JSON.stringify({
    isolation: "dedicated", clientId, clientName: "Test Clinic", clientType: "single_clinic",
    branch: { id: branchId, name: "Main branch" }, plan: { id: plan },
  }));

test("database binding rejects populated databases, cross-client reuse and removing client configuration", async (t) => {
  const url = process.env.INSTALLATION_TEST_DATABASE_URL;
  if (!url) return t.skip("Set INSTALLATION_TEST_DATABASE_URL to an empty, disposable local installation_test_* database.");
  const parsed = new URL(url);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname), "Database tests must use local PostgreSQL");
  assert.match(parsed.pathname, /^\/installation_test_[a-z0-9_]+$/);
  const pool = new Pool({ connectionString: url, ssl: false });
  try {
    const existing = await pool.query("SELECT to_regclass('patients') AS patients, to_regclass('client_installation_identity') AS identity");
    assert.equal(existing.rows[0].patients, null, "Use a fresh disposable test database");
    assert.equal(existing.rows[0].identity, null, "Use a fresh disposable test database");
    await ensureInstallationIdentity(pool, readClientInstallation(undefined));
    await pool.query("CREATE TABLE patients(id integer PRIMARY KEY)");
    await pool.query("INSERT INTO patients(id) VALUES(7)");
    await assert.rejects(ensureInstallationIdentity(pool, config()), /populated, unbound database/);
    assert.equal((await pool.query("SELECT to_regclass('client_installation_identity') AS identity")).rows[0].identity, null);
    assert.equal((await pool.query("SELECT count(*)::integer AS count FROM patients")).rows[0].count, 1);
    await pool.query("DELETE FROM patients WHERE id=7");
    await Promise.all([ensureInstallationIdentity(pool, config()), ensureInstallationIdentity(pool, config())]);
    await assert.rejects(ensureInstallationIdentity(pool, config("other-clinic")), /does not match/);
    await assert.rejects(ensureInstallationIdentity(pool, config("test-clinic", "other-branch")), /does not match/);
    await assert.rejects(ensureInstallationIdentity(pool, readClientInstallation(undefined)), /CONFIG is required/);
    await ensureInstallationIdentity(pool, config("test-clinic", "main-branch", "consultation"));
    const rows = (await pool.query("SELECT client_id,branch_id FROM client_installation_identity")).rows;
    assert.deepEqual(rows, [{ client_id: "test-clinic", branch_id: "main-branch" }]);
  } finally { await pool.end(); }
});

test("real startup starts only entitled jobs, retains deletion cleanup and honours the OCR kill switch", async () => {
  const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");
  const { code } = await transform(source, { loader: "ts", format: "cjs" });
  async function startup(installation: Installation, ocr = "true") {
    const events: string[] = [];
    const stops: (() => void)[] = [];
    const record = (name: string) => () => { events.push(name); };
    const worker = (name: string) => () => { events.push(name); return record(`stop:${name}`); };
    let ready: () => void = () => {};
    let fail: (error: Error) => void = () => {};
    const listening = new Promise<void>((resolve, reject) => { ready = resolve; fail = reject; });
    const modules: Record<string, unknown> = {
      http: { createServer: () => ({
        on(_event: string, callback: () => void) { stops.push(callback); },
        listen(_port: number, callback: () => void) { callback(); ready(); },
      }) },
      "./app": { __esModule: true, default: {}, registerApiErrorHandler: record("error-handler") },
      "./routes/routes": { registerRoutes: record("routes"), registerDeskRoutes: record("desk"), registerGenomeRoutes: record("genome") },
      "./lib/logger": { logger: { info() {}, error() {} } },
      "./db": { pool: {}, ensureSchema: record("schema") },
      "./installation": { installation, ensureInstallationIdentity: async () => { events.push("identity"); } },
      "./upt-pregnancy": { markPregnantIfUptPositive: record("pregnancy") },
      "./cycle-content-worker": { startDailyCycleContentWorker: worker("cycle") },
      "./follow-up-calls": { synchronizeFollowUpCalls: record("follow-ups") },
      "./report-ocr": { ensureReportOcrSchema: record("ocr-schema"), startReportOcrWorker: worker("ocr") },
      "./report-deletion": { startReportFileDeletionWorker: worker("deletion") },
      "./storage": { storage: {} },
    };
    runInNewContext(code, {
      require(name: string) {
        assert.ok(name in modules, `Unexpected startup dependency: ${name}`);
        return modules[name];
      },
      process: { env: { PORT: "8080", TESSERACT_REPORT_READING_ENABLED: ocr }, exit: () => fail(new Error("Startup failed")) },
      setInterval() { events.push("follow-up-timer"); return { unref() {} }; },
      clearInterval: record("stop:follow-up-timer"),
    });
    await listening;
    assert.ok(events.indexOf("identity") < events.indexOf("schema"));
    for (const stop of stops) stop();
    return events;
  }
  const reception = await startup(config());
  for (const name of ["cycle", "ocr", "follow-ups", "follow-up-timer", "pregnancy"]) assert.equal(reception.includes(name), false, name);
  assert.ok(reception.includes("deletion"));
  assert.ok(reception.includes("stop:deletion"));
  const legacy = await startup(readClientInstallation(undefined));
  for (const name of ["cycle", "ocr", "follow-ups", "pregnancy", "stop:cycle", "stop:ocr", "stop:follow-up-timer"]) assert.ok(legacy.includes(name), name);
  assert.equal((await startup(readClientInstallation(undefined), "false")).includes("ocr"), false);
});
