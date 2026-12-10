import { createServer } from "http";
import app, { registerApiErrorHandler } from "./app";
import { registerRoutes, registerDeskRoutes, registerGenomeRoutes } from "./routes/routes";
import { logger } from "./lib/logger";
import { ensureSchema, pool } from "./db";
import { markPregnantIfUptPositive } from "./upt-pregnancy";
import { startDailyCycleContentWorker } from "./cycle-content-worker";
import { synchronizeFollowUpCalls } from "./follow-up-calls";
import { ensureReportOcrSchema, startReportOcrWorker } from "./report-ocr";
import { startReportFileDeletionWorker } from "./report-deletion";
import { storage } from "./storage";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const httpServer = createServer(app);

ensureSchema().then(async () => {
  if (process.env.TESSERACT_REPORT_READING_ENABLED === "true") await ensureReportOcrSchema(pool);
  await markPregnantIfUptPositive(pool);
  await registerRoutes(httpServer, app);
  await registerDeskRoutes(app);
  await registerGenomeRoutes(app);
  registerApiErrorHandler(app);
  await synchronizeFollowUpCalls();
  const followUpTimer = setInterval(() => {
    synchronizeFollowUpCalls().catch((err) => logger.error({ err }, "Automatic follow-up call generation failed"));
  }, 60 * 60 * 1000);
  followUpTimer.unref();
  httpServer.on("close", () => clearInterval(followUpTimer));
  httpServer.listen(port, () => {
    logger.info({ port }, "Server listening");
    const stopCycleWorker = startDailyCycleContentWorker(pool);
    httpServer.on("close", stopCycleWorker);
    const stopReportFileDeletionWorker = startReportFileDeletionWorker(pool);
    httpServer.on("close", stopReportFileDeletionWorker);
    if (process.env.TESSERACT_REPORT_READING_ENABLED === "true") {
      const stopOcrWorker = startReportOcrWorker(pool, {
        getDocument: async (id, patientId) => (await storage.getDocuments(patientId)).find((doc) => doc.id === id),
        getPatientDocument: (id) => storage.getPatientDocument(id),
      });
      httpServer.on("close", stopOcrWorker);
    }
  });
}).catch((err) => {
  logger.error({ err }, "Error starting server");
  process.exit(1);
});
