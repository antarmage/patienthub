import type { Express, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { createServer, type Server } from "http";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { storage } from "../storage";
import { registerIcdRoutes, invoiceDiagnoses } from "../icd";
import { registerBillingTemplateRoutes } from "../billing-templates";
import { registerExpenseRoutes } from "../expenses";
import { expenseStore } from "../expense-store";
import { registerStaffAttendanceRoutes } from "../staff-attendance";
import { createAttendancePlanningStore, registerAttendancePlanningRoutes } from "../attendance-planning";
import { createFaceAttendanceStore, registerFaceAttendanceRoutes } from "../face-attendance";
import { createStaffProfileStore, registerStaffProfileRoutes } from "../staff-profile";
import { registerAttendanceInsightsRoutes } from "../attendance-insights";
import { createAttendanceShiftStore, registerAttendanceShiftRoutes } from "../attendance-shifts";
import { clinicDate } from "../../../../lib/db/src/follow-up";
import { readAppointmentRange } from "../appointment-range";
import { registerReceptionAccessRoutes, withVitalsRecorderNames } from "../reception-access";
import { resolveInvoiceDate } from "../../../../lib/db/src/invoice-date";
import { registerReceptionDetailsEditRoutes } from "../reception-details-edit";
import { registerOnlineConsultationRoutes } from "../online-consultations";
import { onlineStore } from "../online-consultation-store";
import { OnlineConsultationError } from "../online-consultation-secrets";
import { buildMedicineSuggestions } from "../medicine-suggestions";
import { checkInIsToday, receptionCompletion, registerClinicalAccess, registrationFields, rescheduledLogistics, type AccessActor } from "../clinical-access";
import { createNutritionAccessStore, registerNutritionAccess } from "../nutrition-access";
import { registerFatSecretRoutes } from "../fatsecret";
import { dietChartDetailsSchema } from "../../../../lib/db/src/diet-chart";
import { knownRateCard, parseRateCardText } from "../referral-rate-cards";
import { synchronizeFollowUpCalls } from "../follow-up-calls";
import { registerReceptionFollowUpRoutes } from "../reception-follow-up";
import { createReceptionReportStore, registerReceptionReportRoutes } from "../reception-reports";
import { registerReportDeletion } from "../report-deletion";
import { createOnboardingLinks, registerOnboardingLinkRoutes } from "../onboarding-links";
import { onboardingLinkStore } from "../onboarding-link-store";
import { registerRecoveryPasscodeLogin } from "../recovery-auth";
import { insertPatientSchema, parseCallDate, prescriptionDueDate } from "@workspace/db";
import { calculateInvoiceQuote } from "../prime-pricing";
import { registerOcrRoutes, registerPrescriptionReadingRoutes, scanClinicalDocument } from "../replit_integrations/ocr";
import { OcrError } from "../replit_integrations/ocr/document";
import { logger } from "../lib/logger";
import { extractReportDate, extractReportRows, registerReportOcrOriginalRoute } from "../report-ocr";
import { registerLocalReportRoutes } from "../local-reports";
import { createLocalReportStore } from "../local-report-store";
import { pool } from "../db";
import { createStaffSessions, registerStaffSessionRenewal } from "../staff-sessions";
import { antenatalFromBody, registerPrescriptionTranscriptionRoutes } from "../prescription-transcriptions";
import { getUncachableGoogleSheetClient } from "../google-sheets";
import { importLabReports, listLabReportFiles, downloadFileAsBuffer } from "../google-drive";
import { ai, AI_AVAILABLE } from "../replit_integrations/image/client";
import { registerPatientContent, buildPregnancyContentFeed } from "../patient-content";
import { registerCycleBodyContent } from "../cycle-body-content";
import { createBasalTemperatureStore, registerBasalTemperature } from "../basal-temperature";
import { whatsapp } from "../whatsapp";
import { isSmtpConfigured, maskEmail, sendEmail, sendOtpEmail, type OtpDeliveryMethod } from "../smtp";
import { checkDeliverableEmail } from "../email-check";
import { hpvClinicStatuses, registerHpvStatusRoute } from "../hpv-protection";
import { registerSurgeryWorkflow } from "../surgery-workflow";
import { createSurgeryStore } from "../surgery-store";
import { registerPregnancyEpisodes } from "../pregnancy-episodes";
import { createDeliveryStore, registerDeliveries } from "../deliveries";
import { createPregnancyMovementStore, registerPregnancyMovements } from "../pregnancy-movements";
import { createPaperWorkStore, registerPaperWork } from "../paper-prescription-work";
import { createPregnancyEpisodeStore } from "../pregnancy-episode-store";
import { createPregnancyFollowUpStore as createPregnancyVisitContextStore, registerPregnancyFollowUpContext } from "../pregnancy-followup-context";
import { pregnancyFollowUpSchema } from "../../../../lib/db/src/pregnancy-followup";
import { readSavedIntake, savedIntakeSchema } from "../../../../lib/db/src/saved-intake";
import { savedIntakeVersion } from "../saved-intake";
import { createPregnancyFollowUpStore, registerPregnancyFollowUps } from "../pregnancy-follow-ups";
import { createPregnancyMedicationReconciliationStore, registerPregnancyMedicationReconciliation } from "../pregnancy-medication-reconciliation";
import { createMenopauseStore, registerMenopauseCare } from "../menopause";
import { createBookingCatalogStore, registerBookingCatalog } from "../booking-catalog";
import { createPatientProgramsStore, registerPatientPrograms } from "../patient-programs";
import { createPatientPeriodStore, registerPatientPeriod } from "../patient-period";
import {
  createRecommendationProductionStore,
  createRecommendationTestingStore,
  registerRecommendationProduction,
  registerRecommendationTesting,
} from "../recommendation-testing";
import { canManageVaccinationSchedules, canUseVaccinationWorkflow } from "../vaccination-access";
import { isSurveyFollowUp, isSurveyOptional, readLabPrescription, sanitizeLabSurvey, surveyKindFor } from "../survey-kind";
import { scorePatient, generateTrimesterChecklist, batchScorePatients } from "../risk-engine";
import { analyseGenome, analyseGenomeFromKey } from "../genome-engine";
import multer from "multer";
import {
  genomeUpload,
  documentUpload,
  uploadBufferToS3,
  getPresignedDownloadUrl,
  isS3Configured,
  readS3ObjectAsBuffer,
  deleteS3Object,
} from "../lib/s3-storage";

function parseId(val: string): number | null {
  const n = parseInt(val);
  return isNaN(n) ? null : n;
}

const defaultInvoiceTemplate = {
  clinicName: "",
  clinicAddress: "",
  clinicPhone: "",
  clinicEmail: "",
  taxRegistration: "",
  logoUrl: null as string | null,
  footerText: "",
  sections: { patientContact: true, taxBreakdown: true, paymentMethod: true, notes: true },
};

const defaultPrimePricingRules = {
  id: 1,
  consultationFee: 600,
  consultationItemIds: [] as number[],
  labDiscountPercent: 20,
  updatedAt: "",
};

async function readPrimePricingRules() {
  return { ...defaultPrimePricingRules, ...(await storage.getPrimePricingRules()) };
}

const invoiceLogoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) cb(null, true);
    else cb(new Error("Upload a JPG, PNG, or WebP logo."));
  },
});

async function presentInvoiceTemplate(template: any) {
  const presented = {
    ...defaultInvoiceTemplate,
    ...template,
    sections: { ...defaultInvoiceTemplate.sections, ...(template?.sections || {}) },
  };
  if (typeof presented.logoUrl === "string" && presented.logoUrl.startsWith("s3:")) {
    try {
      presented.logoUrl = await getPresignedDownloadUrl(presented.logoUrl.slice(3));
    } catch {
      presented.logoUrl = null;
    }
  }
  return presented;
}

async function requireInvoiceTemplateOwner(req: Request, res: Response): Promise<boolean> {
  const userId = await getStaffUserId(req, res);
  if (!userId) return false;
  const user = await storage.getUser(userId);
  if (user?.role !== "owner") {
    res.status(403).json({ error: "Owner access required" });
    return false;
  }
  return true;
}

function withoutCost<T extends { costPrice?: unknown }>(row: T): Omit<T, "costPrice"> {
  const { costPrice: _cost, ...rest } = row;
  return rest;
}

function parseCost(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseProductDiscountPercent(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

// Tracks appointment IDs that have already had a post-visit summary sent
// (prevents duplicate sends if appointment is PATCH'd to "completed" more than once)
const postVisitSummarySentIds = new Set<number>();

// Tracks patients mid-booking-conversation on WhatsApp
// key: patient phone (formatted), value: pending booking context
interface PendingBooking {
  type: "doctor" | "nutritionist" | "blood_test";
  label: string;
  askedAt: number; // timestamp
}
const pendingBookings = new Map<string, PendingBooking>();

// ── Mobile auth tokens ────────────────────────────────────────────────────────
// In-memory store mapping random tokens to patient IDs.
// Tokens are issued at mobile login and must be sent as `Authorization: Bearer <token>`.
const mobileAuthTokens = new Map<string, { patientId: number; expiresAt: number }>();
const MOBILE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function issueMobileToken(patientId: number): string {
  const token = crypto.randomBytes(32).toString("hex");
  mobileAuthTokens.set(token, { patientId, expiresAt: Date.now() + MOBILE_TOKEN_TTL_MS });
  return token;
}

/**
 * Validates the mobile Bearer token. If `expectedPatientId` is given, also checks
 * that the token belongs to that patient (IDOR guard).
 * Returns the bound patientId on success, or sends a 401/403 and returns null.
 */
function getMobilePatientId(req: Request, res: Response, expectedPatientId?: number): number | null {
  const auth = (req.headers["authorization"] ?? "") as string;
  if (!auth.startsWith("Bearer ")) {
    res.status(401).json({ error: "Mobile token required" });
    return null;
  }
  const token = auth.slice(7);
  const entry = mobileAuthTokens.get(token);
  if (!entry) {
    res.status(401).json({ error: "Invalid mobile token" });
    return null;
  }
  if (entry.expiresAt < Date.now()) {
    mobileAuthTokens.delete(token);
    res.status(401).json({ error: "Mobile token expired, please log in again" });
    return null;
  }
  if (expectedPatientId !== undefined && entry.patientId !== expectedPatientId) {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return entry.patientId;
}

// ── Staff (Recover) Auth Tokens ───────────────────────────────────────────────
const staffSessions = createStaffSessions(pool);
const issueStaffToken = staffSessions.issue;
const getStaffUserId = staffSessions.authenticate;

async function getAccessActor(req: Request, res: Response): Promise<AccessActor | null> {
  const auth = req.headers.authorization;
  const legacyToken = req.headers["x-staff-token"];
  if (auth || typeof legacyToken === "string") {
    const token = auth?.startsWith("Bearer ") ? auth.slice(7) : !auth && typeof legacyToken === "string" ? legacyToken : "";
    if (mobileAuthTokens.has(token)) {
      const patientId = getMobilePatientId(req, res);
      return patientId ? { patientId } : null;
    }
    // Keep the legacy appointment header, but apply the same expiration and user-role checks.
    if (!auth && typeof legacyToken === "string") req.headers.authorization = `Bearer ${legacyToken}`;
    const userId = await getStaffUserId(req, res);
    if (!userId) return null;
    const user = await storage.getUser(userId);
    return user ? { userId, role: user.role || "", username: user.username } : null;
  }
  const patientId = (req as Request & { session?: { patientId?: number } }).session?.patientId;
  return typeof patientId === "number" && Number.isSafeInteger(patientId) && patientId > 0 ? { patientId } : null;
}

// ── OTP Store ─────────────────────────────────────────────────────────────────
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds between requests
const OTP_MAX_ATTEMPTS = 5;        // failed verify attempts before invalidation

const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();
// Tracks when each phone last successfully requested an OTP (for cooldown)
const otpCooldown = new Map<string, number>();

function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

async function sendOtp(phone: string, code: string, email?: string | null): Promise<OtpDeliveryMethod> {
  if (email && isSmtpConfigured()) {
    try {
      await sendOtpEmail(email, code);
      return "email";
    } catch (err) {
      console.error("[OTP] SMTP email delivery failed:", err instanceof Error ? err.message : err);
      throw new Error("All configured OTP delivery methods failed", { cause: err });
    }
  }
  if (process.env["NODE_ENV"] !== "production") {
    console.log("------------------------------------------");
    console.log(`🔑 OTP for ${phone}: ${code}`);
    console.log("------------------------------------------");
    return "development";
  }
  throw new Error("No email OTP delivery method is configured for this recipient");
}

function otpDestination(phone: string, email: string | null | undefined, deliveryMethod: OtpDeliveryMethod): string {
  if (deliveryMethod === "email" && email) return maskEmail(email);
  return phone.replace(/(\d{2})\d+(\d{2})$/, "$1****$2");
}

// ── OTP Verification Tickets ───────────────────────────────────────────────
const OTP_TICKET_TTL_MS = 2 * 60 * 1000; // 2 minutes — one-time use only
const otpTickets = new Map<string, { userId: string; expiresAt: number }>();

function issueOtpTicket(userId: string): string {
  const ticket = crypto.randomBytes(32).toString("hex");
  otpTickets.set(ticket, { userId, expiresAt: Date.now() + OTP_TICKET_TTL_MS });
  return ticket;
}

function consumeOtpTicket(ticket: string): string | null {
  const entry = otpTickets.get(ticket);
  if (!entry) return null;
  otpTickets.delete(ticket); // one-time use
  if (entry.expiresAt < Date.now()) return null;
  return entry.userId;
}

/**
 * Returns the number of seconds remaining in the cooldown, or 0 if the phone
 * is allowed to request a new OTP right now.
 */
function otpCooldownRemaining(phone: string): number {
  const key = phone.replace(/\D/g, "");
  const last = otpCooldown.get(key);
  if (!last) return 0;
  const remaining = Math.ceil((last + OTP_COOLDOWN_MS - Date.now()) / 1000);
  return remaining > 0 ? remaining : 0;
}

function storeOtp(phone: string, code: string): void {
  const key = phone.replace(/\D/g, "");
  otpStore.set(key, { code, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 });
}

function clearOtp(phone: string): void {
  otpStore.delete(phone.replace(/\D/g, ""));
}

/** Call this only after OTP delivery succeeds to start the per-phone cooldown. */
function recordOtpSent(phone: string): void {
  const key = phone.replace(/\D/g, "");
  otpCooldown.set(key, Date.now());
}

/**
 * Validates an OTP code for the given phone number.
 * Tracks failed attempts and invalidates the OTP after OTP_MAX_ATTEMPTS failures.
 * Returns "ok" | "invalid" | "expired" | "locked"
 */
function validateOtp(phone: string, code: string): "ok" | "invalid" | "expired" | "locked" {
  const key = phone.replace(/\D/g, "");
  const entry = otpStore.get(key);
  if (!entry) return "invalid";
  if (entry.expiresAt < Date.now()) {
    otpStore.delete(key);
    return "expired";
  }
  if (entry.attempts >= OTP_MAX_ATTEMPTS) {
    otpStore.delete(key);
    return "locked";
  }
  if (entry.code !== String(code)) {
    entry.attempts += 1;
    if (entry.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(key);
      return "locked";
    }
    return "invalid";
  }
  otpStore.delete(key);
  return "ok";
}

// ── AI Audit Log ──────────────────────────────────────────────────────────────
const AUDIT_LOG_PATH = path.join(process.cwd(), "data", "ai_audit_log.jsonl");

function ensureAuditDir() {
  const dir = path.dirname(AUDIT_LOG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function appendAuditLog(entry: { event: string; [key: string]: any }) {
  try {
    ensureAuditDir();
    const line = JSON.stringify({ ...entry, timestamp: new Date().toISOString() }) + "\n";
    fs.appendFileSync(AUDIT_LOG_PATH, line, "utf8");
  } catch (e: any) {
    console.error("[audit-log] Failed to write:", e.message);
  }
}

function readAuditLog(limit = 200): any[] {
  try {
    ensureAuditDir();
    if (!fs.existsSync(AUDIT_LOG_PATH)) return [];
    const lines = fs.readFileSync(AUDIT_LOG_PATH, "utf8")
      .split("\n")
      .filter(Boolean)
      .map(l => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean);
    return lines.slice(-limit).reverse(); // newest first
  } catch {
    return [];
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  registerPatientPrograms(app, createPatientProgramsStore(pool), getAccessActor);
  registerRecommendationTesting(app, createRecommendationTestingStore(pool), getAccessActor);
  registerRecommendationProduction(app, createRecommendationProductionStore(pool), getAccessActor);
  registerNutritionAccess(app, getAccessActor, createNutritionAccessStore(pool));
  registerFatSecretRoutes(app, getAccessActor);
  registerFaceAttendanceRoutes(app, getAccessActor, createFaceAttendanceStore(pool));
  registerStaffProfileRoutes(app, getAccessActor, createStaffProfileStore(pool));
  registerAttendanceShiftRoutes(app, getAccessActor, createAttendanceShiftStore(pool));
  registerAttendancePlanningRoutes(app, getAccessActor, createAttendancePlanningStore(pool));
  registerAttendanceInsightsRoutes(app, getAccessActor, {
    staff: (employeeId, start, end) => storage.getStaffAttendance(employeeId, start, end),
    all: (start, end) => storage.getAttendance(start, end),
    employees: async () => (await storage.getUsers()).filter((user) =>
      ["staff", "receptionist", "nurse", "clinician", "owner", "admin"].includes(user.role || "")
    ).map((user) => ({ id: user.id, name: user.displayName?.trim() || user.username })),
  });
  registerExpenseRoutes(app, async (req, res) => {
    const id = await getStaffUserId(req, res);
    if (!id) return null;
    const user = await storage.getUser(id);
    if (!user) { res.status(403).json({ error: "Staff account not found." }); return null; }
    return { userId: id, role: user.role || "" };
  }, expenseStore);
  registerStaffAttendanceRoutes(app, async (req, res) => {
    const actor = await getAccessActor(req, res);
    if (actor && "patientId" in actor) {
      res.status(403).json({ error: "Receptionist attendance access required." });
      return null;
    }
    return actor;
  }, {
    list: (employeeId, startDate, endDate) => storage.getStaffAttendance(employeeId, startDate, endDate),
    save: (record) => storage.saveStaffAttendance(record),
    withLock: (employeeId, work) => storage.withStaffAttendanceLock(employeeId, work),
  }, async (userId) => {
    const user = await storage.getUser(userId);
    if (!user) throw new Error("Receptionist account not found.");
    return user.displayName?.trim() || user.username;
  });
  const pregnancyVisitStore = createPregnancyVisitContextStore(pool);
  registerPregnancyFollowUpContext(app, {
    store: pregnancyVisitStore, authenticate: getAccessActor,
    clinicalVisible: () => storage.getReceptionClinicalDetailsVisible(),
    patient: (id) => storage.getPatient(id),
    appointment: async (id) => (await storage.getAppointments()).find((row) => row.id === id),
  });
  registerClinicalAccess(app, {
    authenticate: getAccessActor,
    appointmentPatientId: async (id) => (await storage.getAppointments()).find((item) => item.id === id)?.patientId ?? null,
    clinicalDetailsVisible: () => storage.getReceptionClinicalDetailsVisible(),
    onboardingPatientId: (id, token) => createOnboardingLinks(onboardingLinkStore).patient(id, token),
  });
  registerReceptionAccessRoutes(app, {
    authenticate: getAccessActor,
    clinicalDetailsVisible: () => storage.getReceptionClinicalDetailsVisible(),
    saveClinicalDetailsVisible: (visible, userId) => storage.saveReceptionClinicalDetailsVisible(visible, userId),
    getVitals: (id) => storage.getReceptionVitals(id),
    saveVitals: (id, body, userId) => storage.saveReceptionVitals(id, body, userId),
  });
  registerReceptionReportRoutes(app, getAccessActor, createReceptionReportStore(pool));
  registerReportDeletion(app, getAccessActor, pool);
  registerReceptionDetailsEditRoutes(app, {
    authenticate: getAccessActor,
    getPatient: (id) => storage.getPatient(id),
    savePatient: (id, body, actor) => storage.saveReceptionDetailsEdit(id, body, actor),
  });
  const online = registerOnlineConsultationRoutes(app, onlineStore, getAccessActor);
  async function endOnlineMeetingBeforeRevocation(appointmentId: number) {
    const session = await onlineStore.session(appointmentId);
    if (session?.meetingId && !session.meetingEnded) await online.endMeeting(appointmentId);
  }
  registerOnboardingLinkRoutes(app, onboardingLinkStore, getAccessActor);
  registerReceptionFollowUpRoutes(app, {
    authenticate: getAccessActor,
    patients: () => storage.getPatients(),
    appointments: () => storage.getAppointments(),
    visits: () => storage.getAllVisitHistory(),
  });
  registerIcdRoutes(app, async (req, res, clinicianOnly) => {
    if (!clinicianOnly) {
      const actor = await getAccessActor(req, res);
      if (actor && "patientId" in actor && actor.patientId === Number(req.params.id)) return `patient:${actor.patientId}`;
      if (actor && "role" in actor && ["clinician", "owner"].includes(actor.role)) return actor.userId;
      if (actor && "role" in actor && res.locals.receptionClinicalRead === true) return actor.userId;
      if (!res.headersSent) res.status(actor ? 403 : 401).json({ error: "Clinician or own-patient access required" });
      return null;
    }
    const id = await getStaffUserId(req, res);
    if (!id) return null;
    const user = await storage.getUser(id);
    if (!user || (clinicianOnly ? !["clinician", "owner"].includes(user.role || "") : !["staff", "clinician", "owner"].includes(user.role || ""))) {
      res.status(403).json({ error: clinicianOnly ? "Clinician access required" : "Staff access required" });
      return null;
    }
    return id;
  });

  registerPrescriptionTranscriptionRoutes(app, {
    authenticate: getAccessActor,
    patientExists: async (id) => !!(await storage.getPatient(id)),
    getAppointment: async (id) => (await storage.getAppointments()).find((item) => item.id === id),
    listVisits: (patientId) => storage.getVisitHistory(patientId),
    getPatientDocument: (id) => storage.getPatientDocument(id),
    async readStoredFile(doc) {
      if (doc.s3Key) return readS3ObjectAsBuffer(doc.s3Key);
      return doc.fileData ? Buffer.from(doc.fileData.replace(/^data:[^;]+;base64,/, ""), "base64") : null;
    },
    async putOriginalFile(patientId, bytes, mimeType) {
      if (!isS3Configured()) return { fileData: bytes.toString("base64"), s3Key: null };
      const extension = mimeType === "application/pdf" ? "pdf" : mimeType.split("/")[1];
      const key = `documents/${patientId}/paper-prescription-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${extension}`;
      return { fileData: null, s3Key: await uploadBufferToS3(key, bytes, mimeType) };
    },
    async discardOriginalFile(stored) {
      if (stored.s3Key) await deleteS3Object(stored.s3Key);
    },
    transaction: (work) => storage.prescriptionTranscriptionTransaction(work),
    parseCallDate,
    prescriptionDueDate,
  });
  registerPaperWork(app, createPaperWorkStore(pool), getAccessActor);

  registerBillingTemplateRoutes(app, async (req, res) => {
    const id = await getStaffUserId(req, res);
    if (!id) return null;
    const user = await storage.getUser(id);
    if (!user || user.role !== "staff") {
      res.status(403).json({ error: "Receptionist staff access required" });
      return null;
    }
    return id;
  });

  // Mobile app: request OTP — prefers WhatsApp and falls back to registered email via SMTP
  app.post("/api/mobile/auth/request", async (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: "phone required" });
    const normalized = String(phone).replace(/\D/g, "");
    if (normalized.length < 7) return res.status(400).json({ error: "Invalid phone number" });
    const cooldown = otpCooldownRemaining(normalized);
    if (cooldown > 0) {
      return res.status(429).json({ error: `Too many attempts, please wait ${cooldown} second${cooldown !== 1 ? "s" : ""} before requesting a new code.` });
    }
    const allPatients = await storage.getPatients();
    const patient = allPatients.find(p => {
      if (!p.phone) return false;
      const stored = p.phone.replace(/\D/g, "");
      if (stored.length < 7) return false;
      const cmp = Math.min(normalized.length, stored.length, 10);
      return normalized.slice(-cmp) === stored.slice(-cmp);
    });
    if (!patient) return res.status(404).json({ error: "No patient found for this phone number" });
    const code = generateOtp();
    storeOtp(normalized, code);
    try {
      const deliveryMethod = await sendOtp(phone, code, patient.email);
      recordOtpSent(normalized);
      res.json({ success: true, message: "Verification code sent", deliveryMethod, destination: otpDestination(phone, patient.email, deliveryMethod) });
      return;
    } catch (err: unknown) {
      clearOtp(normalized);
      console.error("[OTP] Failed to send:", err instanceof Error ? err.message : err);
      return res.status(503).json({ error: "Failed to send verification code. Please try again." });
    }
  });

  // Mobile app: verify OTP and issue mobile token
  app.post("/api/mobile/auth/login", async (req, res) => {
    const { phone, otp } = req.body;
    if (!phone) return res.status(400).json({ error: "phone required" });
    if (!otp) return res.status(400).json({ error: "otp required" });
    const normalized = String(phone).replace(/\D/g, "");
    if (normalized.length < 7) return res.status(400).json({ error: "Invalid phone number" });
    const otpResult = validateOtp(normalized, String(otp));
    if (otpResult === "locked") {
      return res.status(429).json({ error: "Too many failed attempts. Your code has been invalidated — please request a new one." });
    }
    if (otpResult !== "ok") {
      return res.status(401).json({ error: "Invalid or expired verification code" });
    }
    const allPatients = await storage.getPatients();
    const patient = allPatients.find(p => {
      if (!p.phone) return false;
      const stored = p.phone.replace(/\D/g, "");
      if (stored.length < 7) return false;
      const cmp = Math.min(normalized.length, stored.length, 10);
      return normalized.slice(-cmp) === stored.slice(-cmp);
    });
    if (!patient) return res.status(404).json({ error: "No patient found for this phone number" });
    const mobileToken = issueMobileToken(patient.id);
    res.json({ patient, mobileToken });
  });

  // Staff OTP request — validates credentials then delivers OTP to registered phone or email
  app.post("/api/staff/otp/request", async (req, res) => {
    const { identifier, username, passcode, pin } = req.body as {
      identifier?: string; username?: string; passcode?: string; pin?: string;
    };
    const id = (identifier ?? username ?? "").trim();
    const secret = (pin ?? passcode ?? "").trim();
    if (!id || !secret) {
      return res.status(400).json({ error: "identifier and passcode required" });
    }
    const userByPin = await storage.getUserByPasscode(secret);
    let user = userByPin && (userByPin.username === id || userByPin.phone === id) ? userByPin : undefined;
    if (!user) {
      const userByPhone = await storage.getUserByPhone(id);
      if (userByPhone?.password === secret) user = userByPhone;
    }
    if (!user) {
      const userByUsername = await storage.getUserByUsername(id);
      if (userByUsername?.password === secret) user = userByUsername;
    }
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const phone = user.phone;
    if (!phone) {
      return res.status(400).json({ error: "No phone number registered for this account. Contact your admin." });
    }
    const cooldown = otpCooldownRemaining(phone);
    if (cooldown > 0) {
      return res.status(429).json({ error: `Too many attempts, please wait ${cooldown} second${cooldown !== 1 ? "s" : ""} before requesting a new code.` });
    }
    const code = generateOtp();
    storeOtp(phone, code);
    try {
      const deliveryMethod = await sendOtp(phone, code, user.email);
      recordOtpSent(phone);
      const masked = otpDestination(phone, user.email, deliveryMethod);
      res.json({ success: true, message: "OTP sent", phone: masked, deliveryMethod });
      return;
    } catch (err: unknown) {
      clearOtp(phone);
      console.error("[OTP] Failed to send staff OTP:", err instanceof Error ? err.message : err);
      return res.status(503).json({ error: "Failed to send verification code. Please try again." });
    }
  });

  // Staff OTP verify — validates OTP and returns a short-lived one-time ticket
  // The ticket can be passed to /api/desk/auth or /api/postop/auth/login instead of OTP
  app.post("/api/staff/otp/verify", async (req, res) => {
    const { identifier, username, passcode, pin, otp } = req.body as {
      identifier?: string; username?: string; passcode?: string; pin?: string; otp?: string;
    };
    const id = (identifier ?? username ?? "").trim();
    const secret = (pin ?? passcode ?? "").trim();
    if (!id || !secret) {
      return res.status(400).json({ error: "identifier and passcode required" });
    }
    if (!otp) return res.status(400).json({ error: "otp required" });
    const userByPin = await storage.getUserByPasscode(secret);
    let user = userByPin && (userByPin.username === id || userByPin.phone === id) ? userByPin : undefined;
    if (!user) {
      const userByPhone = await storage.getUserByPhone(id);
      if (userByPhone?.password === secret) user = userByPhone;
    }
    if (!user) {
      const userByUsername = await storage.getUserByUsername(id);
      if (userByUsername?.password === secret) user = userByUsername;
    }
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const phone = user.phone;
    if (!phone) return res.status(401).json({ error: "Invalid or expired verification code" });
    const staffOtpResult = validateOtp(phone, String(otp));
    if (staffOtpResult === "locked") {
      return res.status(429).json({ error: "Too many failed attempts. Your code has been invalidated — please request a new one." });
    }
    if (staffOtpResult !== "ok") {
      return res.status(401).json({ error: "Invalid or expired verification code" });
    }
    const ticket = issueOtpTicket(user.id);
    res.json({ ticket });
  });

  // Patient OTP request for Saivie web portal
  app.post("/api/auth/patient-otp/request", async (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: "Phone number is required" });
    const normalizedPhone = phone.replace(/[\s\-\(\)]/g, "").replace(/^\+91/, "").slice(-10);
    if (normalizedPhone.length !== 10 || !/^\d{10}$/.test(normalizedPhone)) {
      return res.status(400).json({ error: "Please enter a valid 10-digit phone number" });
    }
    const cooldown = otpCooldownRemaining(normalizedPhone);
    if (cooldown > 0) {
      return res.status(429).json({ error: `Too many attempts, please wait ${cooldown} second${cooldown !== 1 ? "s" : ""} before requesting a new code.` });
    }
    const allPatients = await storage.getPatients();
    const patient = allPatients.find((p: any) => {
      if (!p.phone) return false;
      const pPhone = p.phone.replace(/[\s\-\(\)]/g, "").replace(/^\+91/, "").slice(-10);
      return pPhone === normalizedPhone;
    });
    if (!patient) {
      return res.status(404).json({ error: "No patient found with this phone number. Please contact the clinic." });
    }
    const code = generateOtp();
    storeOtp(normalizedPhone, code);
    try {
      const deliveryMethod = await sendOtp(patient.phone || phone, code, patient.email);
      recordOtpSent(normalizedPhone);
      res.json({ success: true, message: "Verification code sent", deliveryMethod, destination: otpDestination(patient.phone || phone, patient.email, deliveryMethod) });
      return;
    } catch (err: unknown) {
      clearOtp(normalizedPhone);
      console.error("[OTP] Failed to send patient OTP:", err instanceof Error ? err.message : err);
      return res.status(503).json({ error: "Failed to send verification code. Please try again." });
    }
  });

  // ── Mobile self-tracking routes ────────────────────────────────────────────
  // All patient-specific routes require a Bearer token issued by /api/mobile/auth/login.
  // getMobilePatientId validates the token and (when expectedPatientId is given) guards
  // against IDOR — a token for patient A cannot access patient B's data.

  app.get("/api/mobile/providers", async (_req, res) => {
    const providers = await storage.getProviders();
    res.json(providers);
  });

  app.get("/api/mobile/patients/:id/water-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const date = req.query.date as string | undefined;
    const logs = await storage.getWaterLogs(id, date);
    res.json(logs);
  });

  app.post("/api/mobile/patients/:id/water-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const { amountMl, date } = req.body;
    if (!amountMl || !date) return res.status(400).json({ error: "amountMl and date required" });
    const ml = parseInt(amountMl);
    if (isNaN(ml) || ml < 1 || ml > 5000) return res.status(400).json({ error: "amountMl must be 1-5000" });
    try {
      const log = await storage.addWaterLog({ patientId: id, amountMl: ml, date, loggedAt: new Date().toISOString() });
      res.status(201).json(log);
    } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
  });

  app.get("/api/mobile/patients/:id/weight-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const logs = await storage.getWeightLogs(id);
    res.json(logs);
  });

  app.post("/api/mobile/patients/:id/weight-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const { weight, unit, date, week } = req.body;
    if (weight == null || isNaN(Number(weight))) return res.status(400).json({ error: "weight is required" });
    if (!date) return res.status(400).json({ error: "date is required" });
    try {
      const log = await storage.addWeightLog({
        patientId: id,
        weight: parseFloat(weight),
        unit: unit || "kg",
        date,
        week: week != null ? parseInt(week) : undefined,
        loggedAt: new Date().toISOString(),
      });
      res.status(201).json(log);
    } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
  });

  app.get("/api/mobile/patients/:id/bp-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const logs = await storage.getBpLogs(id);
    res.json(logs);
  });

  app.post("/api/mobile/patients/:id/bp-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const { systolic, diastolic, pulse, date } = req.body;
    if (systolic == null || isNaN(Number(systolic))) return res.status(400).json({ error: "systolic is required" });
    if (diastolic == null || isNaN(Number(diastolic))) return res.status(400).json({ error: "diastolic is required" });
    if (!date) return res.status(400).json({ error: "date is required" });
    try {
      const log = await storage.addBpLog({
        patientId: id,
        systolic: parseInt(systolic),
        diastolic: parseInt(diastolic),
        pulse: pulse != null ? parseInt(pulse) : undefined,
        date,
        loggedAt: new Date().toISOString(),
      });
      res.status(201).json(log);
    } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
  });

  app.get("/api/mobile/patients/:id/pregnancy-metrics", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const metrics = await storage.getPregnancyMetrics(id);
    res.json(metrics);
  });

  app.post("/api/mobile/patients/:id/pregnancy-metrics", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const { week, weight, systolic, diastolic } = req.body;
    if (week == null || isNaN(Number(week))) return res.status(400).json({ error: "week is required" });
    try {
      const metric = await storage.createPregnancyMetric({
        patientId: id,
        week: parseInt(week),
        weight: weight != null ? parseFloat(weight) : undefined,
        systolic: systolic != null ? parseInt(systolic) : undefined,
        diastolic: diastolic != null ? parseInt(diastolic) : undefined,
        enteredBy: "patient",
      });
      res.status(201).json(metric);
    } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
  });

  app.get("/api/mobile/patients/:id/medications", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const meds = await storage.getMedications(id);
    res.json(meds);
  });

  app.post("/api/mobile/patients/:id/medications", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const { name, dose, frequency, startDate, endDate, notes } = req.body;
    if (!name) return res.status(400).json({ error: "name required" });
    try {
      const med = await storage.createMedication({ patientId: id, name, dose, frequency, startDate, endDate, notes, status: "active" });
      res.status(201).json(med);
    } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
  });

  app.delete("/api/mobile/medications/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;
    const patientMeds = await storage.getMedications(patientId);
    if (!patientMeds.some(m => m.id === id)) return res.status(403).json({ error: "Forbidden" });
    const deleted = await storage.deleteMedication(id);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  });

  app.get("/api/mobile/patients/:id/medication-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const date = req.query.date as string | undefined;
    const logs = await storage.getMedicationLogs(id, date);
    res.json(logs);
  });

  app.post("/api/mobile/patients/:id/medication-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const { medicationId, takenDate } = req.body;
    if (!medicationId || !takenDate) return res.status(400).json({ error: "medicationId and takenDate required" });
    const mid = parseInt(medicationId);
    const patientMeds = await storage.getMedications(id);
    if (!patientMeds.some(m => m.id === mid)) return res.status(403).json({ error: "Medication not found for this patient" });
    try {
      const log = await storage.addMedicationLog({ patientId: id, medicationId: mid, takenDate, takenAt: new Date().toISOString() });
      res.status(201).json(log);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      if (msg.includes("unique")) return res.status(409).json({ error: "Already marked taken for this date" });
      res.status(400).json({ error: msg });
    }
  });

  app.get("/api/mobile/patients/:id/appointments", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const appts = await storage.getAppointmentsByPatient(id);
    res.json(appts);
  });

  app.post("/api/mobile/appointments", async (req, res) => {
    const { patientId, date, time, type, status } = req.body;
    if (!patientId || !date) return res.status(400).json({ error: "patientId and date required" });
    const pid = parseInt(String(patientId));
    if (!getMobilePatientId(req, res, pid)) return;
    try {
      const appt = await storage.createAppointment({
        patientId: pid,
        date: String(date),
        time: String(time || "10:00"),
        type: String(type || "Consultation"),
        status: String(status || "Pending"),
      });
      res.status(201).json(appt);
    } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
  });

  app.delete("/api/mobile/appointments/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;
    const appts = await storage.getAppointmentsByPatient(patientId);
    if (!appts.some(a => a.id === id)) return res.status(403).json({ error: "Forbidden" });
    await endOnlineMeetingBeforeRevocation(id);
    const updated = await storage.updateAppointment(id, { status: "cancelled" });
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  });

  app.get("/api/mobile/patients/:id/documents", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!getMobilePatientId(req, res, id)) return;
    const docs = await storage.getPatientDocuments(id);
    res.json(docs.map(d => ({ ...d, fileData: undefined })));
  });

  // POST /api/mobile/patients/:id/documents
  // Supports two upload modes:
  //   1. multipart/form-data (field: "file") — streamed to S3 via documentUpload() when configured
  //   2. application/json with base64 "fileData" — dev / legacy clients
  app.post(
    "/api/mobile/patients/:id/documents",
    // ── Step 1: Auth first, then route to the right upload middleware ─────────
    (req: Request, res: Response, next) => {
      const idRaw = req.params.id;
      const id = parseId(Array.isArray(idRaw) ? idRaw[0] : idRaw);
      if (!id) { res.status(400).json({ error: "Invalid ID" }); return; }
      if (!getMobilePatientId(req, res, id)) return;

      const ct = req.headers["content-type"] ?? "";
      if (isS3Configured() && ct.includes("multipart/form-data")) {
        documentUpload(id).single("file")(req, res, next);
      } else {
        next();
      }
    },
    // ── Step 2: Create document record ───────────────────────────────────────
    async (req: Request, res: Response) => {
      const idRaw2 = req.params.id;
      const id = parseId(Array.isArray(idRaw2) ? idRaw2[0] : idRaw2);
      if (!id) { res.status(400).json({ error: "Invalid ID" }); return; }

      // Multipart → S3 streaming path: req.file is populated by multer-s3
      const s3File = req.file as (Express.Multer.File & { key?: string }) | undefined;
      if (s3File?.key) {
        try {
          const doc = await storage.createPatientDocument({
            patientId: id,
            fileName: s3File.originalname ?? s3File.fieldname,
            s3Key: s3File.key,
            mimeType: s3File.mimetype,
            uploadedAt: new Date().toISOString(),
          });
          res.status(201).json({ ...doc, fileData: undefined });
        } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
        return;
      }

      // JSON / base64 path — dev or clients that don't send multipart
      const { fileName, fileData, mimeType, docType, label } = req.body;
      if (!fileName) { res.status(400).json({ error: "fileName required" }); return; }
      const allowedMime = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (mimeType && !allowedMime.includes(mimeType)) { res.status(400).json({ error: "Unsupported file type" }); return; }
      if (fileData) {
        const sizeBytes = Math.ceil((fileData.length * 3) / 4);
        if (sizeBytes > 5 * 1024 * 1024) { res.status(400).json({ error: "File exceeds 5 MB limit" }); return; }
      }
      try {
        let s3Key: string | undefined;
        let storedFileData: string | undefined = fileData;
        if (fileData && isS3Configured()) {
          const ext = fileName.includes(".") ? fileName.slice(fileName.lastIndexOf(".")) : ".bin";
          const key = `documents/${id}/${Date.now()}${ext}`;
          const buffer = Buffer.from(fileData, "base64");
          await uploadBufferToS3(key, buffer, mimeType ?? "application/octet-stream");
          s3Key = key;
          storedFileData = undefined;
        }
        const doc = await storage.createPatientDocument({
          patientId: id, fileName, fileData: storedFileData, s3Key, mimeType, docType, label,
          uploadedAt: new Date().toISOString(),
        });
        res.status(201).json({ ...doc, fileData: undefined });
      } catch (err: unknown) { res.status(400).json({ error: err instanceof Error ? err.message : "An error occurred" }); }
    },
  );

  app.delete("/api/mobile/patient-documents/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;
    const docs = await storage.getPatientDocuments(patientId);
    if (!docs.some(d => d.id === id)) return res.status(403).json({ error: "Forbidden" });
    const deleted = await storage.deletePatientDocument(id);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  });

  app.post("/api/mobile/ai-chat", async (req, res) => {
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;
    const { message, weekNumber, trimester } = req.body as {
      message?: string;
      weekNumber?: number;
      trimester?: number;
    };
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return res.status(400).json({ error: "message is required" });
    }
    if (message.length > 500) {
      return res.status(400).json({ error: "message must be 500 characters or fewer" });
    }
    const week = typeof weekNumber === "number" ? weekNumber : null;
    const tri = typeof trimester === "number" ? trimester : null;
    const trimesterLabel = tri === 1 ? "First" : tri === 2 ? "Second" : tri === 3 ? "Third" : null;
    const contextLine = week
      ? `The patient is currently at week ${week} of her pregnancy${trimesterLabel ? ` (${trimesterLabel} Trimester)` : ""}.`
      : "The patient's pregnancy week is unknown.";

    const systemPrompt = [
      "You are Maya, a warm and knowledgeable AI pregnancy assistant for the Saivie maternal health platform.",
      contextLine,
      "Your role is to provide supportive, evidence-based information about pregnancy, symptoms, nutrition, baby development, and general wellbeing.",
      "Always tailor your answer to the patient's current week and trimester when relevant.",
      "Keep responses concise (2–4 short paragraphs or bullet points), friendly, and reassuring.",
      "Never diagnose or prescribe. Always end with a reminder to consult her Saivie clinician for any medical concerns.",
      "Do not repeat the disclaimer if the patient explicitly acknowledges it.",
    ].join(" ");

    if (!AI_AVAILABLE) return res.status(503).json({ error: "AI features not available in this environment" });
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [{ text: message.trim() }],
          },
        ],
        config: {
          systemInstruction: systemPrompt,
        },
      });
      const reply = response.candidates?.[0]?.content?.parts?.[0]?.text ?? "I'm sorry, I couldn't generate a response right now.";
      res.json({ reply });
    } catch (err) {
      req.log?.error({ err }, "ai-chat error");
      res.status(503).json({ error: "AI assistant is temporarily unavailable. Please try again." });
    }
  });

  // ── End mobile routes ─────────────────────────────────────────────────────

  // ── Kiosk routes (patient self-service terminal) ──────────────────────────
  // The kiosk is a physically-restricted in-clinic device.  We protect it
  // with two lightweight controls:
  //   1. IP-based rate limiting on the phone lookup (max 10 req/min per IP)
  //      to prevent brute-force enumeration of patient phone numbers.
  //   2. Short-lived kiosk session tokens: lookup returns a token bound to
  //      the patient + their today's appointment IDs.  Check-in and status
  //      polling require that token in X-Kiosk-Session, preventing arbitrary
  //      appointment manipulation or enumeration by appointment ID.

  // In-memory kiosk session store (30-min TTL)
  const KIOSK_SESSION_TTL_MS = 30 * 60 * 1000;
  const kioskSessions = new Map<string, {
    patientId: number;
    appointmentIds: Set<number>;
    expiresAt: number;
  }>();

  function issueKioskSession(patientId: number, appointmentIds: number[]): string {
    const token = crypto.randomBytes(24).toString("hex");
    kioskSessions.set(token, {
      patientId,
      appointmentIds: new Set(appointmentIds),
      expiresAt: Date.now() + KIOSK_SESSION_TTL_MS,
    });
    return token;
  }

  function validateKioskSession(req: Request, res: Response, appointmentId?: number): { patientId: number } | null {
    const token = (req.headers["x-kiosk-session"] ?? "") as string;
    if (!token) {
      res.status(401).json({ error: "Kiosk session required" });
      return null;
    }
    const session = kioskSessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      kioskSessions.delete(token);
      res.status(401).json({ error: "Kiosk session expired — please look up your phone number again" });
      return null;
    }
    if (appointmentId !== undefined && !session.appointmentIds.has(appointmentId)) {
      res.status(403).json({ error: "Appointment not in your session" });
      return null;
    }
    return { patientId: session.patientId };
  }

  // Simple IP rate limiter for phone lookup (max 10 req/min per IP)
  const kioskLookupRateMap = new Map<string, { count: number; resetAt: number }>();
  function kioskLookupRateLimit(req: Request, res: Response): boolean {
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const now = Date.now();
    const entry = kioskLookupRateMap.get(ip);
    if (!entry || entry.resetAt < now) {
      kioskLookupRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (entry.count >= 10) {
      res.status(429).json({ error: "Too many requests. Please try again in a moment." });
      return false;
    }
    entry.count += 1;
    return true;
  }

  // POST /api/kiosk/lookup — phone → patient + today's appointments + session token
  app.post("/api/kiosk/lookup", async (req, res) => {
    if (!kioskLookupRateLimit(req, res)) return;

    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: "phone required" });
    const normalized = String(phone).replace(/\D/g, "");
    if (normalized.length < 7) return res.status(400).json({ error: "Invalid phone number" });

    const allPatients = await storage.getPatients();
    const patient = allPatients.find(p => {
      if (!p.phone) return false;
      const stored = p.phone.replace(/\D/g, "");
      if (stored.length < 7) return false;
      const cmp = Math.min(normalized.length, stored.length, 10);
      return normalized.slice(-cmp) === stored.slice(-cmp);
    });
    // Only reveal patient identity after confirming a same-day appointment exists.
    // A generic 404 is returned for both "unknown phone" and "no appointment today"
    // to avoid confirming whether a phone number is registered in the system.
    if (!patient) {
      return res.status(404).json({ error: "No appointment found for today. Please speak to a staff member." });
    }

    const today = new Date().toISOString().split("T")[0];
    const todayAppts = await storage.getAppointmentsByDate(today);
    const patientAppts = todayAppts.filter(a => a.patientId === patient.id);

    if (patientAppts.length === 0) {
      // Do not confirm the patient exists or return their name/id
      return res.status(404).json({ error: "No appointment found for today. Please speak to a staff member." });
    }

    const providers = await storage.getProviders();
    const appointments = patientAppts.map(a => ({
      id: a.id,
      date: a.date,
      time: a.time,
      type: a.type,
      status: a.status,
      checkedInAt: a.checkedInAt,
      providerName: providers.find(pr => pr.id === a.providerId)?.name ?? "Your Doctor",
    }));

    const sessionToken = issueKioskSession(patient.id, patientAppts.map(a => a.id));
    res.json({
      patient: { id: patient.id, name: patient.name },
      appointments,
      sessionToken,
    });
  });

  // POST /api/kiosk/checkin/:id — check in an appointment (session-gated)
  app.post("/api/kiosk/checkin/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!validateKioskSession(req, res, id)) return;
    const now = new Date().toISOString();
    const updated = await storage.updateAppointment(id, { checkedInAt: now, status: "checked-in" });
    if (!updated) return res.status(404).json({ error: "Appointment not found" });
    res.json(updated);
  });

  // POST /api/kiosk/intake/:id — save pre-visit intake form (session-gated)
  app.post("/api/kiosk/intake/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!validateKioskSession(req, res, id)) return;
    const { chiefComplaint, currentMeds, allergies, newSymptoms } = req.body as Record<string, string | undefined>;
    const notesText = [
      chiefComplaint ? `Chief complaint: ${chiefComplaint}` : "",
      currentMeds ? `Current medications: ${currentMeds}` : "",
      allergies ? `Allergies: ${allergies}` : "",
      newSymptoms ? `New symptoms: ${newSymptoms}` : "",
    ].filter(Boolean).join("\n");
    const updated = await storage.updateAppointment(id, {
      chiefComplaint: chiefComplaint || undefined,
      notes: notesText || undefined,
    });
    if (!updated) return res.status(404).json({ error: "Appointment not found" });
    res.json({ ok: true });
  });

  // GET /api/kiosk/appointment/:id — poll live appointment status (session-gated)
  app.get("/api/kiosk/appointment/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!validateKioskSession(req, res, id)) return;
    const appts = await storage.getAppointments();
    const appt = appts.find(a => a.id === id);
    if (!appt) return res.status(404).json({ error: "Appointment not found" });
    res.json({
      id: appt.id,
      status: appt.status,
      checkedInAt: appt.checkedInAt,
      seenAt: appt.seenAt,
      completedAt: appt.completedAt,
    });
  });

  // ── End kiosk routes ──────────────────────────────────────────────────────

  app.get("/api/patients", async (req, res) => {
    const providerId = req.query.providerId ? parseInt(req.query.providerId as string) : undefined;
    if (providerId) {
      const allAppointments = await storage.getAppointments();
      const patientIds = Array.from(new Set(allAppointments.filter(a => a.providerId === providerId).map(a => a.patientId).filter(Boolean)));
      const allPatients = await storage.getPatients();
      const filtered = allPatients.filter(p => patientIds.includes(p.id));
      res.json(filtered);
    } else {
      const patients = await storage.getPatients();
      res.json(patients);
    }
  });

  app.get("/api/patients/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid patient ID" });
    const patient = await storage.getPatient(id);
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    res.json(patient);
  });

  app.post("/api/patients", async (req, res) => {
    if (!req.body.name) return res.status(400).json({ error: "Patient name is required" });
    const patient = await storage.createPatient(req.body);

    // Send welcome WhatsApp to new patient
    if (patient.phone) {
      try {
        await whatsapp.sendWelcomeMessage(patient.phone, patient.name);
      } catch (err) {
        console.error("Failed to send welcome WhatsApp:", err);
      }
    }

    // Auto-score new patient
    scorePatient(patient.id).catch(() => {});
    // Auto-generate trimester checklist if LMP is set (pregnancy patient)
    if (patient.lmp) {
      generateTrimesterChecklist(patient.id).catch(() => {});
    }

    res.status(201).json(patient);
  });

  app.patch("/api/patients/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid patient ID" });
    const updated = await storage.updatePatient(id, req.body);
    if (!updated) return res.status(404).json({ error: "Patient not found" });
    // Re-score if clinically relevant fields changed
    const clinicalFields = ['lmp', 'bp', 'hb', 'weight', 'condition', 'type'];
    if (clinicalFields.some(f => req.body[f] !== undefined)) {
      scorePatient(id).catch(() => {});
    }
    // Regenerate trimester checklist if LMP changed
    if (req.body.lmp) {
      generateTrimesterChecklist(id).catch(() => {});
    }
    res.json(updated);
  });

  const conceptionMethods = ["", "Spontaneous / natural conception", "Ovulation induction / timed intercourse", "IUI", "IVF / ICSI", "Other", "Not known / not recorded"];
  app.patch("/api/patients/:id/conception", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid patient ID" });
    const { conceptionMethod, conceptionDetails, lmp, appointmentId } = req.body;
    if (!conceptionMethods.includes(conceptionMethod) || typeof conceptionDetails !== "string" || conceptionDetails.length > 2000 ||
      !(lmp === null || typeof lmp === "string") || !(appointmentId === null || Number.isInteger(appointmentId) && appointmentId > 0)) {
      return res.status(400).json({ error: "Invalid conception history" });
    }
    const patient = await storage.getPatient(id);
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    if ((patient.lmp || null) !== lmp) return res.status(409).json({ error: "Pregnancy dates changed. Reload before saving conception history." });
    if (appointmentId !== null) {
      const appointment = await storage.getAppointments().then((all) => all.find((item) => item.id === appointmentId));
      if (!appointment || appointment.patientId !== id) return res.status(400).json({ error: "Appointment does not belong to this patient" });
    }
    const history = patient.history && typeof patient.history === "object" && !Array.isArray(patient.history) ? patient.history : {};
    const updated = await storage.updatePatient(id, { history: {
      ...history,
      conception: { conceptionMethod, conceptionDetails: conceptionDetails.trim(), lmp, appointmentId, source: "Clinician", recordedAt: new Date().toISOString() },
    } });
    res.json(updated);
  });

  app.get("/api/providers", async (_req, res) => {
    const providers = await storage.getProviders();
    res.json(providers);
  });

  app.post("/api/providers", async (req, res) => {
    const provider = await storage.createProvider(req.body);
    res.status(201).json(provider);
  });

  app.patch("/api/providers/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateProvider(id, req.body);
    if (!updated) return res.status(404).json({ error: "Provider not found" });
    res.json(updated);
  });

  app.get("/api/services", async (_req, res) => {
    const services = await storage.getServices();
    res.json(services);
  });

  app.post("/api/services", async (req, res) => {
    const service = await storage.createService(req.body);
    res.status(201).json(service);
  });

  app.get("/api/appointments", async (req, res) => {
    const { date, providerId, from, to } = req.query;
    // patientId must NOT come from the URL query string (CodeQL js/sensitive-get-query).
    // Derive it from the authenticated session, or from the X-Patient-Id header for
    // staff requests. The URL query param is intentionally not supported.
    const sid = res.locals.accessPatientId ?? (res.locals.accessRole ? null : sessionPatientId(req));
    const isStaff = !!res.locals.accessRole;
    const headerPid = parseId((req.headers["x-patient-id"] as string) ?? "");
    const filterPatientId: number | null = sid ?? headerPid ?? null;

    let appts;
    if (from !== undefined || to !== undefined) {
      const range = readAppointmentRange(from, to);
      if (!range || date !== undefined) return res.status(400).json({ error: "Use valid appointment dates (YYYY-MM-DD), with from on or before to." });
      appts = await storage.getAppointmentsByRange(range.from, range.to);
      if (filterPatientId) appts = appts.filter(a => a.patientId === filterPatientId);
    } else if (date) {
      appts = await storage.getAppointmentsByDate(date as string);
    } else if (filterPatientId) {
      appts = await storage.getAppointmentsByPatient(filterPatientId);
    } else {
      if (!isStaff) return res.status(403).json({ error: "Authentication required" });
      appts = await storage.getAppointments();
    }
    if (filterPatientId) appts = appts.filter(a => a.patientId === filterPatientId);
    if (providerId) {
      appts = appts.filter(a => a.providerId === parseInt(providerId as string));
    }
    const surveyRows = appts.length ? await pregnancyVisitStore.surveyStatuses(appts.map((appointment) => appointment.id)) : [];
    const surveys = new Map(surveyRows.map((row) => [row.id, row.completed]));
    const historyByPatient = new Map<number, Promise<Awaited<ReturnType<typeof storage.getAppointmentsByPatient>>>>();
    for (const appointment of appts) {
      if (appointment.patientId && isSurveyFollowUp(appointment) && !historyByPatient.has(appointment.patientId)) {
        historyByPatient.set(appointment.patientId, storage.getAppointmentsByPatient(appointment.patientId));
      }
    }
    res.json(await Promise.all(appts.map(async (appointment) => {
      const session = sid === appointment.patientId && appointment.visitMode === "telemedicine"
        ? await onlineStore.session(appointment.id)
        : undefined;
      return {
        ...appointment,
        surveyOptional: appointment.patientId && historyByPatient.has(appointment.patientId)
          ? isSurveyOptional(appointment, await historyByPatient.get(appointment.patientId)!) : false,
        telemedicineLink: appointment.visitMode === "telemedicine" ? null : appointment.telemedicineLink,
        ...(session && !session.revoked ? { patientConsultationUrl: online.shareUrl(session) } : {}),
        surveyCompleted: surveys.get(appointment.id) ?? false,
      };
    })));
  });

  app.post("/api/appointments", async (req, res) => {
    const { suppressNotification, ...body } = req.body ?? {};

    let appt;
    let surveyOptional = false;
    try {
      if (body.telemedicineLink != null) return res.status(400).json({ error: "Meeting links are generated by the server." });
      if (body.patientId && isSurveyFollowUp(body)) {
        surveyOptional = isSurveyOptional(body, await storage.getAppointmentsByPatient(body.patientId));
      }
      appt = body.visitMode === "telemedicine" ? await online.createBooking(body) : await storage.createAppointment(body);
    } catch (error) {
      if (!(error instanceof OnlineConsultationError)) console.error("[appointment-booking] Creation failed:", error instanceof Error ? error.name : "Unknown error");
      return res.status(error instanceof OnlineConsultationError ? error.status : body.visitMode === "telemedicine" ? 502 : 500).json({ error: error instanceof OnlineConsultationError ? error.message : body.visitMode === "telemedicine" ? "Could not create the online appointment. Check AWS Chime configuration and retry." : "Could not create the appointment. Please retry." });
    }
    const session = appt.visitMode === "telemedicine" ? await onlineStore.session(appt.id) : undefined;
    const patientConsultationUrl = session ? online.shareUrl(session) : null;
    let notificationStatus = "not-sent";

    // A completed visit, including one created from a paper prescription, should not text the patient.
    if (!suppressNotification && body.status !== "completed" && appt.patientId) {
      const patient = await storage.getPatient(appt.patientId);
      if (patient?.phone && (!patientConsultationUrl || whatsapp.isConfigured)) {
        try {
          await whatsapp.sendAppointmentConfirmation(
            patient.phone,
            patient.name,
            appt.date,
            appt.time,
            appt.visitMode || "in-clinic",
            patientConsultationUrl || appt.telemedicineLink
          );
          notificationStatus = "sent";
        } catch (err) {
          console.error("Failed to send WhatsApp confirmation:", err instanceof Error ? err.name : "Unknown error");
          notificationStatus = "failed";
        }
      }
    }

    res.status(201).json({ ...appt, surveyOptional, patientConsultationUrl, notificationStatus });
  });

  // Create or reuse the meeting and private patient page.
  app.post("/api/appointments/:id/telemedicine", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid ID" });
    let result;
    try {
      result = await online.ensureSession(id);
    } catch (error) {
      if (!(error instanceof OnlineConsultationError)) console.error("[online-booking] Meeting creation failed:", error instanceof Error ? error.name : "Unknown error");
      return res.status(error instanceof OnlineConsultationError ? error.status : 502).json({ error: error instanceof OnlineConsultationError ? error.message : "AWS Chime meeting creation failed. Check the task role and Chime region configuration, then retry." });
    }
    const updated = result.appointment;
    const link = online.shareUrl(result.session);
    let notificationStatus = "not-sent";

    // Notify patient of telemedicine link
    if (updated.patientId) {
      const patient = await storage.getPatient(updated.patientId);
      if (patient?.phone && whatsapp.isConfigured) {
        try {
          await whatsapp.sendTextMessage(
            patient.phone,
            `Hi ${patient.name}, your video consultation link is ready:\n${link}\n\nSee you on ${updated.date} at ${updated.time}! 💜\n\n_Saivie Reproductive Intelligence_`
          );
          notificationStatus = "sent";
        } catch (error) {
          console.error("[online-booking] WhatsApp notification failed:", error instanceof Error ? error.name : "Unknown error");
          notificationStatus = "failed";
        }
      }
    }

    res.json({ link, appointment: updated, patientConsultationUrl: link, notificationStatus });
  });

  app.patch("/api/appointments/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    let patch = req.body;
    const onlineSession = await onlineStore.session(id);
    if (patch.telemedicineLink !== undefined) return res.status(400).json({ error: "Meeting links are managed by the online consultation service." });
    if (onlineSession) {
      const existingOnline = await onlineStore.appointment(id);
      if (patch.providerId !== undefined && Number(patch.providerId) !== existingOnline?.providerId) {
        return res.status(409).json({ error: "Changing the doctor requires a new online appointment and meeting. Cancel this booking and rebook." });
      }
    }
    if (patch.visitMode === "telemedicine" && !onlineSession) {
      return res.status(409).json({ error: "Create the online consultation page using the appointment's online consultation action first." });
    }
    if (!["clinician", "owner"].includes(res.locals.accessRole)) {
      const existing = (await storage.getAppointments()).find((item) => item.id === id);
      if (!existing) return res.status(404).json({ error: "Appointment not found" });
      if (["staff", "receptionist"].includes(res.locals.accessRole) && String(patch.status).toLowerCase() === "completed") {
        const completion = receptionCompletion(existing);
        if ("error" in completion) return res.status(409).json(completion);
        patch = completion;
      } else {
        if ((existing.seenAt || existing.completedAt || ["seen", "completed", "in-consultation", "in-progress"].includes(String(existing.status).toLowerCase())) &&
            ["date", "time", "providerId", "status", "checkedInAt"].some((key) => patch[key] !== undefined)) {
          return res.status(403).json({ error: "Clinician access required to change an appointment after consultation has begun" });
        }
        patch = rescheduledLogistics(existing, patch);
        if (!checkInIsToday(existing, patch)) {
          return res.status(400).json({ error: "Appointments can only be checked in on their booked date" });
        }
      }
    }
    const revokesConsultation = ["cancelled", "canceled", "no-show"].includes(String(patch.status).toLowerCase()) ||
      (patch.visitMode !== undefined && patch.visitMode !== "telemedicine");
    if (revokesConsultation && onlineSession) await endOnlineMeetingBeforeRevocation(id);
    const updated = await storage.updateAppointment(id, patch);
    if (!updated) return res.status(404).json({ error: "Appointment not found" });
    res.json(updated);

    // Auto-trigger post-visit WhatsApp summary when appointment is marked Completed
    // Guard against duplicate sends if appointment is updated to "completed" multiple times
    const newStatus = (patch.status || "").toLowerCase();
    if (["clinician", "owner"].includes(res.locals.accessRole) && newStatus === "completed" && !postVisitSummarySentIds.has(id)) {
      postVisitSummarySentIds.add(id);
      (async () => {
        try {
          const patient = updated.patientId ? await storage.getPatient(updated.patientId) : null;
          if (!patient?.phone) return;

          const visits = await storage.getVisitHistory(patient.id);
          const latestVisit = visits.sort((a, b) => b.date.localeCompare(a.date))[0];
          const meds = await storage.getMedications(patient.id);
          const activeMeds = meds.filter(m => m.status === "active" || m.status === "Active" || !m.status);

          const summaryResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [{
              role: "user",
              parts: [{
                text: `Generate a warm, friendly post-visit WhatsApp summary for a patient of a women's reproductive health clinic in India.

Patient: ${patient.name}, Age: ${patient.age}
Today's visit diagnosis/assessment: ${latestVisit?.diagnosis || latestVisit?.assessment || "General consultation"}
Plan notes: ${latestVisit?.planNotes || ""}
Active medications: ${activeMeds.slice(0, 5).map(m => `${m.name}${m.dose ? ` ${m.dose}` : ""}${m.frequency ? ` (${m.frequency})` : ""}`).join(", ") || "None prescribed"}
Next appointment: ${patient.nextReview || "To be scheduled"}

Write a WhatsApp message (max 180 words) in a warm, supportive tone. Include:
1. A brief summary of today's visit
2. Key medications to take (if any)
3. Important instructions or things to watch for
4. Next steps / follow-up

Use simple, non-clinical language. End with "_Saivie Reproductive Intelligence_". Use WhatsApp formatting (bold with *text*).`,
              }],
            }],
          });

          const summaryText = summaryResponse.text || "";
          await whatsapp.sendTextMessage(patient.phone, summaryText);
          // Persist so the clinician can see this summary in the patient timeline
          await storage.createClinicalNote({
            patientId: patient.id,
            appointmentId: id,
            date: new Date().toISOString().split("T")[0],
            type: "visit_summary",
            title: "Post-Visit WhatsApp Summary (Auto)",
            content: summaryText,
            tags: ["whatsapp", "post-visit-summary", "auto"],
            isPrivate: 0,
          });
          console.log(`[post-visit-auto] Summary sent and saved for ${patient.name} (appt #${id})`);
        } catch (err: any) {
          console.error(`[post-visit-auto] Failed for appt #${id}:`, err.message);
        }
      })();
    }
  });

  // Pre-appointment onboarding endpoints.
  // appointmentId must NOT appear in the URL (CodeQL js/sensitive-get-query).
  // Pass it via the X-Appointment-Id request header instead.
  app.get("/api/onboarding", async (req, res) => {
    const appointmentId = parseId((req.headers["x-appointment-id"] as string) ?? "");
    if (!appointmentId) return res.status(400).json({ error: "Missing or invalid X-Appointment-Id header" });

    const appt = await storage.getAppointments().then(all => all.find(a => a.id === appointmentId));
    if (!appt) return res.status(404).json({ error: "Appointment not found" });
    if (res.locals.onboardingPatientId !== undefined && res.locals.onboardingPatientId !== appt.patientId) return res.status(403).json({ error: "The appointment's patient changed. Ask your clinic for a new onboarding link." });

    const patient = await storage.getPatient(appt.patientId!);
    if (!patient) return res.status(404).json({ error: "Patient not found" });

    const [vaccineSchedules, vaccineRecords] = await Promise.all([storage.getVaccinationSchedules(), storage.getVaccinationRecords()]);
    const hpvProtection = hpvClinicStatuses([patient.id], vaccineSchedules, vaccineRecords)[patient.id] ?? null;

    const savedIntake = readSavedIntake(patient.history);
    const savedAppointmentId = Number(patient.history && typeof patient.history === "object" && "onboardingAppointmentId" in patient.history
      ? patient.history.onboardingAppointmentId : null);
    // Return only patient-entered survey fields, never unrestricted clinical history.
    res.json({
      appointment: { id: appt.id, date: appt.date, time: appt.time, chiefComplaint: appt.chiefComplaint, surveyKind: surveyKindFor(appt) },
      patient: { id: patient.id, name: patient.name, dob: patient.dob, referredBy: patient.referredBy, hpvProtection },
      pregnancyContext: surveyKindFor(appt) === "lab" ? null : await pregnancyVisitStore.context(patient, appt),
      savedIntake: surveyKindFor(appt) === "lab" ? null : savedIntake,
      savedIntakeVersion: surveyKindFor(appt) === "lab" ? null : savedIntakeVersion(savedIntake),
      savedIntakeAppointmentId: surveyKindFor(appt) !== "lab" && Number.isSafeInteger(savedAppointmentId) && savedAppointmentId > 0 ? savedAppointmentId : null,
    });
  });

  // WhatsApp Test Endpoint
  app.post("/api/whatsapp/test", async (req, res) => {
    const { phone, message } = req.body;
    if (!phone || !message) {
      return res.status(400).json({ error: "Phone and message are required" });
    }
    try {
      const result = await whatsapp.sendTextMessage(phone, message);
      res.json({ success: true, result });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Send a WhatsApp message to a specific patient (receptionist panel)
  app.post("/api/whatsapp/send-patient", async (req, res) => {
    const { patientId, message } = req.body;
    if (!patientId || !message) {
      return res.status(400).json({ error: "patientId and message are required" });
    }
    const patient = await storage.getPatient(parseInt(patientId));
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    if (!patient.phone) return res.status(400).json({ error: "Patient has no phone number on record" });
    try {
      const result = await whatsapp.sendTextMessage(patient.phone, message);
      res.json({ success: true, patient: { name: patient.name, phone: patient.phone }, result });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // WhatsApp Inbound Webhook — Meta verification handshake
  app.get("/api/whatsapp/webhook", (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || "saivie_webhook_verify";
    if (mode === "subscribe" && token === verifyToken) {
      // Echo challenge — Meta sends a numeric string; validate format to prevent reflected injection
      const safeChallenge = typeof challenge === "string" && /^\d{1,20}$/.test(challenge)
        ? challenge : "";
      if (!safeChallenge) { res.status(400).send(""); return; }
      res.status(200).send(safeChallenge);
    } else {
      res.status(403).json({ error: "Verification failed" });
    }
  });

  // WhatsApp Inbound Webhook — receive messages
  app.post("/api/whatsapp/webhook", async (req, res) => {
    try {
      // Verify Meta webhook signature if app secret is configured
      const appSecret = process.env.WHATSAPP_APP_SECRET;
      if (appSecret) {
        const signature = req.headers["x-hub-signature-256"] as string | undefined;
        if (!signature) {
          console.warn("WhatsApp webhook: missing signature header — request rejected");
          return res.sendStatus(403);
        }
        const rawBody = (req as any).rawBody as Buffer | undefined;
        if (!rawBody) {
          console.warn("WhatsApp webhook: raw body unavailable — request rejected");
          return res.sendStatus(403);
        }
        const expected = "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
        const sigBuf = Buffer.from(signature);
        const expBuf = Buffer.from(expected);
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          console.warn("WhatsApp webhook: signature mismatch — request rejected");
          return res.sendStatus(403);
        }
      }

      const body = req.body;
      const entry = body?.entry?.[0];
      const changes = entry?.changes?.[0];
      const value = changes?.value;
      const messages = value?.messages;

      if (!messages || messages.length === 0) {
        return res.sendStatus(200);
      }

      for (const msg of messages) {
        const fromPhone = msg.from; // raw phone (91XXXXXXXXXX)
        const text = msg.text?.body?.trim().toUpperCase();

        if (!text || !fromPhone) continue;

        // Find patient by phone number
        const allPatients = await storage.getPatients();
        const patient = allPatients.find(p => {
          if (!p.phone) return false;
          const cleaned = whatsapp.formatPhoneNumber(p.phone);
          return cleaned === fromPhone || cleaned === fromPhone.replace(/^91/, "");
        });

        if (!patient) {
          console.log(`WhatsApp inbound from unknown phone ${fromPhone}: ${text}`);
          continue;
        }

        // Find their next upcoming appointment
        const appts = await storage.getAppointmentsByPatient(patient.id);
        const today = new Date().toISOString().split("T")[0];
        const upcoming = appts
          .filter(a => a.date >= today && a.status !== "completed" && a.status !== "cancelled")
          .sort((a, b) => a.date.localeCompare(b.date));
        const next = upcoming[0];

        const originalText = msg.text?.body || text;
        const formattedPhone = whatsapp.formatPhoneNumber(patient.phone!);

        // ── CONFIRM / CANCEL ─────────────────────────────────────────────
        if (text === "CONFIRM" && next) {
          await storage.updateAppointment(next.id, { status: "confirmed" });
          await whatsapp.sendTextMessage(
            patient.phone!,
            `✅ Confirmed! Your appointment on ${next.date} at ${next.time || "10:00"} is confirmed. See you then! 💜\n\n_Saivie Reproductive Intelligence_`
          );
          console.log(`Appointment ${next.id} confirmed by patient ${patient.name} via WhatsApp`);
          continue;
        }

        if (text === "CANCEL" && next) {
          await endOnlineMeetingBeforeRevocation(next.id);
          await storage.updateAppointment(next.id, { status: "cancelled" });
          pendingBookings.delete(formattedPhone);
          await whatsapp.sendTextMessage(
            patient.phone!,
            `Your appointment on ${next.date} at ${next.time || "10:00"} has been cancelled.\n\nTo book a new appointment reply:\n• *BOOK DOCTOR* — Doctor consultation\n• *BOOK NUTRITION* — Nutritionist session\n• *BOOK LAB* — Blood test / lab work\n\nWe hope to see you soon. 💜\n\n_Saivie Reproductive Intelligence_`
          );
          console.log(`Appointment ${next.id} cancelled by patient ${patient.name} via WhatsApp`);
          continue;
        }

        // ── PENDING BOOKING FLOW: patient replied with a date ────────────
        const pending = pendingBookings.get(formattedPhone);
        if (pending && (Date.now() - pending.askedAt) < 10 * 60 * 1000) {
          // Try to parse a date from the patient's reply using Gemini
          try {
            const dateParseResp = await ai.models.generateContent({
              model: "gemini-2.5-flash",
              contents: [{ role: "user", parts: [{ text: `Today is ${today}. A patient said: "${originalText}". Extract the date they want their appointment. Return JSON: { "date": "YYYY-MM-DD" | null, "intelligible": true|false }. If no clear date can be inferred, set date to null.` }] }],
              config: { responseMimeType: "application/json" },
            });
            let parsed: { date: string | null; intelligible: boolean } = { date: null, intelligible: false };
            try {
              const raw = (dateParseResp.text || "{}").replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
              parsed = { ...parsed, ...JSON.parse(raw) };
            } catch {}

            if (parsed.date && parsed.date >= today) {
              // Create the appointment
              const typeMap: Record<string, string> = {
                doctor: "Consultation",
                nutritionist: "Nutrition Consultation",
                blood_test: "Blood Test / Lab Work",
              };
              const allProviders = await storage.getProviders();
              const provider = pending.type === "nutritionist"
                ? allProviders.find(p => ((p as any).specialization || p.specialty || "").toLowerCase().includes("nutri")) || allProviders[0]
                : allProviders[0];

              const newAppt = await storage.createAppointment({
                patientId: patient.id,
                providerId: provider?.id || null,
                date: parsed.date,
                time: "10:00",
                type: typeMap[pending.type],
                status: "Pending",
              } as any);

              pendingBookings.delete(formattedPhone);
              const friendlyDate = new Date(parsed.date).toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
              await whatsapp.sendTextMessage(
                patient.phone!,
                `✅ *Appointment Request Received!*\n\nHi ${patient.name}, your *${pending.label}* has been requested for *${friendlyDate}*.\n\nThe clinic will confirm the exact time and send you a reminder. Reply *CONFIRM* once you receive your confirmation, or *CANCEL* to cancel.\n\n_Saivie Reproductive Intelligence_`
              );
              console.log(`[WhatsApp Booking] Created appt #${newAppt.id} for ${patient.name} on ${parsed.date}`);
            } else {
              await whatsapp.sendTextMessage(
                patient.phone!,
                `I couldn't quite catch the date, ${patient.name}. Could you please share your preferred date like this: *DD Month YYYY* (e.g. 15 June 2026)? 💜\n\n_Saivie Reproductive Intelligence_`
              );
            }
          } catch (err: any) {
            console.error("[WhatsApp Booking] Date parse error:", err.message);
          }
          continue;
        }

        // ── QUICK BOOKING SHORTCUTS ──────────────────────────────────────
        const upperText = text.toUpperCase();
        const bookingShortcut: { type: "doctor" | "nutritionist" | "blood_test"; label: string } | null =
          (upperText.includes("BOOK DOCTOR") || upperText.includes("BOOK CONSULTATION") || upperText === "BOOK")
            ? { type: "doctor", label: "Doctor Consultation" }
          : (upperText.includes("BOOK NUTRI") || upperText.includes("BOOK DIET"))
            ? { type: "nutritionist", label: "Nutritionist Session" }
          : (upperText.includes("BOOK LAB") || upperText.includes("BOOK BLOOD") || upperText.includes("BOOK TEST"))
            ? { type: "blood_test", label: "Blood Test / Lab Work" }
          : null;

        if (bookingShortcut) {
          pendingBookings.set(formattedPhone, { ...bookingShortcut, askedAt: Date.now() });
          await whatsapp.sendTextMessage(
            patient.phone!,
            `Great, ${patient.name}! 📅 To book your *${bookingShortcut.label}*, please share your preferred date.\n\nYou can say something like:\n• *15 June 2026*\n• *Next Monday*\n• *This Friday*\n\n_Saivie Reproductive Intelligence_`
          );
          continue;
        }

        // ── AI VIRTUAL ASSISTANT ─────────────────────────────────────────
        try {
          const meds = await storage.getMedications(patient.id);
          const activeMeds = meds.filter(m => m.status === "active" || m.status === "Active" || !m.status).map(m => m.name);
          const nextApptInfo = next ? `${next.date} at ${next.time || "10:00"} (${next.type || "Consultation"})` : "No upcoming appointment";

          const aiResp = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [{
              role: "user",
              parts: [{
                text: `You are a helpful WhatsApp assistant for Saivie, a women's reproductive health clinic in India.
Patient: ${patient.name}, Age: ${patient.age}
Next appointment: ${nextApptInfo}
Active medications: ${activeMeds.join(", ") || "None on record"}

Patient's message: "${originalText}"

Classify and respond:
- type: booking_request | reschedule_request | appointment_query | medication_question | symptom_query | result_query | general
- urgent: true ONLY for same-day emergencies (severe pain, heavy bleeding, fever >38.5°C, fetal movement change, chest pain)
- For booking_request: extract { requestedDate: "YYYY-MM-DD" | null, appointmentType: "doctor" | "nutritionist" | "blood_test" }
- For reschedule_request: extract { newDate: "YYYY-MM-DD" | null } (today = ${today})
- reply: warm, supportive WhatsApp message under 120 words. End with "_Saivie Reproductive Intelligence_"
  - If booking_request with a date → confirm you'll process it
  - If booking_request without a date → ask for their preferred date and mention the shortcuts: BOOK DOCTOR, BOOK NUTRITION, BOOK LAB
  - If reschedule_request → confirm the change or ask for new date
  - If urgent=true → start with "⚠️ *Please contact our clinic immediately.*"
  - Never give medical diagnoses

Return JSON: { "type": "...", "urgent": false, "requestedDate": null, "appointmentType": null, "newDate": null, "reply": "..." }`,
              }],
            }],
            config: { responseMimeType: "application/json" },
          });

          let cl: {
            type: string; urgent: boolean;
            requestedDate: string | null; appointmentType: string | null;
            newDate: string | null; reply: string;
          } = { type: "general", urgent: false, requestedDate: null, appointmentType: null, newDate: null, reply: `Thank you for your message, ${patient.name}! 💜 Your next appointment is ${nextApptInfo}.\n\n_Saivie Reproductive Intelligence_` };
          try {
            const raw = (aiResp.text || "{}").replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
            cl = { ...cl, ...JSON.parse(raw) };
          } catch {}

          // Handle booking intent from AI classification
          if (cl.type === "booking_request") {
            const apptType = (cl.appointmentType as any) || "doctor";
            const labelMap: Record<string, string> = { doctor: "Doctor Consultation", nutritionist: "Nutritionist Session", blood_test: "Blood Test / Lab Work" };
            const typeMap: Record<string, string> = { doctor: "Consultation", nutritionist: "Nutrition Consultation", blood_test: "Blood Test / Lab Work" };

            if (cl.requestedDate && cl.requestedDate >= today) {
              const allProviders = await storage.getProviders();
              const provider = apptType === "nutritionist"
                ? allProviders.find(p => ((p as any).specialization || p.specialty || "").toLowerCase().includes("nutri")) || allProviders[0]
                : allProviders[0];
              const newAppt = await storage.createAppointment({
                patientId: patient.id,
                providerId: provider?.id || null,
                date: cl.requestedDate,
                time: "10:00",
                type: typeMap[apptType] || "Consultation",
                status: "Pending",
              } as any);
              const friendlyDate = new Date(cl.requestedDate).toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
              await whatsapp.sendTextMessage(patient.phone!, `✅ *Appointment Request Received!*\n\nYour *${labelMap[apptType] || "appointment"}* has been requested for *${friendlyDate}*. The clinic will confirm the time and send a reminder.\n\n_Saivie Reproductive Intelligence_`);
              console.log(`[WhatsApp AI Booking] Created appt #${newAppt.id} for ${patient.name}`);
            } else {
              // No date — set pending state and ask
              pendingBookings.set(formattedPhone, { type: apptType as any, label: labelMap[apptType] || "appointment", askedAt: Date.now() });
              await whatsapp.sendTextMessage(patient.phone!, cl.reply);
            }
            continue;
          }

          // Handle reschedule intent from AI classification
          if (cl.type === "reschedule_request" && next) {
            if (cl.newDate && cl.newDate >= today) {
              await storage.updateAppointment(next.id, { date: cl.newDate, status: "Pending" });
              const friendlyDate = new Date(cl.newDate).toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
              await whatsapp.sendTextMessage(patient.phone!, `✅ Done! Your appointment has been rescheduled to *${friendlyDate}*. We'll confirm the exact time shortly. 💜\n\n_Saivie Reproductive Intelligence_`);
              console.log(`[WhatsApp AI Reschedule] Appt #${next.id} rescheduled to ${cl.newDate} for ${patient.name}`);
            } else {
              await whatsapp.sendTextMessage(patient.phone!, cl.reply);
            }
            continue;
          }

          // General AI reply
          await whatsapp.sendTextMessage(patient.phone!, cl.reply);
          console.log(`[WhatsApp AI] type=${cl.type} urgent=${cl.urgent} patient=${patient.name}`);

          // Urgent clinical alert
          if (cl.urgent) {
            try {
              await storage.createClinicalNote({
                patientId: patient.id,
                date: today,
                type: "alert",
                content: `⚠️ URGENT WhatsApp message from ${patient.name}: "${originalText.slice(0, 300)}"`,
                author: "WhatsApp AI",
                tags: ["urgent", "whatsapp", "needs-review"],
              } as any);
              console.log(`[WhatsApp AI] Urgent flag created for ${patient.name}`);
            } catch (flagErr: any) {
              console.error("[WhatsApp AI] Could not create urgent flag:", flagErr.message);
            }
          }
        } catch (aiErr: any) {
          console.error("[WhatsApp AI] Failed to generate response:", aiErr.message);
        }
      }

      res.sendStatus(200);
    } catch (err: any) {
      console.error("WhatsApp webhook error:", err.message);
      res.sendStatus(200); // Always 200 to prevent Meta retry loops
    }
  });

  app.post("/api/onboarding/:appointmentId", async (req, res) => {
    const appointmentId = parseId(req.params.appointmentId);
    if (!appointmentId) return res.status(400).json({ error: "Invalid appointment ID" });

    const { patientDetails } = req.body;
    let { chiefComplaint, history } = req.body;

    const appt = await storage.getAppointments().then(all => all.find(a => a.id === appointmentId));
    if (!appt) return res.status(404).json({ error: "Appointment not found" });
    if (res.locals.onboardingPatientId !== undefined && res.locals.onboardingPatientId !== appt.patientId) return res.status(403).json({ error: "The appointment's patient changed. Ask your clinic for a new onboarding link." });

    const patient = await storage.getPatient(appt.patientId!);
    if (!patient) return res.status(404).json({ error: "Patient not found" });

    if (req.body.correctSavedIntake === true) {
      if (surveyKindFor(appt) === "lab") return res.status(409).json({ error: "Use the lab survey for this appointment." });
      const parsed = savedIntakeSchema.safeParse(req.body.history?.onboarding);
      if (!parsed.success) return res.status(400).json({ error: "The corrected survey contains invalid answers." });
      await pregnancyVisitStore.correctIntake(patient.id, appointmentId, parsed.data, req.body.savedIntakeVersion);
      return res.json({ success: true, savedIntakeVersion: savedIntakeVersion(parsed.data) });
    }

    if (req.body.pregnancyFollowUp !== undefined) {
      const parsed = pregnancyFollowUpSchema.safeParse(req.body.pregnancyFollowUp);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.issues.map((issue) => issue.message).join("; ") });
      const context = await pregnancyVisitStore.context(patient, appt);
      if (surveyKindFor(appt) === "lab" || !context.repeat)
        return res.status(409).json({ error: "This appointment no longer qualifies for a pregnancy follow-up survey. Reload your private link." });
      await pregnancyVisitStore.save(patient.id, appointmentId, parsed.data, context);
      return res.json({ success: true });
    }
    if (surveyKindFor(appt) !== "lab" && (await pregnancyVisitStore.context(patient, appt)).repeat)
      return res.status(409).json({ error: "Please reload and complete the pregnancy follow-up survey. Your original intake history has not been changed." });

    // Lab visits submit a short lab survey (and optional prescription photo) instead of the full intake.
    if (req.body.labSurvey !== undefined) {
      const prescription = readLabPrescription(req.body.labPrescription);
      if (prescription && "error" in prescription) return res.status(400).json({ error: prescription.error });
      const answers = sanitizeLabSurvey(req.body.labSurvey);
      let prescriptionDocumentId: number | null = null;
      if (prescription) {
        let s3Key: string | null = null;
        if (isS3Configured()) {
          const extension = prescription.mimeType === "application/pdf" ? "pdf" : prescription.mimeType.split("/")[1];
          s3Key = await uploadBufferToS3(`documents/${patient.id}/${Date.now()}.${extension}`, Buffer.from(prescription.base64, "base64"), prescription.mimeType);
        }
        const stored = await storage.createPatientDocument({
          patientId: patient.id,
          fileName: prescription.fileName,
          fileData: s3Key ? null : prescription.base64,
          s3Key,
          mimeType: prescription.mimeType,
          docType: "prescription",
          label: "Lab test prescription (patient upload)",
          uploadedAt: new Date().toISOString(),
        });
        const doc = await storage.createDocument({
          patientId: patient.id,
          name: "Lab test prescription (patient upload)",
          category: "prescription",
          type: prescription.mimeType,
          date: todayLocal(),
          description: `Uploaded with lab survey for appointment #${appointmentId}`,
          metadata: { fileName: prescription.fileName, patientDocumentId: stored.id, s3Key, appointmentId },
        });
        prescriptionDocumentId = doc.id;
      }
      const tests = typeof answers.tests === "string" ? answers.tests : "";
      chiefComplaint = tests ? `Lab tests: ${tests}`.slice(0, 500) : appt.chiefComplaint;
      history = { labSurvey: { ...answers, appointmentId, prescriptionDocumentId, submittedAt: new Date().toISOString() } };
    }

    // Update appointment chief complaint
    await storage.updateAppointment(appointmentId, { chiefComplaint });

    if (patientDetails && typeof patientDetails === "object") {
      const updates: Record<string, string> = {};
      if (typeof patientDetails.name === "string" && patientDetails.name.trim()) {
        updates.name = patientDetails.name.trim().slice(0, 200);
      }
      if (typeof patientDetails.dob === "string" && /^\d{4}-\d{2}-\d{2}$/.test(patientDetails.dob)) {
        updates.dob = patientDetails.dob;
      }
      if (typeof patientDetails.referredBy === "string") {
        updates.referredBy = patientDetails.referredBy.trim().slice(0, 200);
      }
      if (Object.keys(updates).length) await storage.updatePatient(patient.id, updates);
    }

    // Merge submitted history so empty sections do not erase existing records.
    if (history && typeof history === "object" && !Array.isArray(history)) {
      const existingHistory = patient.history && typeof patient.history === "object" && !Array.isArray(patient.history) ? patient.history : {};
      const pregnancy = history.onboarding?.pregnancies;
      const method = pregnancy?.conceptionMethod;
      const retainedConception = pregnancy?.currentStatus === "Yes" && typeof method === "string" && method && conceptionMethods.includes(method)
        ? { patientConception: {
          conceptionMethod: method,
          conceptionDetails: typeof pregnancy.conceptionDetails === "string" ? pregnancy.conceptionDetails.slice(0, 2000) : "",
          lmp: history.onboarding?.cycle?.lastPeriod || patient.lmp || null,
          appointmentId,
        } } : {};
      await storage.updatePatient(patient.id, { history: { ...existingHistory, ...history, ...retainedConception, onboardingAppointmentId: appointmentId } });
    }

    res.json({ success: true });
  });

  app.get("/api/lab-tasks", async (_req, res) => {
    const tasks = await storage.getLabTasks();
    res.json(tasks);
  });

  app.post("/api/lab-tasks", async (req, res) => {
    const task = await storage.createLabTask(req.body);
    res.status(201).json(task);
  });

  app.patch("/api/lab-tasks/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateLabTask(id, req.body);
    if (!updated) return res.status(404).json({ error: "Lab task not found" });
    res.json(updated);
  });

  app.get("/api/nutrition-plans", async (_req, res) => {
    const plans = await storage.getNutritionPlans();
    res.json(plans);
  });

  app.post("/api/nutrition-plans", async (req, res) => {
    const plan = await storage.createNutritionPlan(req.body);
    res.status(201).json(plan);
  });

  app.get("/api/workouts", async (_req, res) => {
    const workouts = await storage.getWorkouts();
    res.json(workouts);
  });

  app.post("/api/workouts", async (req, res) => {
    const workout = await storage.createWorkout(req.body);
    res.status(201).json(workout);
  });

  app.get("/api/patients/:id/hormones", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const readings = await storage.getHormoneReadings(id);
    res.json(readings);
  });

  app.post("/api/patients/:id/hormones", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const reading = await storage.createHormoneReading({
      ...req.body,
      patientId: id,
    });
    res.status(201).json(reading);
  });

  app.get("/api/patients/:id/pregnancy-metrics", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const metrics = await storage.getPregnancyMetrics(id);
    res.json(metrics);
  });

  app.post("/api/patients/:id/pregnancy-metrics", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const metric = await storage.createPregnancyMetric({
      ...req.body,
      patientId: id,
    });
    res.status(201).json(metric);
  });

  // Weight and BP logs are written by the mobile app via the /api/mobile/ routes.
  // These read-only endpoints expose self-tracked vitals to the clinician portal.
  app.get("/api/patients/:id/weight-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const logs = await storage.getWeightLogs(id);
    res.json(logs);
  });

  app.get("/api/patients/:id/bp-logs", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const logs = await storage.getBpLogs(id);
    res.json(logs);
  });

  app.get("/api/patients/:id/follicle-data", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const data = await storage.getFollicleData(id);
    res.json(data);
  });

  app.post("/api/patients/:id/follicle-data", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const data = await storage.createFollicleData({
      ...req.body,
      patientId: id,
    });
    res.status(201).json(data);
  });

  app.get("/api/patients/:id/usg-data", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const data = await storage.getUsgData(id);
    res.json(data);
  });

  app.post("/api/patients/:id/usg-data", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const data = await storage.createUsgData({
      ...req.body,
      patientId: id,
    });
    res.status(201).json(data);
  });

  app.get("/api/patients/:id/lab-results", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const results = await storage.getLabResults(id);
    res.json(results);
  });

  app.post("/api/patients/:id/lab-results", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const result = await storage.createLabResult({
      ...req.body,
      patientId: id,
    });
    // Link the result to the current pregnancy so it shows under Last investigations
    await pool.query(
      `INSERT INTO pregnancy_episode_records(episode_id, patient_id, lab_result_id)
       SELECT e.id, e.patient_id, $2 FROM pregnancy_episodes e
       WHERE e.patient_id = $1 AND e.details->>'status' = 'current'
         AND ($3::text IS NULL OR coalesce(e.details->>'startDate', e.details->>'lmp') IS NULL
              OR $3::text >= coalesce(e.details->>'startDate', e.details->>'lmp'))
       ON CONFLICT DO NOTHING`,
      [id, result.id, result.date ? String(result.date).slice(0, 10) : null],
    ).catch(() => {});
    res.status(201).json(result);
    // Auto-trigger risk re-score when new lab result is uploaded
    scorePatient(id).catch(() => {});
  });

  app.get("/api/lab-tasks/:id/results", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const results = await storage.getLabResultsByTask(id);
    res.json(results);
  });

  app.get("/api/visit-history", async (req, res) => {
    const visits = await storage.getAllVisitHistory();
    res.json(visits);
  });

  app.get("/api/patients/:id/visit-history", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const visits = await storage.getVisitHistory(id);
    res.json(await withVitalsRecorderNames(visits, (userId) => storage.getUser(userId)));
  });

  app.get("/api/patients/:id/appointment-history", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!await storage.getPatient(id)) return res.status(404).json({ error: "Patient not found" });
    res.json(await withVitalsRecorderNames(await storage.getAppointmentsByPatient(id), (userId) => storage.getUser(userId)));
  });

  app.post("/api/patients/:id/visit-history", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const visit = await storage.createVisitHistory({
      ...req.body,
      patientId: id,
    });
    res.status(201).json(visit);
  });

  app.post("/api/patients/:id/manual-prescription", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const patient = await storage.getPatient(id);
    if (!patient) return res.status(404).json({ error: "Patient not found" });

    const body = req.body ?? {};
    if (body.scanned === true && body.scanReviewed !== true) {
      return res.status(422).json({ error: "Review the scanned prescription against the original before saving." });
    }
    const antenatal = antenatalFromBody(body);
    const requestedDate = String(body.prescriptionDate || "").slice(0, 10);
    if (requestedDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      return res.status(400).json({ error: "Enter the prescription date" });
    }

    const existingAppointments = await storage.getAppointmentsByPatient(id);
    const requestedAppointmentId = Number(body.appointmentId);
    let appointment = Number.isFinite(requestedAppointmentId)
      ? existingAppointments.find((item) => item.id === requestedAppointmentId)
      : undefined;
    if (body.appointmentId && !appointment) {
      return res.status(404).json({ error: "Appointment not found" });
    }
    if (!appointment && requestedDate) {
      appointment = existingAppointments.find((item) =>
        String(item.date).slice(0, 10) === requestedDate && item.status !== "cancelled",
      );
    }
    const prescriptionDate = String(requestedDate || appointment?.date || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(prescriptionDate)) {
      return res.status(400).json({ error: "Enter the prescription date" });
    }
    const followUp = String(body.followUp || "").trim();
    const followUpDate = body.followUpDate === ""
      ? null
      : body.followUpDate != null ? parseCallDate(body.followUpDate) : prescriptionDueDate(followUp, prescriptionDate);
    if ((body.followUpDate && !followUpDate) || (followUpDate && followUpDate < prescriptionDate)) {
      return res.status(400).json({ error: "Enter a valid follow-up date on or after the prescription date" });
    }

    const today = new Date().toISOString().slice(0, 10);
    const historical = prescriptionDate <= today;
    const chiefComplaint = String(body.chiefComplaint || "").trim() || null;
    if (!appointment) {
      appointment = await storage.createAppointment({
        patientId: id,
        date: prescriptionDate,
        time: "09:00",
        duration: 15,
        type: "Consultation",
        visitType: "Consultation",
        visitMode: "in-clinic",
        status: historical ? "completed" : "scheduled",
        chiefComplaint,
        reason: chiefComplaint || String(body.diagnosis || "").trim() || "Historical prescription",
        notes: "Created automatically from a manually entered prescription",
        completedAt: historical ? `${prescriptionDate}T09:00:00.000Z` : null,
        followUpDate,
        followUpNotes: followUp || null,
      });
    } else {
      appointment = await storage.updateAppointment(appointment.id, {
        date: prescriptionDate,
        followUpDate,
        followUpNotes: followUp || null,
        status: historical ? "completed" : appointment.status,
        completedAt: historical ? appointment.completedAt || `${prescriptionDate}T09:00:00.000Z` : appointment.completedAt,
        ...(chiefComplaint ? { chiefComplaint, reason: chiefComplaint } : {}),
      }) ?? appointment;
    }

    const medicines = Array.isArray(body.medicines)
      ? body.medicines.filter((med: any) => String(med?.name || "").trim())
      : [];
    const visits = await storage.getVisitHistory(id);
    const matchedVisit = visits.find((visit) => visit.appointmentId === appointment.id);
    const visitPayload = {
      appointmentId: appointment.id,
      providerId: appointment.providerId ?? null,
      date: prescriptionDate,
      visitType: appointment.type || appointment.visitType || "Consultation",
      chiefComplaint,
      subjective: chiefComplaint,
      examination: String(body.examination || "").trim() ? { findings: String(body.examination).trim() } : null,
      objective: String(body.examination || "").trim() || null,
      vitals: {
        followUpDate,
        datingEstimate: body.datingEstimate || null,
        pulse: String(body.vitals?.pulse ?? antenatal?.pulse ?? "").trim() || null,
        bp: String(body.vitals?.bp ?? antenatal?.bp ?? "").trim() || null,
        spo2: String(body.vitals?.spo2 ?? antenatal?.spo2 ?? "").trim() || null,
        rr: String(body.vitals?.rr ?? antenatal?.rr ?? "").trim() || null,
        lmp: body.lmp || null,
        height: body.height ? String(body.height).trim() : null,
        weight: body.weight !== "" && body.weight != null && !Number.isNaN(Number(body.weight)) ? Number(body.weight) : null,
        age: body.age !== "" && body.age != null && !Number.isNaN(Number(body.age)) ? Number(body.age) : null,
        patientType: body.patientType ? String(body.patientType).trim() : null,
        eod: /pregnant/i.test(String(body.patientType || "")) ? String(body.eod || "").slice(0, 10) || null : null,
        pog: /pregnant/i.test(String(body.patientType || "")) ? String(body.pog || "").trim() || null : null,
        gravida: /pregnant/i.test(String(body.patientType || "")) ? String(body.gravida || "").trim() || null : null,
        surgicalHistory: /pregnant/i.test(String(body.patientType || "")) ? String(body.surgicalHistory || "").trim() || null : null,
        antenatal,
      },
      diagnosis: body.diagnosis || null,
      planNotes: body.advice || null,
      followUpPlan: followUp || null,
      outcome: "Prescription entered manually",
      prescriptions: {
        source: body.scanned ? "paper-scanned-reviewed" : "paper-transcribed",
        enteredAt: matchedVisit?.prescriptions && typeof matchedVisit.prescriptions === "object" && "enteredAt" in matchedVisit.prescriptions
          ? (matchedVisit.prescriptions as { enteredAt?: string }).enteredAt
          : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        medicines,
      },
      labsOrdered: Array.isArray(body.tests) ? body.tests : [],
    };
    const visit = matchedVisit
      ? await storage.updateVisitHistory(matchedVisit.id, visitPayload)
      : await storage.createVisitHistory({ ...visitPayload, patientId: id });

    const patientPatch: Record<string, unknown> = {};
    if (body.lmp) patientPatch.lmp = String(body.lmp).slice(0, 10);
    if (String(body.height || "").trim()) patientPatch.height = String(body.height).trim();
    if (body.weight !== "" && body.weight != null && !Number.isNaN(Number(body.weight))) patientPatch.weight = Number(body.weight);
    if (body.age !== "" && body.age != null && !Number.isNaN(Number(body.age))) patientPatch.age = Number(body.age);
    if (String(body.patientType || "").trim()) patientPatch.type = String(body.patientType).trim();
    if (/pregnant/i.test(String(body.patientType || ""))) {
      patientPatch.pregnancyStatus = "pregnant";
      const existingHistory = patient.history && typeof patient.history === "object" && !Array.isArray(patient.history) ? patient.history as Record<string, unknown> : {};
      const existingObstetric = existingHistory.obstetric && typeof existingHistory.obstetric === "object" ? existingHistory.obstetric as Record<string, unknown> : {};
      patientPatch.history = {
        ...existingHistory,
        obstetric: {
          ...existingObstetric,
          eod: String(body.eod || "").slice(0, 10) || null,
          pog: String(body.pog || "").trim() || null,
          gravida: String(body.gravida || "").trim() || null,
          surgicalHistory: String(body.surgicalHistory || "").trim() || null,
          bloodGroup: antenatal?.bloodGroup || (typeof existingObstetric.bloodGroup === "string" ? existingObstetric.bloodGroup : null),
          antenatal,
          datingEstimate: body.datingEstimate || null,
        },
      };
    }
    if (Object.keys(patientPatch).length > 0) await storage.updatePatient(id, patientPatch);

    if (!matchedVisit) {
      await Promise.all(medicines.map((med: any) => storage.createMedication({
        patientId: id,
        name: String(med.name).trim(),
        dose: med.dose || null,
        frequency: med.frequency || null,
        duration: med.duration || null,
        instructions: med.instructions || null,
        route: med.route || null,
        startDate: prescriptionDate,
        status: "active",
        notes: [med.duration ? `Duration: ${med.duration}` : "", med.instructions || ""].filter(Boolean).join(". ") || null,
      })));
    }

    const summary = [
      `Prescription date: ${prescriptionDate}`,
      followUpDate ? `Follow-up date: ${followUpDate}` : null,
      body.datingEstimate?.estimatedLmp ? `Estimated LMP equivalent: ${body.datingEstimate.estimatedLmp} (not patient-reported; requires clinician confirmation)` : null,
      body.vitals?.pulse ? `PR: ${body.vitals.pulse}` : null,
      body.vitals?.bp ? `BP: ${body.vitals.bp}` : null,
      body.vitals?.spo2 ? `SpO2: ${body.vitals.spo2}%` : null,
      body.vitals?.rr ? `RR: ${body.vitals.rr} breaths/min` : null,
      body.patientType ? `Patient type: ${String(body.patientType).trim()}` : null,
      body.eod ? `EOD: ${String(body.eod).slice(0, 10)}` : null,
      body.pog ? `POG: ${String(body.pog).trim()}` : null,
      body.gravida ? `Gravida: ${String(body.gravida).trim()}` : null,
      body.surgicalHistory ? `Past surgery: ${String(body.surgicalHistory).trim()}` : null,
      antenatal?.bloodGroup ? `Blood group: ${antenatal.bloodGroup}` : null,
      antenatal?.hb ? `Hb: ${antenatal.hb}${antenatal.hbDate ? ` (${antenatal.hbDate})` : ""}` : null,
      antenatal?.urineRe ? `Urine RE: ${antenatal.urineRe}${antenatal.urineReDate ? ` (${antenatal.urineReDate})` : ""}` : null,
      antenatal?.usg.length ? `USG: ${antenatal.usg.map((line: { scanDate: string | null; finding: string | null; weeks: string | null; placenta: string | null; liquor: string | null; efw: string | null; anomaly: string | null }) => [line.scanDate ? `Scan date ${line.scanDate}` : null, line.finding, line.weeks ? `POG ${line.weeks}` : null, line.placenta ? `Placenta ${line.placenta}` : null, line.liquor ? `Liquor ${line.liquor}` : null, line.efw ? `EFW ${line.efw}` : null, line.anomaly].filter(Boolean).join(", ")).join("; ")}` : null,
      antenatal?.slf ? `SLF: ${antenatal.slf}` : null,
      antenatal?.pulse ? `PR: ${antenatal.pulse}` : null,
      antenatal?.bp ? `BP: ${antenatal.bp}` : null,
      antenatal?.perAbdomen ? `P/A: ${antenatal.perAbdomen}` : null,
      antenatal?.uterusSize ? `Uterus: ${antenatal.uterusSize}${antenatal.uterusSizeDate ? ` (${antenatal.uterusSizeDate})` : ""}` : null,
      antenatal?.fetalMovements ? `FM: ${antenatal.fetalMovements}` : null,
      antenatal?.fetalHeartSound ? `FHS: ${antenatal.fetalHeartSound}` : null,
      antenatal?.fetalHeartDoppler ? `Fetal heart Doppler: ${antenatal.fetalHeartDoppler}` : null,
      antenatal?.scarTenderness ? `Scar tenderness: ${antenatal.scarTenderness}` : null,
      chiefComplaint ? `Chief complaint: ${chiefComplaint}` : null,
      String(body.examination || "").trim() ? `O/E: ${String(body.examination).trim()}` : null,
      medicines.length ? `Medicines: ${medicines.map((med: any) => String(med.name).trim()).join(", ")}` : "No medicines entered",
    ].filter(Boolean).join("\n");
    const docPayload = {
      name: `Prescription - ${prescriptionDate}`,
      type: "Prescription",
      category: "prescription",
      date: prescriptionDate,
      description: summary,
      metadata: {
        source: "manual-entry",
        vitals: visitPayload.vitals,
        datingEstimate: body.datingEstimate || null,
        appointmentId: appointment.id,
        visitId: visit?.id ?? null,
        savedMedications: medicines.map((med: any) => String(med.name).trim()),
        patientType: body.patientType ? String(body.patientType).trim() : null,
        antenatal,
      },
    };
    const existingDocs = await storage.getDocuments(id);
    const existingDoc = existingDocs.find((doc) => {
      const metadata = doc.metadata;
      return !!metadata && typeof metadata === "object" && (metadata as { source?: string; appointmentId?: number }).source === "manual-entry" && (metadata as { appointmentId?: number }).appointmentId === appointment.id;
    });
    const document = existingDoc
      ? await storage.updateDocument(existingDoc.id, docPayload)
      : await storage.createDocument({ ...docPayload, patientId: id });

    res.status(201).json({ appointment, visit, document });
  });

  app.patch("/api/visit-history/:visitId", async (req, res) => {
    const visitId = parseId(req.params.visitId);
    if (!visitId) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateVisitHistory(visitId, req.body);
    if (!updated) return res.status(404).json({ error: "Visit not found" });
    res.json(updated);
  });

  app.get("/api/patients/:id/medications", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const meds = await storage.getMedications(id);
    res.json(meds);
  });

  app.post("/api/patients/:id/medications", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const med = await storage.createMedication({ ...req.body, patientId: id });
    res.status(201).json(med);
  });

  app.patch("/api/medications/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateMedication(id, req.body);
    if (!updated) return res.status(404).json({ error: "Medication not found" });
    res.json(updated);
  });

  app.delete("/api/medications/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteMedication(id);
    if (!deleted) return res.status(404).json({ error: "Medication not found" });
    res.status(204).send();
  });

  app.get("/api/clinical-notes", async (req, res) => {
    const notes = await storage.getAllClinicalNotes();
    res.json(notes);
  });

  app.get("/api/documents", async (req, res) => {
    const docs = await storage.getAllDocuments();
    res.json(docs);
  });

  app.get("/api/patients/:id/clinical-notes", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const notes = await storage.getClinicalNotes(id);
    res.json(notes);
  });

  app.post("/api/patients/:id/clinical-notes", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const note = await storage.createClinicalNote({ ...req.body, patientId: id });
    res.status(201).json(note);
  });

  app.patch("/api/clinical-notes/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateClinicalNote(id, req.body);
    if (!updated) return res.status(404).json({ error: "Clinical note not found" });
    res.json(updated);
  });

  app.delete("/api/clinical-notes/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteClinicalNote(id);
    if (!deleted) return res.status(404).json({ error: "Clinical note not found" });
    res.status(204).send();
  });

  app.get("/api/patients/:id/referrals", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const refs = await storage.getReferrals(id);
    res.json(refs);
  });

  app.post("/api/patients/:id/referrals", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const ref = await storage.createReferral({ ...req.body, patientId: id });
    res.status(201).json(ref);
  });

  app.patch("/api/referrals/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateReferral(id, req.body);
    if (!updated) return res.status(404).json({ error: "Referral not found" });
    res.json(updated);
  });

  app.delete("/api/referrals/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteReferral(id);
    if (!deleted) return res.status(404).json({ error: "Referral not found" });
    res.status(204).send();
  });

  app.get("/api/invoices", async (_req, res) => {
    const inv = await storage.getAllInvoices();
    res.json(await Promise.all(inv.map(async (invoice) => ({
      ...invoice,
      templateSnapshot: invoice.templateSnapshot ? await presentInvoiceTemplate(invoice.templateSnapshot) : null,
    }))));
  });

  app.get("/api/patients/:id/invoices", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const inv = await storage.getInvoices(id);
    res.json(await Promise.all(inv.map(async (invoice) => ({
      ...invoice,
      templateSnapshot: invoice.templateSnapshot ? await presentInvoiceTemplate(invoice.templateSnapshot) : null,
    }))));
  });

  app.post("/api/patients/:id/invoice-quote", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid patient ID" });
    const patient = await storage.getPatient(id);
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    const [catalog, inventory] = await Promise.all([storage.getBillingCatalog(), storage.getInventoryItems()]);
    const rules = await readPrimePricingRules();
    try {
      const requestedItems = Array.isArray(req.body?.items) ? req.body.items.map((item: any) => ({
        ...(item.catalogItemId != null ? { catalogItemId: Number(item.catalogItemId) } : {}),
        ...(item.inventoryItemId != null ? { inventoryItemId: Number(item.inventoryItemId) } : {}),
        quantity: Number(item.quantity),
      })) : [];
      res.json(calculateInvoiceQuote(requestedItems, catalog, patient, rules, inventory));
    } catch (err: any) {
      res.status(400).json({ error: err.message || "Could not calculate invoice" });
    }
  });

  app.post("/api/patients/:id/invoices", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid patient ID" });
    const userId = await getStaffUserId(req, res);
    if (!userId) return;
    const user = await storage.getUser(userId);
    if (!user) return res.status(403).json({ error: "Billing access required" });
    const billDate = resolveInvoiceDate(req.body.date, user.role || "");
    if ("error" in billDate) return res.status(billDate.status).json({ error: billDate.error });
    const patient = await storage.getPatient(id);
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    const [catalog, inventory] = await Promise.all([storage.getBillingCatalog(), storage.getInventoryItems()]);
    const rules = await readPrimePricingRules();
    let quote;
    try {
      const requestedItems = Array.isArray(req.body?.items) ? req.body.items.map((item: any) => ({
        ...(item.catalogItemId != null ? { catalogItemId: Number(item.catalogItemId) } : {}),
        ...(item.inventoryItemId != null ? { inventoryItemId: Number(item.inventoryItemId) } : {}),
        quantity: Number(item.quantity),
      })) : [];
      quote = calculateInvoiceQuote(requestedItems, catalog, patient, rules, inventory);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || "Could not calculate invoice" });
    }
    const templateSnapshot = await storage.getInvoiceTemplateSettings() || defaultInvoiceTemplate;
    if (req.body.diagnosisEncounterId != null && !["clinician", "owner"].includes(user.role || "")) {
      return res.status(403).json({ error: "Clinical access required to include diagnoses" });
    }
    const diagnoses = await invoiceDiagnoses(id, req.body.diagnosisEncounterId);
    try {
      const inv = await storage.createInvoiceWithStock({
        patientId: id,
        diagnoses,
        date: billDate.date,
        createdAt: new Date(),
        createdBy: userId,
        items: quote.items,
        subtotal: quote.subtotal,
        tax: quote.tax,
        discountTotal: quote.discountTotal,
        discountDetails: quote.discountDetails,
        total: quote.total,
        paymentMethod: req.body.paymentMethod,
        paymentStatus: "paid",
        notes: req.body.notes,
        templateSnapshot,
      }, "Sold on invoice SAI");
      return res.status(201).json({ ...inv, templateSnapshot: await presentInvoiceTemplate(templateSnapshot) });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not create invoice";
      console.error("Invoice creation / stock deduction failed", err);
      return res.status(message.startsWith("Not enough stock") || message.includes("product is no longer available") ? 409 : 500).json({ error: message });
    }
  });

  app.get("/api/invoice-template", async (_req, res) => {
    try {
      res.json(await presentInvoiceTemplate(await storage.getInvoiceTemplateSettings()));
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to load invoice template" });
    }
  });

  app.get("/api/owner/invoice-template", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    try {
      res.json(await presentInvoiceTemplate(await storage.getInvoiceTemplateSettings()));
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to load invoice template" });
    }
  });

  app.patch("/api/owner/invoice-template", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const body = req.body || {};
    const textLimits: Record<string, number> = {
      clinicName: 120,
      clinicAddress: 500,
      clinicPhone: 40,
      clinicEmail: 254,
      taxRegistration: 80,
      footerText: 500,
    };
    const data: Record<string, unknown> = {};
    for (const [field, maxLength] of Object.entries(textLimits)) {
      if (body[field] === undefined) continue;
      if (typeof body[field] !== "string" || body[field].length > maxLength) {
        return res.status(400).json({ error: `${field} must be text under ${maxLength} characters` });
      }
      const trimmed = body[field].trim();
      if (field === "clinicEmail" && trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return res.status(400).json({ error: "clinicEmail must be a valid email address" });
      }
      data[field] = field === "clinicName" ? trimmed : trimmed || null;
    }
    if (body.sections !== undefined) {
      const allowedSections = ["patientContact", "taxBreakdown", "paymentMethod", "notes"];
      if (!body.sections || typeof body.sections !== "object" || Array.isArray(body.sections)) {
        return res.status(400).json({ error: "sections must be an object of boolean values" });
      }
      const sections: Record<string, boolean> = {};
      for (const key of allowedSections) {
        if (body.sections[key] !== undefined && typeof body.sections[key] !== "boolean") {
          return res.status(400).json({ error: `sections.${key} must be boolean` });
        }
        sections[key] = body.sections[key] ?? defaultInvoiceTemplate.sections[key as keyof typeof defaultInvoiceTemplate.sections];
      }
      data.sections = sections;
    }
    try {
      const settings = await storage.saveInvoiceTemplateSettings(data as any);
      res.json(await presentInvoiceTemplate(settings));
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to save invoice template" });
    }
  });

  app.post(
    "/api/owner/invoice-template/logo",
    async (req, res, next) => {
      if (!(await requireInvoiceTemplateOwner(req, res))) return;
      invoiceLogoUpload.single("logo")(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message || "Logo upload failed" });
        next();
      });
    },
    async (req, res) => {
      const file = req.file;
      if (!file) return res.status(400).json({ error: "Choose a logo image to upload" });
      try {
        const extension = file.mimetype === "image/png" ? "png" : file.mimetype === "image/webp" ? "webp" : "jpg";
        const logoUrl = isS3Configured()
          ? `s3:${await uploadBufferToS3(`branding/invoice-template/${Date.now()}-${crypto.randomBytes(5).toString("hex")}.${extension}`, file.buffer, file.mimetype)}`
          : `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
        const settings = await storage.saveInvoiceTemplateSettings({ logoUrl });
        res.status(201).json(await presentInvoiceTemplate(settings));
      } catch (err: any) {
        res.status(500).json({ error: err.message || "Logo upload failed" });
      }
    },
  );

  app.delete("/api/owner/invoice-template/logo", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    try {
      const settings = await storage.saveInvoiceTemplateSettings({ logoUrl: null });
      res.json(await presentInvoiceTemplate(settings));
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to remove logo" });
    }
  });

  app.get("/api/owner/prime-pricing", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    try {
      res.json(await readPrimePricingRules());
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to load Prime pricing rules" });
    }
  });

  app.patch("/api/owner/prime-pricing", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const body = req.body || {};
    const current = await readPrimePricingRules();
    const consultationFee = body.consultationFee ?? current.consultationFee;
    const labDiscountPercent = body.labDiscountPercent ?? current.labDiscountPercent;
    const consultationItemIds = body.consultationItemIds ?? current.consultationItemIds;

    if (typeof consultationFee !== "number" || !Number.isFinite(consultationFee) || consultationFee < 0 || consultationFee > 100000) {
      return res.status(400).json({ error: "Consultation fee must be between ₹0 and ₹100,000" });
    }
    if (typeof labDiscountPercent !== "number" || !Number.isFinite(labDiscountPercent) || labDiscountPercent < 0 || labDiscountPercent > 100) {
      return res.status(400).json({ error: "Lab discount must be between 0% and 100%" });
    }
    if (!Array.isArray(consultationItemIds) || consultationItemIds.length > 500 || consultationItemIds.some((id: unknown) => !Number.isInteger(id) || Number(id) <= 0)) {
      return res.status(400).json({ error: "Select valid consultation catalog items" });
    }

    const catalog = await storage.getBillingCatalog();
    const allowedConsultationIds = new Set(catalog
      .filter((item) => item.isActive !== false && (item.category || "").trim().toLowerCase() === "consultation")
      .map((item) => item.id));
    const selectedIds = [...new Set(consultationItemIds as number[])];
    if (selectedIds.some((id) => !allowedConsultationIds.has(id))) {
      return res.status(400).json({ error: "Prime consultation rules can only include active Consultation catalog items" });
    }

    try {
      const saved = await storage.savePrimePricingRules({ consultationFee, labDiscountPercent, consultationItemIds: selectedIds });
      res.json(saved);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to save Prime pricing rules" });
    }
  });

  app.patch("/api/invoices/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (["date", "createdAt", "createdBy", "created_at", "created_by"].some((key) => req.body?.[key] !== undefined)) {
      return res.status(400).json({ error: "Issued bill dates and creation audit fields cannot be changed. Backdating is available for new bills only." });
    }
    if (req.body?.diagnoses !== undefined || req.body?.diagnosisEncounterId !== undefined) return res.status(400).json({ error: "Issued invoice diagnoses are immutable. Create a new invoice to change them." });
    const updated = await storage.updateInvoice(id, req.body);
    if (!updated) return res.status(404).json({ error: "Invoice not found" });
    res.json(updated);
  });

  // Emails the invoice to the patient; saves the address on the patient record when none is stored yet.
  app.post("/api/invoices/:id/email", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!isSmtpConfigured()) return res.status(503).json({ error: "Email is not set up on the server yet" });
    const inv = (await storage.getAllInvoices()).find((i) => i.id === id);
    if (!inv || !inv.patientId) return res.status(404).json({ error: "Invoice not found" });
    const patient = await storage.getPatient(inv.patientId);
    if (!patient) return res.status(404).json({ error: "Patient not found" });

    const email = String(req.body?.email || patient.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ error: "Enter a valid email address" });
    const deliverable = await checkDeliverableEmail(email);
    if (!deliverable.ok) return res.status(400).json({ error: deliverable.error });

    const t: any = inv.templateSnapshot || (await storage.getInvoiceTemplateSettings()) || defaultInvoiceTemplate;
    const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
    const money = (n: unknown) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const items = (Array.isArray(inv.items) ? inv.items : []) as any[];
    const clinic = t.clinicName || "Saivie";
    const discounts = Array.isArray(inv.discountDetails) ? (inv.discountDetails as any[]) : [];

    const rows = items.map((l) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee">${esc(l.name)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center">${esc(l.quantity)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right">${money(l.lineTotal)}</td></tr>`).join("");
    const totalsRow = (label: string, value: string, bold = false) => `<tr><td colspan="2" style="padding:4px 8px;text-align:right;${bold ? "font-weight:700" : "color:#555"}">${label}</td><td style="padding:4px 8px;text-align:right;${bold ? "font-weight:700" : ""}">${value}</td></tr>`;
    const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#222">
      <h2 style="margin-bottom:0">${esc(clinic)}</h2>
      <p style="margin:2px 0;color:#555">${esc(t.clinicAddress || "")}${t.clinicPhone ? ` · ${esc(t.clinicPhone)}` : ""}</p>
      ${t.taxRegistration ? `<p style="margin:2px 0;color:#555">Tax reg: ${esc(t.taxRegistration)}</p>` : ""}
      <hr style="border:none;border-top:1px solid #ddd;margin:14px 0"/>
      <p>Dear ${esc(patient.name)},</p>
      <p>Thank you for visiting us. Here is your invoice <strong>SAI-${inv.id}</strong> dated ${esc(inv.date)}.</p>
      ${inv.diagnoses?.length ? `<h3>Doctor-confirmed diagnoses</h3><ul>${inv.diagnoses.map((diagnosis) => `<li>${esc(diagnosis.code)} - ${esc(diagnosis.title)} (${diagnosis.primary ? "Primary" : "Secondary"}; ${esc(diagnosis.system)} ${esc(diagnosis.release)})</li>`).join("")}</ul>` : ""}
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <thead><tr style="background:#f5f5f5"><th style="padding:6px 8px;text-align:left">Item</th><th style="padding:6px 8px">Qty</th><th style="padding:6px 8px;text-align:right">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot>
          ${totalsRow("Subtotal", money(inv.subtotal))}
          ${inv.discountTotal ? totalsRow("Discounts", `−${money(inv.discountTotal)}`) : ""}
          ${inv.tax ? totalsRow("GST", money(inv.tax)) : ""}
          ${totalsRow("Total", money(inv.total), true)}
        </tfoot>
      </table>
      <p style="color:#555;font-size:13px">Payment: ${esc(inv.paymentMethod || "—")} · ${esc(inv.paymentStatus || "paid")}</p>
      ${inv.notes ? `<p style="color:#555;font-size:13px">Notes: ${esc(inv.notes)}</p>` : ""}
      ${t.footerText ? `<p style="color:#777;font-size:12px;margin-top:18px">${esc(t.footerText)}</p>` : ""}
    </div>`;
    const text = [
      `${clinic} - Invoice SAI-${inv.id} (${inv.date})`,
      ...(inv.diagnoses || []).map((diagnosis) => `${diagnosis.code} - ${diagnosis.title} (${diagnosis.primary ? "Primary" : "Secondary"}; ${diagnosis.system} ${diagnosis.release})`),
      ...items.map((l) => `${l.name} x${l.quantity}: ${money(l.lineTotal)}`),
      `Total: ${money(inv.total)}`,
      `Payment: ${inv.paymentMethod || "-"} (${inv.paymentStatus || "paid"})`,
    ].join("\n");

    try {
      await sendEmail({ to: email, subject: `Your invoice SAI-${inv.id} from ${clinic}`, text, html, ...(t.clinicEmail ? { replyTo: t.clinicEmail } : {}) });
    } catch (err) {
      console.error("Invoice email failed", id, err);
      return res.status(502).json({ error: "Could not send the email. Please check the address and try again." });
    }

    let emailSaved = false;
    if (!patient.email) {
      await storage.updatePatient(patient.id, { email });
      emailSaved = true;
    }
    res.json({ sent: true, email, emailSaved });
  });

  app.delete("/api/invoices/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const existing = (await storage.getAllInvoices()).find((inv) => inv.id === id);
    const deleted = await storage.deleteInvoice(id);
    if (!deleted) return res.status(404).json({ error: "Invoice not found" });
    if (existing && Array.isArray(existing.items)) {
      try {
        await storage.applyInvoiceStock(existing.items as any[], 1, `Returned to stock: invoice SAI-${id} deleted`);
      } catch (err) {
        console.error("Inventory restore failed for invoice", id, err);
      }
    }
    res.status(204).send();
  });

  app.get("/api/patients/:id/consent-forms", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const forms = await storage.getConsentForms(id);
    res.json(forms);
  });

  app.post("/api/patients/:id/consent-forms", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const form = await storage.createConsentForm({ ...req.body, patientId: id });
    res.status(201).json(form);
  });

  app.patch("/api/consent-forms/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateConsentForm(id, req.body);
    if (!updated) return res.status(404).json({ error: "Consent form not found" });
    res.json(updated);
  });

  app.delete("/api/consent-forms/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteConsentForm(id);
    if (!deleted) return res.status(404).json({ error: "Consent form not found" });
    res.status(204).send();
  });

  app.get("/api/patients/:id/documents", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    // Use the resolved actor, not a stale patient cookie accompanying a staff token.
    const sid = res.locals.accessPatientId;
    if (sid != null && sid !== id) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const docs = await storage.getDocuments(id);
    res.json(docs);
  });

  app.post("/api/patients/:id/documents", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const { fileData, mimeType, ...docBody } = req.body ?? {};
    let metadata = { ...(docBody.metadata ?? {}) };
    if (fileData) {
      const base64 = String(fileData).replace(/^data:[^;]+;base64,/, "");
      const resolvedType = mimeType || "image/jpeg";
      let s3Key: string | null = null;
      let storedFileData: string | null = base64;
      if (isS3Configured()) {
        const extension = resolvedType.includes("pdf") ? "pdf" : resolvedType.includes("png") ? "png" : "jpg";
        s3Key = await uploadBufferToS3(`documents/${id}/${Date.now()}.${extension}`, Buffer.from(base64, "base64"), resolvedType);
        storedFileData = null;
      }
      const stored = await storage.createPatientDocument({
        patientId: id,
        fileName: metadata.fileName || docBody.name || "prescription",
        fileData: storedFileData,
        s3Key,
        mimeType: resolvedType,
        docType: docBody.category || "prescription",
        label: docBody.name || null,
        uploadedAt: new Date().toISOString(),
      });
      metadata = { ...metadata, patientDocumentId: stored.id, s3Key };
    }
    const doc = await storage.createDocument({ ...docBody, metadata, patientId: id });
    res.status(201).json(doc);
  });

  app.get("/api/patients/:id/documents/:docId/file", async (req, res) => {
    const id = parseId(req.params.id);
    const docId = parseId(req.params.docId);
    if (!id || !docId) return res.status(400).json({ error: "Invalid ID" });
    const sid = res.locals.accessPatientId;
    if (sid != null && sid !== id) return res.status(403).json({ error: "Forbidden" });
    const doc = (await storage.getDocuments(id)).find((d) => d.id === docId);
    if (!doc) return res.status(404).json({ error: "Document not found" });
    const fileId = Number((doc.metadata as { patientDocumentId?: unknown } | null)?.patientDocumentId);
    const file = Number.isInteger(fileId) && fileId > 0 ? await storage.getPatientDocument(fileId) : undefined;
    if (!file || file.patientId !== id) return res.status(404).json({ error: "No stored file for this document" });
    res.setHeader("Cache-Control", "private, no-store");
    if (!file.s3Key && !file.fileData) return res.status(404).json({ error: "No stored file for this document" });
    let bytes: Buffer;
    try {
      bytes = file.s3Key ? await readS3ObjectAsBuffer(file.s3Key, 10 * 1024 * 1024)
        : Buffer.from(String(file.fileData).replace(/^data:[^;]+;base64,/, ""), "base64");
    } catch (error) {
      logger.error({ errorType: error instanceof Error ? error.name : "Unknown" }, "Failed to load report file");
      return res.status(502).json({ error: "Failed to load report file" });
    }
    // Only render known-safe types inline; anything else downloads so it can't run as HTML on our origin.
    const inlineTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    const mime = file.mimeType && inlineTypes.includes(file.mimeType) ? file.mimeType : "application/octet-stream";
    const safeName = String(file.fileName || "report").replace(/[^\w.\- ]+/g, "_");
    res.setHeader("Content-Type", mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `${mime === "application/octet-stream" ? "attachment" : "inline"}; filename="${safeName}"`);
    res.send(bytes);
  });

  app.patch("/api/documents/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateDocument(id, req.body);
    if (!updated) return res.status(404).json({ error: "Document not found" });
    res.json(updated);
  });

  app.delete("/api/documents/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteDocument(id);
    if (!deleted) return res.status(404).json({ error: "Document not found" });
    res.status(204).send();
  });

  app.post("/api/auth/passcode", async (req, res) => {
    const { passcode, otp } = req.body;
    if (!passcode) return res.status(400).json({ error: "Passcode required" });
    const user = await storage.getUserByPasscode(passcode);
    if (!user) return res.status(401).json({ error: "Invalid passcode" });

    // Require a registered phone on all accounts
    const phone = user.phone;
    if (!phone) {
      return res.status(403).json({ error: "No phone number registered for this account. Contact your admin to add a phone number before logging in." });
    }

    // If OTP not supplied yet, send one to the staff member's registered phone
    if (!otp) {
      const cooldown = otpCooldownRemaining(phone);
      if (cooldown > 0) {
        return res.status(429).json({ error: `Too many attempts, please wait ${cooldown} second${cooldown !== 1 ? "s" : ""} before requesting a new code.` });
      }
      const code = generateOtp();
      storeOtp(phone, code);
      try {
        const deliveryMethod = await sendOtp(phone, code, user.email);
        recordOtpSent(phone);
        const masked = otpDestination(phone, user.email, deliveryMethod);
        return res.json({ otpRequired: true, phone: masked, deliveryMethod });
      } catch (err: unknown) {
        clearOtp(phone);
        console.error("[OTP] Failed to send staff passcode OTP:", err instanceof Error ? err.message : err);
        return res.status(503).json({ error: "Failed to send verification code. Please try again." });
      }
    }

    // OTP supplied — validate it
    const passcodeOtpResult = validateOtp(phone, String(otp));
    if (passcodeOtpResult === "locked") {
      return res.status(429).json({ error: "Too many failed attempts. Your code has been invalidated — please request a new one." });
    }
    if (passcodeOtpResult !== "ok") {
      return res.status(401).json({ error: "Invalid or expired verification code" });
    }

    const providerInfo = user.role === "clinician" && user.providerId ? await onlineStore.provider(user.providerId) : null;

    res.json({
      role: user.role,
      username: user.username,
      displayName: user.displayName ?? null,
      id: user.id,
      staffToken: ["staff", "receptionist", "admin", "owner", "clinician"].includes(user.role || "") ? await issueStaffToken(user.id) : undefined,
      provider: providerInfo ? { id: providerInfo.id, name: providerInfo.name, specialty: providerInfo.specialty, role: providerInfo.role } : null,
    });
  });

  app.post("/api/auth/patient-login", async (req, res) => {
    const { phone, otp } = req.body;
    if (!phone) return res.status(400).json({ error: "Phone number is required" });
    if (!otp) return res.status(400).json({ error: "Verification code is required" });

    const normalizedPhone = phone.replace(/[\s\-\(\)]/g, "").replace(/^\+91/, "").slice(-10);
    if (normalizedPhone.length !== 10 || !/^\d{10}$/.test(normalizedPhone)) {
      return res.status(400).json({ error: "Please enter a valid 10-digit phone number" });
    }

    const patientLoginOtpResult = validateOtp(normalizedPhone, String(otp));
    if (patientLoginOtpResult === "locked") {
      return res.status(429).json({ error: "Too many failed attempts. Your code has been invalidated — please request a new one." });
    }
    if (patientLoginOtpResult !== "ok") {
      return res.status(401).json({ error: "Invalid or expired verification code" });
    }

    const allPatients = await storage.getPatients();
    const patient = allPatients.find((p: any) => {
      if (!p.phone) return false;
      const pPhone = p.phone.replace(/[\s\-\(\)]/g, "").replace(/^\+91/, "").slice(-10);
      return pPhone === normalizedPhone;
    });

    if (!patient) {
      return res.status(404).json({ error: "No patient found with this phone number. Please contact the clinic." });
    }

    (req as any).session.patientId = patient.id;

    res.json({
      success: true,
      patient: {
        id: patient.id,
        name: patient.name,
        phone: patient.phone,
        age: patient.age,
        status: patient.status,
        condition: patient.condition,
      },
    });
  });

  app.post("/api/auth/patient-logout", (req, res) => {
    (req as any).session.destroy(() => res.status(204).send());
  });

  // patientId must NOT appear in the URL (CodeQL js/sensitive-get-query).
  // Pass it via the X-Patient-Id request header instead.
  app.get("/api/patient-protocols", async (req, res) => {
    if (!await getStaffUserId(req, res)) return;
    const patientId = parseId((req.headers["x-patient-id"] as string) ?? "");
    if (!patientId) return res.status(400).json({ error: "Missing or invalid X-Patient-Id header" });
    const protocol = await storage.getPatientProtocol(patientId);
    res.json(protocol || null);
  });

  app.post("/api/patient-protocols", async (req, res) => {
    if (req.body?.chartDetails != null) {
      const chart = dietChartDetailsSchema.safeParse(req.body.chartDetails);
      if (!chart.success) return res.status(400).json({ error: "Invalid diet chart details", issues: chart.error.issues });
      req.body.chartDetails = chart.data;
    }
    const protocol = await storage.savePatientProtocol(req.body);
    res.json(protocol);
  });

  app.get("/api/analytics/fertility", async (_req, res) => {
    res.json([
      { month: 'Jan', active: 45, ovulationRate: 78, pregnancies: 4 },
      { month: 'Feb', active: 48, ovulationRate: 82, pregnancies: 5 },
      { month: 'Mar', active: 52, ovulationRate: 80, pregnancies: 6 },
      { month: 'Apr', active: 50, ovulationRate: 85, pregnancies: 4 },
      { month: 'May', active: 55, ovulationRate: 88, pregnancies: 7 },
      { month: 'Jun', active: 58, ovulationRate: 87, pregnancies: 8 },
    ]);
  });

  app.get("/api/analytics/follicle-distribution", async (_req, res) => {
    res.json([
      { size: '14-16mm', count: 12 },
      { size: '16-18mm', count: 28 },
      { size: '18-20mm', count: 45 },
      { size: '20-22mm', count: 30 },
      { size: '>22mm', count: 15 },
    ]);
  });

  app.get("/api/analytics/pregnancy-risk", async (_req, res) => {
    res.json([
      { month: 'Jan', anemia: 12, gdm: 5, hypertension: 8 },
      { month: 'Feb', anemia: 10, gdm: 6, hypertension: 7 },
      { month: 'Mar', anemia: 8, gdm: 4, hypertension: 9 },
      { month: 'Apr', anemia: 9, gdm: 5, hypertension: 6 },
      { month: 'May', anemia: 7, gdm: 4, hypertension: 5 },
      { month: 'Jun', anemia: 6, gdm: 3, hypertension: 4 },
    ]);
  });

  app.get("/api/analytics/postpartum", async (_req, res) => {
    res.json([
      { week: 1, epds: 12, physical: 40 },
      { week: 2, epds: 10, physical: 55 },
      { week: 4, epds: 8, physical: 70 },
      { week: 6, epds: 6, physical: 85 },
      { week: 8, epds: 4, physical: 92 },
      { week: 12, epds: 3, physical: 98 },
    ]);
  });

  registerOcrRoutes(app);

  app.get("/api/analytics/pcos", async (_req, res) => {
    res.json([
      { month: 'Jan', acne: 8, hirsutism: 7, weight: 75 },
      { month: 'Feb', acne: 7, hirsutism: 7, weight: 74 },
      { month: 'Mar', acne: 6, hirsutism: 6, weight: 73 },
      { month: 'Apr', acne: 5, hirsutism: 6, weight: 72 },
      { month: 'May', acne: 4, hirsutism: 5, weight: 71 },
      { month: 'Jun', acne: 3, hirsutism: 5, weight: 70 },
    ]);
  });

  app.post("/api/google-sheets/sync", async (_req, res) => {
    try {
      const sheets = await getUncachableGoogleSheetClient();
      const spreadsheetId = "1mj3hkqjoQFrckIGC9Y0Jjlh6kYIYPHBVuPKAl7k-bxo";

      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "'Form Responses 1'!A:R",
      });

      const rows = response.data.values || [];
      if (rows.length < 2) {
        return res.json({ imported: 0, skipped: 0, errors: [], message: "No data rows found" });
      }

      const headers = rows[0];
      const dataRows = rows.slice(1);

      const colIndex = (aliases: string[]) => {
        return headers.findIndex((h: string) => {
          const header = h.toLowerCase().trim();
          return aliases.some(alias => header === alias || (alias.length > 3 && header.includes(alias)));
        });
      };

      const nameIdx = colIndex(["patient name", "full name", "name"]);
      const phoneIdx = colIndex(["phone number", "mobile number", "whatsapp number", "phone", "mobile", "whatsapp"]);
      const emailIdx = colIndex(["email address", "email"]);
      const addressIdx = colIndex(["address", "location", "city"]);
      const itemsIdx = colIndex(["items", "services", "consultation details", "doctor name"]);
      const typeIdx = colIndex(["patient type"]);
      const lmpIdx = colIndex(["lmp", "last menstrual period"]);
      const heightIdx = colIndex(["height"]);
      const bpIdx = colIndex(["bp", "blood pressure"]);
      const weightIdx = colIndex(["weight"]);
      const ageIdx = colIndex(["age"]);
      const timestampIdx = colIndex(["timestamp"]);

      const existingPatients = await storage.getPatients();
      const existingProviders = await storage.getProviders(); // Automatically fetch available doctors
      const existingByPhone = new Map<string, number>();
      const existingByName = new Map<string, number>();
      for (const p of existingPatients) {
        if (p.phone) existingByPhone.set(p.phone.replace(/\D/g, ""), p.id);
        existingByName.set(p.name.toLowerCase().trim(), p.id);
      }

      const existingAppointments = await storage.getAppointments();
      const appointmentKeys = new Set(
        existingAppointments.map((a: any) => `${a.patientId}_${a.date}_${a.time}`)
      );

      const parseTimestamp = (ts: string): { date: string; time: string } | null => {
        if (!ts) return null;
        try {
          const parts = ts.split(" ");
          const dateParts = parts[0].split(/[/\-]/);
          if (dateParts.length !== 3) return null;
          // Google Forms always outputs MM/DD/YYYY — treat first part as month
          const month = dateParts[0].padStart(2, "0");
          const day = dateParts[1].padStart(2, "0");
          const year = dateParts[2].length === 2 ? "20" + dateParts[2] : dateParts[2];
          const date = `${year}-${month}-${day}`;
          const timePart = parts[1] || "00:00:00";
          const timePieces = timePart.split(":");
          const time = `${timePieces[0].padStart(2, "0")}:${(timePieces[1] || "00").padStart(2, "0")}`;
          return { date, time };
        } catch {
          return null;
        }
      }

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      let appointmentsCreated = 0;
      const errors: string[] = [];

      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const val = (idx: number) => (idx >= 0 && idx < row.length ? (row[idx] || "").trim() : "");

        const name = val(nameIdx);
        if (!name) {
          skipped++;
          continue;
        }

        const phoneRaw = val(phoneIdx).replace(/\D/g, "");
        // Strip country code if it's there
        const phone = (phoneRaw.length > 10 && phoneRaw.startsWith("91")) ? phoneRaw.slice(-10) : phoneRaw;
        
        const email = val(emailIdx);
        const address = val(addressIdx);
        const patientType = val(typeIdx);
        const lmp = val(lmpIdx);
        const height = val(heightIdx);
        const bp = val(bpIdx);
        const weightStr = val(weightIdx);
        const ageStr = val(ageIdx);
        const timestamp = val(timestampIdx);
        const items = val(itemsIdx);

        const weight = weightStr ? parseFloat(weightStr.replace(/[^\d.]/g, "")) : undefined;
        const age = ageStr ? parseInt(ageStr.replace(/\D/g, ""), 10) : undefined;
        const parsed = parseTimestamp(timestamp);

        // Fix LMP year: Google Sheets sometimes gives "2/7/0026" for "2/7/26" → fix to 2-digit → 20xx
        const fixLmpYear = (raw: string): string => {
          if (!raw) return raw;
          const parts = raw.split("/");
          if (parts.length === 3) {
            let year = parts[2].replace(/\D/g, "");
            if (year.length <= 2) year = "20" + year.padStart(2, "0");
            else if (year.length === 4 && parseInt(year) < 100) year = "20" + year.slice(-2);
            return `${parts[0]}/${parts[1]}/${year}`;
          }
          return raw;
        };
        const lmpFixed = fixLmpYear(lmp);
        
        let providerId: number | undefined = undefined;
        let appointmentReason = items;

        if (items) {
          // Look for "Dr. Divya", "Dr Divya", "Dr. Priya", etc.
          const drMatch = items.match(/Dr\.?\s*([A-Za-z]+)/i);
          if (drMatch) {
            const drName = drMatch[1].toLowerCase();
            // Map "Divya" to "Sai Dibyadarshini Bhuyan" manually since it's an alias in the sheet
            const provider = existingProviders.find(p => 
              p.name.toLowerCase().includes(drName) || 
              (drName === "divya" && p.name.toLowerCase().includes("sai"))
            );
            if (provider) {
              providerId = provider.id;
            }
          }
        }

        let existingId = phone ? existingByPhone.get(phone) : undefined;
        if (!existingId) {
          existingId = existingByName.get(name.toLowerCase().trim());
        }

        try {
          let patientId: number;

          if (existingId) {
            // Only update fields that have actual values — never blank out existing good data
            const updateData: any = {};
            if (phone) updateData.phone = phone;
            if (email) updateData.email = email;
            if (address) updateData.address = address;
            if (patientType) updateData.type = patientType;
            if (lmpFixed) updateData.lmp = lmpFixed;
            if (height) updateData.height = height;
            if (bp) updateData.bp = bp;
            if (weight && !isNaN(weight)) updateData.weight = weight;
            if (parsed?.date) updateData.lastVisit = parsed.date;
            await storage.updatePatient(existingId, updateData);
            patientId = existingId;
            updated++;
          } else {
            const patient = await storage.createPatient({
              name,
              age: age && !isNaN(age) ? age : 0,
              phone: phone || undefined,
              email: email || undefined,
              address: address || undefined,
              type: patientType || undefined,
              lmp: lmpFixed || undefined,
              height: height || undefined,
              bp: bp || undefined,
              weight: weight && !isNaN(weight) ? weight : undefined,
              lastVisit: parsed?.date || undefined,
              status: "active",
            });
            patientId = patient.id;
            if (phone) existingByPhone.set(phone, patient.id);
            existingByName.set(name.toLowerCase().trim(), patient.id);
            imported++;
            // Send welcome WhatsApp for new patients synced from Google Sheets
            if (phone) {
              whatsapp.sendWelcomeMessage(phone, name).catch(() => {});
            }
            // Auto-score new patient from sheet sync
            scorePatient(patient.id).catch(() => {});
            if (lmpFixed) generateTrimesterChecklist(patient.id).catch(() => {});
          }

          if (parsed) {
            const apptKey = `${patientId}_${parsed.date}_${parsed.time}`;
            if (!appointmentKeys.has(apptKey)) {
              await storage.createAppointment({
                patientId,
                providerId,
                date: parsed.date,
                time: parsed.time,
                type: "Consultation",
                status: "Completed",
                reason: appointmentReason || undefined,
                visitType: patientType || undefined,
                notes: bp ? `BP: ${bp}` : undefined,
                vitals: bp || weight ? { bp: bp || undefined, weight: weight || undefined, height: height || undefined } as any : undefined,
              });
              appointmentKeys.add(apptKey);
              appointmentsCreated++;
            }
          }
        } catch (err: any) {
          errors.push(`Row ${i + 2}: ${name} - ${err.message}`);
        }
      }

      res.json({
        imported,
        updated,
        skipped,
        appointmentsCreated,
        total: dataRows.length,
        errors: errors.slice(0, 10),
        message: `Sync complete: ${imported} new patients, ${updated} updated, ${appointmentsCreated} appointments created`,
      });
    } catch (err: any) {
      console.error("Google Sheets sync error:", err);
      res.status(500).json({ error: "Failed to sync from Google Sheets: " + err.message });
    }
  });

  app.get("/api/google-sheets/status", async (_req, res) => {
    try {
      const sheets = await getUncachableGoogleSheetClient();
      const spreadsheetId = "1mj3hkqjoQFrckIGC9Y0Jjlh6kYIYPHBVuPKAl7k-bxo";
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "'Form Responses 1'!A:A",
      });
      const rowCount = (response.data.values?.length || 1) - 1;
      res.json({ connected: true, rowCount });
    } catch (err: any) {
      res.json({ connected: false, rowCount: 0, error: err.message });
    }
  });

  app.get("/api/follow-up-calls", async (_req, res) => {
    await synchronizeFollowUpCalls();
    const calls = await storage.getFollowUpCalls();
    res.json(calls);
  });

  app.post("/api/follow-up-calls", async (req, res) => {
    const data = { ...req.body };
    if (typeof data.didntPickCallTime === "string" && data.didntPickCallTime.trim()) data.status = "pending";
    const call = await storage.createFollowUpCall(data);
    res.status(201).json(call);
  });

  app.patch("/api/follow-up-calls/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const data = { ...req.body };
    if (typeof data.didntPickCallTime === "string" && data.didntPickCallTime.trim()) data.status = "pending";
    const updated = await storage.updateFollowUpCall(id, data);
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  });

  app.delete("/api/follow-up-calls/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteFollowUpCall(id);
    if (!deleted) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  });

  app.post("/api/follow-up-calls/import-sheet", async (_req, res) => {
    try {
      const sheets = await getUncachableGoogleSheetClient();
      const spreadsheetId = "1y1siQnidCkQR1b3PcVJWtjleJ6AT4nsx9wCqcT_Bbxs";

      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "'Followup'!A:Q",
      });

      const rows = response.data.values || [];
      if (rows.length < 2) {
        return res.json({ imported: 0, skipped: 0, message: "No data rows found" });
      }

      const headers = rows[0];
      const dataRows = rows.slice(1);

      const colIndex = (name: string) => {
        const idx = headers.findIndex((h: string) => h.toLowerCase().trim().includes(name.toLowerCase()));
        return idx;
      };

      const consultDateIdx = colIndex("consultation date");
      const plannedIdx = colIndex("planned schedule");
      const actualIdx = colIndex("actual date");
      const nameIdx = colIndex("name");
      const lmpIdx = colIndex("lmp");
      const typeIdx = colIndex("patient type");
      const phoneIdx = colIndex("phone");
      const notesIdx = colIndex("notes");
      const feelingIdx = colIndex("how are you feeling");
      const medicineIdx = colIndex("did you get all your medicine");
      const concernIdx = colIndex("let me know if any concern");
      const crossSellIdx = colIndex("cross sell");
      const nextVisitIdx = colIndex("next visit");
      const nextMilestoneIdx = colIndex("next milestone");
      const didntPickIdx = colIndex("didnt pick call time");
      const followUpIdx = colIndex("follow up");
      const followUpDateIdx = colIndex("follow up date");

      const existingPatients = await storage.getPatients();
      const patientByPhone = new Map<string, number>();
      const patientByName = new Map<string, number>();
      for (const p of existingPatients) {
        if (p.phone) patientByPhone.set(p.phone.replace(/\D/g, ""), p.id);
        patientByName.set(p.name.toLowerCase().trim(), p.id);
      }

      const existingCalls = await storage.getFollowUpCalls();
      const existingKeys = new Set(existingCalls.map(c => `${c.patientName?.toLowerCase().trim()}_${c.actualDate || c.plannedDate}`));

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const val = (idx: number) => (idx >= 0 && idx < row.length ? (row[idx] || "").trim() : "");

        const name = val(nameIdx);
        if (!name) { skipped++; continue; }

        const phone = val(phoneIdx).replace(/\D/g, "");
        const actualDate = val(actualIdx);
        const plannedDate = val(plannedIdx);

        const key = `${name.toLowerCase().trim()}_${actualDate || plannedDate}`;
        if (existingKeys.has(key)) { skipped++; continue; }

        let patientId: number | undefined = phone ? patientByPhone.get(phone) : undefined;
        if (!patientId) patientId = patientByName.get(name.toLowerCase().trim());

        try {
          await storage.createFollowUpCall({
            patientId: patientId ?? null,
            patientName: name,
            phone: phone || null,
            patientType: val(typeIdx) || null,
            consultationDate: val(consultDateIdx) || null,
            plannedDate: plannedDate || null,
            actualDate: actualDate || null,
            lmp: val(lmpIdx) || null,
            notes: val(notesIdx) || null,
            feeling: val(feelingIdx) || null,
            gotMedicines: val(medicineIdx) || null,
            concerns: val(concernIdx) || null,
            crossSell: val(crossSellIdx) || null,
            nextVisit: val(nextVisitIdx) || null,
            nextMilestone: val(nextMilestoneIdx) || null,
            didntPickCallTime: val(didntPickIdx) || null,
            followUp: val(followUpIdx) || null,
            followUpDate: val(followUpDateIdx) || null,
            status: val(notesIdx) ? "completed" : "pending",
          });
          existingKeys.add(key);
          imported++;
        } catch (err: any) {
          errors.push(`Row ${i + 2}: ${name} - ${err.message}`);
        }
      }

      res.json({
        imported,
        skipped,
        total: dataRows.length,
        errors: errors.slice(0, 10),
        message: `Imported ${imported} follow-up call records, ${skipped} skipped`,
      });
    } catch (err: any) {
      console.error("Follow-up sheet import error:", err);
      res.status(500).json({ error: "Failed to import follow-up calls: " + err.message });
    }
  });

  app.get("/api/follow-up-calls/sheet-status", async (_req, res) => {
    try {
      const sheets = await getUncachableGoogleSheetClient();
      const spreadsheetId = "1y1siQnidCkQR1b3PcVJWtjleJ6AT4nsx9wCqcT_Bbxs";
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: "'Followup'!A:A",
      });
      const rowCount = (response.data.values?.length || 1) - 1;
      res.json({ connected: true, rowCount });
    } catch (err: any) {
      res.json({ connected: false, rowCount: 0, error: err.message });
    }
  });

  app.post("/api/google-drive/import-lab-reports", async (req, res) => {
    try {
      const autoCreate = req.body?.autoCreatePatients !== false;
      let patients = await storage.getPatients();
      const allDocs = await storage.getAllDocuments();

      const result = await importLabReports(
        patients.map(p => ({ id: p.id, name: p.name })),
        allDocs.map(d => ({ patientId: d.patientId, metadata: d.metadata })),
        (doc) => storage.createDocument(doc)
      );

      if (autoCreate && result.unmatched.length > 0) {
        const uniqueNames = Array.from(new Set(result.unmatched));
        const createdPatients: Array<{ driveName: string; patientId: number; patientName: string }> = [];

        for (const driveName of uniqueNames) {
          const nameParts = driveName.replace(/^(DR|MRS|MR|MS|MISS)\s+/i, '').trim().split(/\s+/);
          const formattedName = nameParts.map((p: string) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');

          const newPatient = await storage.createPatient({
            name: formattedName,
            age: 0,
            status: 'active',
          });
          createdPatients.push({ driveName, patientId: newPatient.id, patientName: newPatient.name });
        }

        const updatedPatients = await storage.getPatients();
        const secondResult = await importLabReports(
          updatedPatients.map(p => ({ id: p.id, name: p.name })),
          (await storage.getAllDocuments()).map(d => ({ patientId: d.patientId, metadata: d.metadata })),
          (doc) => storage.createDocument(doc)
        );

        res.json({
          ...secondResult,
          autoCreatedPatients: createdPatients,
          firstPassImported: result.imported,
        });
      } else {
        res.json(result);
      }
    } catch (err: any) {
      console.error("Google Drive import error:", err);
      res.status(500).json({ error: "Failed to import lab reports: " + err.message });
    }
  });

  registerReportOcrOriginalRoute(app, {
    authenticate: getAccessActor,
    getDocuments: (id) => storage.getDocuments(id),
    getPatientDocument: (id) => storage.getPatientDocument(id),
    getPatientDocuments: async (id) => (await pool.query<{ id: number; fileName: string; docType: string | null; uploadedAt: string }>(
      `SELECT id, file_name AS "fileName", doc_type AS "docType", uploaded_at AS "uploadedAt"
       FROM patient_documents WHERE patient_id = $1 AND lower(coalesce(doc_type, '')) = 'diagnostic'`, [id],
    )).rows,
    downloadDriveFile: downloadFileAsBuffer,
  });

  app.post("/api/patients/:id/extract-lab-results", async (req, res) => {
    try {
      const patientId = parseId(req.params.id);
      if (!patientId) return res.status(400).json({ error: "Invalid ID" });
      const patient = await storage.getPatient(patientId);
      if (!patient) return res.status(404).json({ error: "Patient not found" });

      // Link earlier auto-read results to the current pregnancy
      await pool.query(
        `INSERT INTO pregnancy_episode_records(episode_id, patient_id, lab_result_id)
         SELECT e.id, e.patient_id, l.id FROM pregnancy_episodes e
         JOIN lab_results l ON l.patient_id = e.patient_id AND l.results->>'autoRead' = 'true'
         WHERE e.patient_id = $1 AND e.details->>'status' = 'current'
           AND (coalesce(e.details->>'startDate', e.details->>'lmp') IS NULL
                OR l.date::text >= coalesce(e.details->>'startDate', e.details->>'lmp'))
         ON CONFLICT DO NOTHING`,
        [patientId],
      ).catch(() => {});

      if (process.env.TESSERACT_REPORT_READING_ENABLED === "true") {
        if (req.body?.retry === true) {
          await pool.query("UPDATE report_ocr_jobs SET state='pending', error=NULL, updated_at=now() WHERE patient_id=$1 AND state='failed'", [patientId]);
        }
        const jobs = await pool.query<{
          document_id: number | null; patient_document_id: number | null; name: string;
          state: string; raw_text: string | null; error: string | null; report_kind: string;
          drive_file_id: string | null; upload_date: string | null;
        }>(`
          SELECT j.document_id, j.patient_document_id, coalesce(d.name,p.file_name) AS name,
                 j.state, j.raw_text, j.error,
                 coalesce(d.type,'') || ' ' || coalesce(d.category,'') || ' ' || coalesce(p.label,'') AS report_kind,
                 d.metadata->>'driveFileId' AS drive_file_id, d.date::text AS upload_date
          FROM report_ocr_jobs j
          LEFT JOIN documents d ON d.id=j.document_id AND d.patient_id=j.patient_id
          LEFT JOIN patient_documents p ON p.id=j.patient_document_id AND p.patient_id=j.patient_id
          WHERE j.patient_id=$1 AND (d.id IS NOT NULL OR p.id IS NOT NULL)
          ORDER BY j.id
        `, [patientId]);
        const documents = jobs.rows.filter((job) => job.state === "ready" && job.raw_text).map((job) => ({
          id: job.document_id ?? -(job.patient_document_id!),
          name: job.name, date: extractReportDate(job.raw_text!), uploadDate: job.upload_date ?? "", results: job.patient_document_id !== null || /\b(?:lab|blood)\b/i.test(job.report_kind) ? extractReportRows(job.raw_text!) : [], rawText: job.raw_text,
          warnings: ["Unverified OCR. Check patient identity, report date and every value against the original."],
          provider: "tesseract",
          ...(job.patient_document_id ? { sourceUrl: `/api/patients/${patientId}/ocr-original/patient-document/${job.patient_document_id}/file` }
            : job.drive_file_id ? { sourceUrl: `https://drive.google.com/file/d/${encodeURIComponent(job.drive_file_id)}/view` }
            : { sourceUrl: `/api/patients/${patientId}/ocr-original/document/${job.document_id}/file` }),
        }));
        const errors = jobs.rows.filter((job) => job.state === "failed").map((job) => `${job.name}: ${job.error || "Could not read report."}`);
        const pending = jobs.rows.filter((job) => job.state === "pending" || job.state === "processing").length;
        if (pending) errors.push(`${pending} report(s) are waiting to be read. Close and reopen to refresh.`);
        res.setHeader("Cache-Control", "private, no-store");
        return res.json({ documents, errors, requiresReview: true, message: jobs.rows.length ? "Reports read for review." : "No report readings are available yet. Try again shortly." });
      }

      const allDocs = await storage.getDocuments(patientId);
      const labDocs = allDocs.filter((d: any) =>
        (d.category === "Lab Report" || d.type === "Lab Report" || d.category === "blood") &&
        (d.metadata?.driveFileId || d.metadata?.patientDocumentId),
      );

      if (labDocs.length === 0) {
        return res.json({ extracted: 0, message: "No lab report PDFs found for this patient" });
      }

      const documents = [];
      const errors: string[] = [];

      for (const doc of labDocs) {
        const metadata = doc.metadata && typeof doc.metadata === "object" ? doc.metadata as Record<string, unknown> : {};
        const driveFileId = typeof metadata.driveFileId === "string" ? metadata.driveFileId : null;
        const patientDocumentId = Number(metadata.patientDocumentId);
        const hasPatientDocument = Number.isSafeInteger(patientDocumentId) && patientDocumentId > 0;
        if (!driveFileId && !hasPatientDocument) continue;

        try {
          let reportBuffer: Buffer;
          let reportMimeType = "application/pdf";
          if (hasPatientDocument) {
            const source = await storage.getPatientDocument(patientDocumentId);
            if (!source || source.patientId !== patientId || !source.mimeType ||
              !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(source.mimeType)) {
              throw new OcrError("The uploaded lab report file could not be found.", 404);
            }
            reportMimeType = source.mimeType;
            if (source.s3Key) {
              reportBuffer = await readS3ObjectAsBuffer(source.s3Key, 7 * 1024 * 1024);
            } else if (source.fileData) {
              reportBuffer = Buffer.from(source.fileData.replace(/^data:[^;]+;base64,/, ""), "base64");
              if (reportBuffer.length > 7 * 1024 * 1024) {
                throw new OcrError("File too large for processing.", 413);
              }
            } else {
              throw new OcrError("The uploaded lab report file could not be found.", 404);
            }
          } else {
            if (!driveFileId) throw new OcrError("The original lab report could not be found.", 404);
            reportBuffer = await downloadFileAsBuffer(driveFileId, 7 * 1024 * 1024);
          }
          if (!reportBuffer.length) throw new OcrError("The uploaded lab report is empty.", 400);
          const base64Report = reportBuffer.toString('base64');

          if (reportBuffer.length > 7 * 1024 * 1024) {
            errors.push(`File too large for processing: ${doc.name} (${(reportBuffer.length / 1024 / 1024).toFixed(1)} MB)`);
            continue;
          }

          const reading = await scanClinicalDocument(base64Report, reportMimeType, "blood");
          documents.push({
            id: doc.id, name: doc.name, date: reading.date, uploadDate: typeof doc.date === "string" ? doc.date : "",
            sourceUrl: hasPatientDocument
              ? `/api/patients/${patientId}/documents/${doc.id}/file`
              : `https://drive.google.com/file/d/${encodeURIComponent(driveFileId!)}/view`,
            results: reading.results, rawText: reading.rawText, warnings: reading.warnings,
            provider: reading.provider,
          });
        } catch (error) {
          console.error("Lab document reading failed:", { documentId: doc.id });
          errors.push(`Could not read document ${doc.id}: ${error instanceof Error ? error.message : "Document processing failed."}`);
        }
      }
      res.json({
        documents,
        requiresReview: true,
        documentsProcessed: labDocs.length,
        errors,
        message: "Reports read for review. No lab results have been saved.",
      });
    } catch (err: any) {
      console.error("Lab extraction error:", err);
      res.status(500).json({ error: "Failed to extract lab results: " + err.message });
    }
  });

  // ── Risk Intelligence Endpoints ──────────────────────────────────────────

  app.post("/api/patients/:id/risk-score", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const patient = await storage.getPatient(id);
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    const result = await scorePatient(id);
    if (!result) return res.status(500).json({ error: "Risk scoring failed" });
    res.json(result);
  });

  app.post("/api/patients/batch-risk-score", async (req, res) => {
    const patientIds = Array.isArray(req.body?.patientIds) ? req.body.patientIds.map(Number).filter(Boolean) : undefined;
    const result = await batchScorePatients(patientIds);
    res.json(result);
  });

  app.post("/api/patients/:id/trimester-checklist", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const patient = await storage.getPatient(id);
    if (!patient) return res.status(404).json({ error: "Patient not found" });
    if (!patient.lmp) return res.status(400).json({ error: "LMP not recorded for this patient" });
    const result = await generateTrimesterChecklist(id);
    if (!result) return res.status(500).json({ error: "Checklist generation failed" });
    res.json(result);
  });

  // ── Inventory ─────────────────────────────────────────────────────────────

  app.get("/api/inventory", async (_req, res) => {
    res.json((await storage.getInventoryItems()).map(withoutCost));
  });

  // Purchase / lab cost prices are owner-only and never included in the public lists.
  app.get("/api/owner/costs", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const [inventory, catalog] = await Promise.all([storage.getInventoryItems(), storage.getBillingCatalog()]);
    const toMap = (rows: { id: number; costPrice: number | null }[]) =>
      Object.fromEntries(rows.filter((r) => r.costPrice != null).map((r) => [r.id, r.costPrice]));
    res.json({ inventory: toMap(inventory), catalog: toMap(catalog) });
  });

  app.put("/api/owner/costs/:kind/:id", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const raw = req.body?.costPrice;
    const costPrice = raw === null || raw === "" || raw === undefined ? null : Number(raw);
    if (costPrice !== null && (!Number.isFinite(costPrice) || costPrice < 0)) return res.status(400).json({ error: "Invalid cost price" });
    let updated;
    if (req.params.kind === "inventory") updated = await storage.updateInventoryItem(id, { costPrice });
    else if (req.params.kind === "catalog") updated = await storage.updateBillingCatalogItem(id, { costPrice });
    else return res.status(400).json({ error: "Invalid kind" });
    if (!updated) return res.status(404).json({ error: "Item not found" });
    res.json({ id, costPrice });
  });

  app.post("/api/inventory", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const name = String(req.body?.name || "").trim();
    if (!name) return res.status(400).json({ error: "Name is required" });
    const taxRate = Number(req.body?.taxRate ?? 0);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return res.status(400).json({ error: "Invalid tax rate" });
    const primeDiscountPercent = parseProductDiscountPercent(req.body?.primeDiscountPercent ?? 0);
    const nonPrimeDiscountPercent = parseProductDiscountPercent(req.body?.nonPrimeDiscountPercent ?? 0);
    if (primeDiscountPercent === null || nonPrimeDiscountPercent === null) return res.status(400).json({ error: "Product discounts must be between 0 and 100%" });
    const item = await storage.createInventoryItem({
      name,
      category: req.body.category || "Supplement",
      taxRate,
      unit: req.body.unit || "units",
      quantity: Math.max(0, Number(req.body.quantity) || 0),
      lowStockThreshold: Math.max(0, Number(req.body.lowStockThreshold) || 0),
      batchNumber: req.body.batchNumber || null,
      expiryDate: req.body.expiryDate || null,
      supplier: req.body.supplier || null,
      notes: req.body.notes || null,
      sellingPrice: parseCost(req.body.sellingPrice),
      costPrice: parseCost(req.body.costPrice),
      primeDiscountPercent,
      nonPrimeDiscountPercent,
      isActive: true,
    });
    res.status(201).json(item);
  });

  app.patch("/api/inventory/:id", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const { name, category, unit, lowStockThreshold, batchNumber, expiryDate, supplier, notes, isActive } = req.body || {};
    if (req.body?.taxRate !== undefined) {
      const taxRate = Number(req.body.taxRate);
      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return res.status(400).json({ error: "Invalid tax rate" });
    }
    const primeDiscountPercent = req.body?.primeDiscountPercent === undefined ? undefined : parseProductDiscountPercent(req.body.primeDiscountPercent);
    const nonPrimeDiscountPercent = req.body?.nonPrimeDiscountPercent === undefined ? undefined : parseProductDiscountPercent(req.body.nonPrimeDiscountPercent);
    if (primeDiscountPercent === null || nonPrimeDiscountPercent === null) return res.status(400).json({ error: "Product discounts must be between 0 and 100%" });
    const data: Record<string, unknown> = { name, category, unit, batchNumber, expiryDate: expiryDate || null, supplier, notes, isActive };
    if (req.body?.taxRate !== undefined) data.taxRate = Number(req.body.taxRate);
    if (req.body?.sellingPrice !== undefined) data.sellingPrice = parseCost(req.body.sellingPrice);
    if (req.body?.costPrice !== undefined) data.costPrice = parseCost(req.body.costPrice);
    if (primeDiscountPercent !== undefined) data.primeDiscountPercent = primeDiscountPercent;
    if (nonPrimeDiscountPercent !== undefined) data.nonPrimeDiscountPercent = nonPrimeDiscountPercent;
    if (lowStockThreshold !== undefined) data.lowStockThreshold = Math.max(0, Number(lowStockThreshold) || 0);
    Object.keys(data).forEach((k) => data[k] === undefined && delete data[k]);
    const updated = await storage.updateInventoryItem(id, data);
    if (!updated) return res.status(404).json({ error: "Item not found" });
    res.json(updated);
  });

  app.post("/api/inventory/:id/adjust", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const change = Number(req.body?.change);
    if (!Number.isFinite(change) || change === 0) return res.status(400).json({ error: "A non-zero change is required" });
    const updated = await storage.adjustInventoryItem(id, change, req.body?.reason);
    if (!updated) return res.status(404).json({ error: "Item not found" });
    res.json(updated);
  });

  app.get("/api/inventory/:id/movements", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const item = (await storage.getInventoryItems()).find((inventoryItem) => inventoryItem.id === id);
    if (!item) return res.status(404).json({ error: "Inventory item not found" });
    res.json(await storage.getInventoryMovements(id));
  });

  app.delete("/api/inventory/:id", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteInventoryItem(id);
    if (!deleted) return res.status(404).json({ error: "Item not found" });
    res.status(204).send();
  });

  // ── Diagnostic referrals (scans sent to partner centres, commission earned) ──

  const todayLocal = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const addMonthsToDate = (value: string, months: number) => {
    const [year, month, day] = value.split("-").map(Number);
    const result = new Date(year, month - 1 + months, 1);
    const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(day, lastDay));
    return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, "0")}-${String(result.getDate()).padStart(2, "0")}`;
  };
  const addDaysToDate = (value: string, days: number) => {
    const [year, month, day] = value.split("-").map(Number);
    const result = new Date(year, month - 1, day + days);
    return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, "0")}-${String(result.getDate()).padStart(2, "0")}`;
  };
  const dayDifference = (from: string, to: string) => {
    const [fy, fm, fd] = from.split("-").map(Number);
    const [ty, tm, td] = to.split("-").map(Number);
    return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
  };
  const vaccinationActor = async (req: Request, res: Response, managersOnly = false) => {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await getAccessActor(req, res);
    if (!actor) {
      if (!res.headersSent) res.status(401).json({ error: "Authentication required" });
      return null;
    }
    const allowed = managersOnly ? canManageVaccinationSchedules(actor) : canUseVaccinationWorkflow(actor);
    if (!allowed) {
      res.status(403).json({ error: managersOnly ? "Doctor or owner access required" : "Doctor or receptionist access required" });
      return null;
    }
    return actor;
  };
  const validVaccinationDate = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value &&
    value <= todayLocal();
  const recordVaccinationDose = async (
    patientId: number,
    scheduleId: number,
    doseNumber: number,
    administeredDate: string,
    requestedEpisodeId?: number,
  ) => {
    if (!validVaccinationDate(administeredDate)) throw Object.assign(new Error("Enter a valid administered date that is not in the future"), { status: 400 });
    const [patient, schedules] = await Promise.all([storage.getPatient(patientId), storage.getVaccinationSchedules()]);
    if (!patient) throw Object.assign(new Error("Patient not found"), { status: 404 });
    const schedule = schedules.find((item) => item.id === scheduleId && item.isActive);
    if (!schedule) throw Object.assign(new Error("Active vaccination schedule not found"), { status: 404 });
    const doseCount = schedule.eligibility === "pregnancy"
      ? (Array.isArray(schedule.doseGestationalWeeks) ? schedule.doseGestationalWeeks.length : 0)
      : (Array.isArray(schedule.doseOffsetsMonths) ? schedule.doseOffsetsMonths.length : 0);
    if (!Number.isInteger(doseNumber) || doseNumber < 1 || doseNumber > doseCount) {
      throw Object.assign(new Error("Dose number is outside this schedule"), { status: 400 });
    }
    let pregnancyEpisodeId: number | null = null;
    if (schedule.eligibility === "pregnancy") {
      const currentEpisode = requestedEpisodeId
        ? await pool.query<{ id: number; pregnancyStartDate: string | null }>(
          `SELECT id, COALESCE(details->>'startDate', details->>'lmp') AS "pregnancyStartDate"
           FROM pregnancy_episodes WHERE id=$1 AND patient_id=$2 AND details->>'status'='current'`,
          [requestedEpisodeId, patientId],
        )
        : await pool.query<{ id: number; pregnancyStartDate: string | null }>(
          `SELECT id, COALESCE(details->>'startDate', details->>'lmp') AS "pregnancyStartDate"
           FROM pregnancy_episodes WHERE patient_id=$1 AND details->>'status'='current'`,
          [patientId],
        );
      if (!currentEpisode.rowCount) throw Object.assign(new Error("A saved current pregnancy episode is required to record this dose"), { status: 409 });
      pregnancyEpisodeId = currentEpisode.rows[0].id;
      const pregnancyStartDate = currentEpisode.rows[0].pregnancyStartDate?.slice(0, 10);
      if (pregnancyStartDate && administeredDate < pregnancyStartDate) {
        throw Object.assign(new Error("The administered date cannot be before this pregnancy"), { status: 400 });
      }
    } else if (requestedEpisodeId !== undefined) {
      throw Object.assign(new Error("Only pregnancy vaccine doses can be linked to a pregnancy"), { status: 400 });
    }
    return storage.createVaccinationRecord({
      patientId,
      scheduleId,
      doseNumber,
      administeredDate,
      pregnancyEpisodeId,
      createdAt: new Date().toISOString(),
    });
  };

  app.get("/api/vaccination-schedules", async (_req, res) => {
    res.json(await storage.getVaccinationSchedules());
  });

  const parseVaccinationSchedule = (body: any) => {
    const vaccineName = String(body?.vaccineName || "").trim();
    const eligibility = body?.eligibility === "pregnancy" ? "pregnancy" : body?.eligibility === "age" ? "age" : "";
    const lead = Number(body?.reminderLeadDays ?? 7);
    const offsets: number[] = Array.isArray(body?.doseOffsetsMonths)
      ? body.doseOffsetsMonths.map((value: unknown) => typeof value === "number" ? value : Number.NaN)
      : [];
    const weeks: number[] = Array.isArray(body?.doseGestationalWeeks)
      ? body.doseGestationalWeeks.map((value: unknown) => typeof value === "number" ? value : Number.NaN)
      : [];
    const minAge = body?.minAge === "" || body?.minAge == null ? null : Number(body.minAge);
    const maxAge = body?.maxAge === "" || body?.maxAge == null ? null : Number(body.maxAge);
    if (!vaccineName || vaccineName.length > 120) throw new Error("Enter a vaccine name up to 120 characters");
    if (!eligibility) throw new Error("Choose age-based or pregnancy-based eligibility");
    if (!Number.isInteger(lead) || lead < 0 || lead > 60) throw new Error("Reminder lead time must be 0 to 60 days");
    if (eligibility === "age") {
      if (minAge !== null && (!Number.isFinite(minAge) || minAge < 0 || minAge > 120)) throw new Error("Minimum age must be 0 to 120");
      if (maxAge !== null && (!Number.isFinite(maxAge) || maxAge < 0 || maxAge > 120)) throw new Error("Maximum age must be 0 to 120");
      if (minAge !== null && maxAge !== null && minAge > maxAge) throw new Error("Minimum age must not exceed maximum age");
      if (!offsets.length || offsets.length > 10 || offsets.some((n) => !Number.isInteger(n) || n < 0 || n > 120) || offsets[0] !== 0 || offsets.some((n, i) => i > 0 && n <= offsets[i - 1])) {
        throw new Error("Enter 1 to 10 increasing dose month offsets, starting with 0 (for example 0, 2, 6)");
      }
      return { vaccineName, eligibility, minAge, maxAge, doseOffsetsMonths: offsets, doseGestationalWeeks: [], reminderLeadDays: lead };
    }
    if (!weeks.length || weeks.length > 10 || weeks.some((n) => !Number.isInteger(n) || n < 1 || n > 42) || weeks.some((n, i) => i > 0 && n <= weeks[i - 1])) {
      throw new Error("Enter 1 to 10 increasing gestational weeks from 1 to 42");
    }
    return { vaccineName, eligibility, minAge: null, maxAge: null, doseOffsetsMonths: [], doseGestationalWeeks: weeks, reminderLeadDays: lead };
  };

  app.post("/api/vaccination-schedules", async (req, res) => {
    if (!(await vaccinationActor(req, res, true))) return;
    try {
      res.status(201).json(await storage.createVaccinationSchedule({ ...parseVaccinationSchedule(req.body), isActive: true }));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid vaccination schedule" });
    }
  });

  app.patch("/api/vaccination-schedules/:id", async (req, res) => {
    if (!(await vaccinationActor(req, res, true))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    try {
      const data = parseVaccinationSchedule(req.body);
      if (req.body?.isActive !== undefined) Object.assign(data, { isActive: !!req.body.isActive });
      const updated = await storage.updateVaccinationSchedule(id, data);
      if (!updated) return res.status(404).json({ error: "Vaccination schedule not found" });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid vaccination schedule" });
    }
  });

  app.delete("/api/vaccination-schedules/:id", async (req, res) => {
    if (!(await vaccinationActor(req, res, true))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteVaccinationSchedule(id);
    if (!deleted) return res.status(404).json({ error: "Vaccination schedule not found" });
    res.status(204).send();
  });

  app.get("/api/vaccination-reminders", async (req, res) => {
    if (!(await vaccinationActor(req, res))) return;
    const [patients, schedules, records] = await Promise.all([
      storage.getPatients(), storage.getVaccinationSchedules(), storage.getVaccinationRecords(),
    ]);
    const currentEpisodes = await pool.query<{ id: number; patientId: number; lmp: string | null }>(
      "SELECT id, patient_id AS \"patientId\", details->>'lmp' AS lmp FROM pregnancy_episodes WHERE details->>'status'='current'",
    );
    const currentEpisodeByPatient = new Map(currentEpisodes.rows.map((episode) => [episode.patientId, episode]));
    const today = todayLocal();
    const recordsBySeries = new Map<string, typeof records>();
    for (const record of records) {
      const key = `${record.patientId}:${record.scheduleId}:${record.pregnancyEpisodeId ?? "patient"}`;
      recordsBySeries.set(key, [...(recordsBySeries.get(key) || []), record]);
    }
    const reminders: Array<Record<string, unknown>> = [];
    for (const schedule of schedules.filter((item) => item.isActive)) {
      const scheduleDoses = schedule.eligibility === "pregnancy"
        ? (Array.isArray(schedule.doseGestationalWeeks) ? schedule.doseGestationalWeeks.map(Number) : [])
        : (Array.isArray(schedule.doseOffsetsMonths) ? schedule.doseOffsetsMonths.map(Number) : []);
      if (!scheduleDoses.length) continue;
      for (const patient of patients) {
        const pregnancyEpisodeId = schedule.eligibility === "pregnancy" ? currentEpisodeByPatient.get(patient.id)?.id : undefined;
        if (schedule.eligibility === "pregnancy" && !pregnancyEpisodeId) continue;
        const seriesEpisode = pregnancyEpisodeId ?? "patient";
        const patientRecords = recordsBySeries.get(`${patient.id}:${schedule.id}:${seriesEpisode}`) || [];
        const recordedDoses = new Set(patientRecords.map((record) => record.doseNumber));
        const nextDoseIndex = scheduleDoses.findIndex((_, index) => !recordedDoses.has(index + 1));
        if (nextDoseIndex < 0) continue;
        const nextDose = nextDoseIndex + 1;
        let dueDate: string | null = null;
        if (schedule.eligibility === "pregnancy") {
          const currentEpisode = currentEpisodeByPatient.get(patient.id);
          if (!currentEpisode?.lmp) continue;
          const lmpDate = String(currentEpisode.lmp).slice(0, 10);
          const weeksPregnant = Math.floor(dayDifference(lmpDate, today) / 7);
          if (weeksPregnant < 0 || weeksPregnant > 42) continue;
          dueDate = addDaysToDate(lmpDate, scheduleDoses[nextDose - 1] * 7);
        } else {
          const age = Number(patient.age);
          if (!Number.isFinite(age) || (schedule.minAge != null && age < schedule.minAge) || (schedule.maxAge != null && age > schedule.maxAge)) continue;
          dueDate = patientRecords.length
            ? addMonthsToDate(String(patientRecords[0].administeredDate).slice(0, 10), scheduleDoses[nextDose - 1])
            : today;
        }
        if (!dueDate) continue;
        const daysUntilDue = dayDifference(today, dueDate);
        if (daysUntilDue > schedule.reminderLeadDays) continue;
        reminders.push({
          patientId: patient.id,
          patientName: patient.name,
          phone: patient.phone,
          scheduleId: schedule.id,
          vaccineName: schedule.vaccineName,
          doseNumber: nextDose,
          doseCount: scheduleDoses.length,
          dueDate,
          daysUntilDue,
          status: daysUntilDue < 0 ? "overdue" : daysUntilDue === 0 ? "due" : "upcoming",
        });
      }
    }
    reminders.sort((a, b) => Number(a.daysUntilDue) - Number(b.daysUntilDue) || String(a.patientName).localeCompare(String(b.patientName)));
    res.json(reminders);
  });

  registerHpvStatusRoute(app, {
    authenticate: getAccessActor,
    clinicStatuses: async (ids) => {
      const [schedules, records] = await Promise.all([storage.getVaccinationSchedules(), storage.getVaccinationRecords()]);
      return hpvClinicStatuses(ids, schedules, records);
    },
    surveyAnswers: async (ids) => (await pool.query<{ id: number; answer: string | null }>(
      "SELECT id, history->'onboarding'->'gyn'->>'hpvVaccine' AS answer FROM patients WHERE id = ANY($1::int[])", [ids],
    )).rows,
  });

  app.get("/api/vaccination-records", async (req, res) => {
    const actor = await vaccinationActor(req, res);
    if (!actor) return;
    const patientId = parseId(typeof req.query.patientId === "string" ? req.query.patientId : "");
    if (!patientId) return res.status(400).json({ error: "Valid patientId is required" });
    const schedules = await storage.getVaccinationSchedules();
    const pregnancyScheduleIds = new Set(schedules.filter((schedule) => schedule.eligibility === "pregnancy").map((schedule) => schedule.id));
    const records = (await storage.getVaccinationRecords()).filter((record) => record.patientId === patientId);
    res.json("role" in actor && ["receptionist", "staff"].includes(actor.role)
      ? records.filter((record) => pregnancyScheduleIds.has(record.scheduleId))
      : records);
  });

  app.post("/api/vaccination-records", async (req, res) => {
    if (!(await vaccinationActor(req, res))) return;
    const patientId = parseId(req.body?.patientId);
    const scheduleId = parseId(req.body?.scheduleId);
    const doseNumber = Number(req.body?.doseNumber);
    const administeredDate = String(req.body?.administeredDate || todayLocal());
    const requestedEpisodeId = req.body?.episodeId === undefined ? undefined : parseId(req.body.episodeId);
    if (!patientId || !scheduleId || !Number.isInteger(doseNumber) || doseNumber < 1 || (req.body?.episodeId !== undefined && !requestedEpisodeId)) {
      return res.status(400).json({ error: "Invalid vaccination dose details" });
    }
    try {
      res.status(201).json(await recordVaccinationDose(patientId, scheduleId, doseNumber, administeredDate, requestedEpisodeId ?? undefined));
    } catch (err: any) {
      if (err?.code === "23505") return res.status(409).json({ error: "This dose is already recorded" });
      const status = err && typeof err === "object" && "status" in err && typeof err.status === "number" ? err.status : 500;
      if (status !== 500) return res.status(status).json({ error: err.message });
      throw err;
    }
  });

  app.get("/api/patients/:id/pregnancy-vaccines", async (req, res) => {
    if (!(await vaccinationActor(req, res))) return;
    const patientId = parseId(req.params.id);
    if (!patientId) return res.status(400).json({ error: "Invalid patient ID" });
    if (!(await storage.getPatient(patientId))) return res.status(404).json({ error: "Patient not found" });
    const [episodeResult, schedules, records] = await Promise.all([
      pool.query<{ id: number; number: number; status: "current" | "past"; lmp: string | null }>(
        `SELECT id, (details->>'number')::int AS number, details->>'status' AS status, details->>'lmp' AS lmp
         FROM pregnancy_episodes WHERE patient_id=$1 ORDER BY (details->>'number')::int DESC, id DESC`,
        [patientId],
      ),
      storage.getVaccinationSchedules(),
      storage.getVaccinationRecords(),
    ]);
    const episodes = episodeResult.rows;
    res.json({
      currentEpisode: episodes.find((episode) => episode.status === "current") ?? null,
      episodes,
      schedules: schedules.filter((schedule) => schedule.eligibility === "pregnancy"),
      records: records.filter((record) => record.patientId === patientId && schedules.some((schedule) => schedule.id === record.scheduleId && schedule.eligibility === "pregnancy")),
    });
  });

  app.post("/api/patients/:id/pregnancy-vaccines", async (req, res) => {
    if (!(await vaccinationActor(req, res))) return;
    const patientId = parseId(req.params.id);
    const scheduleId = parseId(req.body?.scheduleId);
    const episodeId = parseId(req.body?.episodeId);
    const doseNumber = Number(req.body?.doseNumber);
    const administeredDate = String(req.body?.administeredDate || "");
    if (!patientId || !scheduleId || !episodeId || !Number.isInteger(doseNumber) || doseNumber < 1) {
      return res.status(400).json({ error: "Invalid pregnancy vaccine dose details" });
    }
    try {
      const record = await recordVaccinationDose(patientId, scheduleId, doseNumber, administeredDate, episodeId);
      res.status(201).json(record);
    } catch (err: any) {
      if (err?.code === "23505") return res.status(409).json({ error: "This dose is already recorded for this pregnancy" });
      const status = err && typeof err === "object" && "status" in err && typeof err.status === "number" ? err.status : 500;
      if (status !== 500) return res.status(status).json({ error: err.message });
      throw err;
    }
  });

  const publicReferral = (r: any, partnerNames: Map<number, string>, patientNames: Map<number, string>) => {
    const { commissionPercent: _p, commissionAmount: _a, ...rest } = r;
    return { ...rest, partnerName: partnerNames.get(r.partnerId) || "Unknown", patientName: patientNames.get(r.patientId) || "Unknown" };
  };

  app.get("/api/referral-partners", async (_req, res) => {
    const partners = await storage.getReferralPartners();
    res.json(partners.filter((p) => p.isActive).map(({ id, name }) => ({ id, name })));
  });

  // Loads a known centre rate card (e.g. SP Diagnostic USG) once; afterwards the owner's edits are left alone.
  const seedKnownRateCard = async (partner: { id: number; name: string; priceListSeeded?: boolean | null }) => {
    if (partner.priceListSeeded) return;
    const card = knownRateCard(partner.name);
    if (!card) return;
    const existing = new Set((await storage.getReferralPartnerServices(partner.id)).map((s) => s.name.toLowerCase()));
    await storage.upsertReferralPartnerServices(partner.id, card.filter((r) => !existing.has(r.name.toLowerCase())));
    await storage.updateReferralPartner(partner.id, { priceListSeeded: true });
  };
  try {
    for (const partner of await storage.getReferralPartners()) await seedKnownRateCard(partner);
  } catch (err) {
    console.error("Referral rate card seed failed:", err);
  }

  app.get("/api/referral-partners/:id/services", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const services = await storage.getReferralPartnerServices(id);
    res.json(services.filter((s) => s.isActive).map(({ id: sid, name, price }) => ({ id: sid, name, price })));
  });

  app.get("/api/owner/referral-partners/:id/services", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    res.json(await storage.getReferralPartnerServices(id));
  });

  // Body: { rows: [{ name, price }] } or { text } (pasted "Name 1200" lines). Existing names get the new price.
  app.post("/api/owner/referral-partners/:id/services", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!(await storage.getReferralPartners()).some((p) => p.id === id)) return res.status(404).json({ error: "Partner not found" });
    const input: unknown[] = Array.isArray(req.body?.rows) ? req.body.rows : parseRateCardText(String(req.body?.text || ""));
    const rows = new Map<string, { name: string; price: number }>();
    for (const r of input as { name?: unknown; price?: unknown }[]) {
      const name = String(r?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
      const price = Number(r?.price);
      if (!name || !Number.isFinite(price) || price < 0) return res.status(400).json({ error: `Invalid row: ${name || "(no name)"}` });
      rows.set(name.toLowerCase(), { name, price });
    }
    if (!rows.size) return res.status(400).json({ error: "Add at least one scan with a price" });
    const existing = await storage.getReferralPartnerServices(id);
    const byLower = new Map(existing.map((s) => [s.name.toLowerCase(), s.name]));
    const normalized = Array.from(rows.values()).map((r) => ({ name: byLower.get(r.name.toLowerCase()) ?? r.name, price: r.price }));
    res.status(201).json(await storage.upsertReferralPartnerServices(id, normalized));
  });

  app.patch("/api/owner/referral-partner-services/:id", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const data: Record<string, unknown> = {};
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).replace(/\s+/g, " ").trim().slice(0, 120);
      if (!name) return res.status(400).json({ error: "Name is required" });
      data.name = name;
    }
    if (req.body?.price !== undefined) {
      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price < 0) return res.status(400).json({ error: "Price must be 0 or more" });
      data.price = price;
    }
    if (req.body?.isActive !== undefined) data.isActive = !!req.body.isActive;
    try {
      const updated = await storage.updateReferralPartnerService(id, data);
      if (!updated) return res.status(404).json({ error: "Scan not found" });
      res.json(updated);
    } catch (err: any) {
      if (err?.code === "23505") return res.status(409).json({ error: "This centre already has a scan with that name" });
      throw err;
    }
  });

  app.delete("/api/owner/referral-partner-services/:id", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    if (!(await storage.deleteReferralPartnerService(id))) return res.status(404).json({ error: "Scan not found" });
    res.status(204).send();
  });

  app.get("/api/owner/referral-partners", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    res.json(await storage.getReferralPartners());
  });

  app.post("/api/owner/referral-partners", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const name = String(req.body?.name || "").trim();
    const pct = Number(req.body?.commissionPercent);
    if (!name) return res.status(400).json({ error: "Name is required" });
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return res.status(400).json({ error: "Commission must be between 0 and 100" });
    const created = await storage.createReferralPartner({ name, commissionPercent: pct, isActive: true });
    await seedKnownRateCard(created);
    res.status(201).json(created);
  });

  app.patch("/api/owner/referral-partners/:id", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const data: Record<string, unknown> = {};
    if (req.body?.name !== undefined) data.name = String(req.body.name).trim();
    if (req.body?.isActive !== undefined) data.isActive = !!req.body.isActive;
    if (req.body?.commissionPercent !== undefined) {
      const pct = Number(req.body.commissionPercent);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) return res.status(400).json({ error: "Commission must be between 0 and 100" });
      data.commissionPercent = pct;
    }
    const updated = await storage.updateReferralPartner(id, data);
    if (!updated) return res.status(404).json({ error: "Partner not found" });
    if (data.name !== undefined) await seedKnownRateCard(updated);
    res.json(updated);
  });

  app.delete("/api/owner/referral-partners/:id", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    await storage.deleteReferralPartner(id);
    res.status(204).send();
  });

  // Staff view: no commission figures
  app.get("/api/diagnostic-referrals", async (_req, res) => {
    const [rows, partners, patients] = await Promise.all([storage.getDiagnosticReferrals(), storage.getReferralPartners(), storage.getPatients()]);
    const partnerNames = new Map(partners.map((p) => [p.id, p.name]));
    const patientNames = new Map(patients.map((p: any) => [p.id, p.name]));
    res.json(rows.map((r) => publicReferral(r, partnerNames, patientNames)));
  });

  app.post("/api/patients/:id/diagnostic-referrals", async (req, res) => {
    const patientId = parseId(req.params.id);
    if (!patientId) return res.status(400).json({ error: "Invalid ID" });
    const partnerId = Number(req.body?.partnerId);
    const serviceName = String(req.body?.serviceName || "").trim();
    if (!partnerId || !serviceName) return res.status(400).json({ error: "Partner and scan name are required" });
    const partner = (await storage.getReferralPartners()).find((p) => p.id === partnerId && p.isActive);
    if (!partner) return res.status(400).json({ error: "Unknown referral partner" });
    const created = await storage.createDiagnosticReferral({
      patientId,
      appointmentId: req.body?.appointmentId ? Number(req.body.appointmentId) : null,
      partnerId,
      serviceName,
      catalogItemId: req.body?.catalogItemId ? Number(req.body.catalogItemId) : null,
      basePrice: Math.max(0, Number(req.body?.basePrice) || 0),
      status: "referred",
      referredAt: req.body?.date || todayLocal(),
      notes: req.body?.notes || null,
    });
    res.status(201).json(publicReferral(created, new Map([[partner.id, partner.name]]), new Map()));
  });

  // Commission is locked in (percentage snapshot) when the report is received.
  app.patch("/api/diagnostic-referrals/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const status = req.body?.status;
    if (!["referred", "report_received", "cancelled"].includes(status)) return res.status(400).json({ error: "Invalid status" });
    const existing = await storage.getDiagnosticReferral(id);
    if (!existing) return res.status(404).json({ error: "Referral not found" });
    const data: Record<string, unknown> = { status };
    if (status === "report_received") {
      const partner = (await storage.getReferralPartners()).find((p) => p.id === existing.partnerId);
      const pct = partner?.commissionPercent ?? 0;
      data.reportReceivedAt = req.body?.receivedDate || todayLocal();
      data.commissionPercent = pct;
      data.commissionAmount = Math.round(existing.basePrice * pct) / 100;
    } else {
      data.reportReceivedAt = null;
      data.commissionPercent = null;
      data.commissionAmount = null;
    }
    const updated = await storage.updateDiagnosticReferral(id, data);
    const { commissionPercent: _p, commissionAmount: _a, ...rest } = updated!;
    res.json(rest);
  });

  app.get("/api/owner/referral-summary", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const [rows, partners, patients] = await Promise.all([storage.getDiagnosticReferrals(), storage.getReferralPartners(), storage.getPatients()]);
    const partnerNames = new Map(partners.map((p) => [p.id, p.name]));
    const patientNames = new Map(patients.map((p: any) => [p.id, p.name]));
    const earned = rows.filter((r) => r.status === "report_received");
    const byMonth: Record<string, { month: string; count: number; billed: number; commission: number }> = {};
    for (const r of earned) {
      const month = (r.reportReceivedAt || r.referredAt).slice(0, 7);
      byMonth[month] ??= { month, count: 0, billed: 0, commission: 0 };
      byMonth[month].count += 1;
      byMonth[month].billed += r.basePrice;
      byMonth[month].commission += r.commissionAmount || 0;
    }
    res.json({
      months: Object.values(byMonth).sort((a, b) => b.month.localeCompare(a.month)),
      referrals: rows.map((r) => ({ ...r, partnerName: partnerNames.get(r.partnerId) || "Unknown", patientName: patientNames.get(r.patientId) || "Unknown" })),
    });
  });

  // ── Bulk catalog import (MRP + B2B price from a lab's rate card) ──────────

  const normalizeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

  app.post("/api/owner/catalog-import", async (req, res) => {
    if (!(await requireInvoiceTemplateOwner(req, res))) return;
    const input = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!input.length || input.length > 1000) return res.status(400).json({ error: "Provide between 1 and 1000 rows" });
    const apply = req.body?.apply === true;
    const updateMrp = req.body?.updateMrp === true;
    const category = String(req.body?.category || "Lab Test").trim() || "Lab Test";

    const catalog = await storage.getBillingCatalog();
    const byName = new Map(catalog.map((c) => [normalizeName(c.name), c]));
    const results: any[] = [];
    const seen = new Set<string>();

    for (const raw of input) {
      const name = String(raw?.name || "").trim();
      const mrp = Number(raw?.mrp);
      const b2b = Number(raw?.b2b);
      const key = normalizeName(name);
      if (!name || !Number.isFinite(mrp) || mrp < 0 || !Number.isFinite(b2b) || b2b < 0) {
        results.push({ name: name || "(blank)", action: "skip", reason: "Invalid name or price" });
        continue;
      }
      if (seen.has(key)) {
        results.push({ name, action: "skip", reason: "Duplicate in pasted data" });
        continue;
      }
      seen.add(key);
      const existing = byName.get(key);
      if (existing) {
        results.push({ name, action: "update", id: existing.id, oldMrp: existing.price, mrp, b2b });
        if (apply) {
          await storage.updateBillingCatalogItem(existing.id, { costPrice: b2b, ...(updateMrp ? { price: mrp } : {}) });
        }
      } else {
        results.push({ name, action: "create", mrp, b2b });
        if (apply) {
          await storage.createBillingCatalogItem({
            name,
            category,
            price: mrp,
            costPrice: b2b,
            taxRate: 0,
            hsnCode: raw?.code ? String(raw.code).trim() : null,
            description: null,
            isActive: true,
          });
        }
      }
    }
    res.json({ applied: apply, results });
  });

  // ── Billing Catalog ───────────────────────────────────────────────────────

  app.get("/api/billing-catalog", async (_req, res) => {
    const catalog = await storage.getBillingCatalog();
    res.json(catalog.map(withoutCost));
  });

  app.post("/api/billing-catalog", async (req, res) => {
    const { costPrice: _ignored, ...body } = req.body || {};
    const item = await storage.createBillingCatalogItem(body);
    res.status(201).json(withoutCost(item));
  });

  app.patch("/api/billing-catalog/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const { costPrice: _ignored, ...body } = req.body || {};
    const updated = await storage.updateBillingCatalogItem(id, body);
    if (!updated) return res.status(404).json({ error: "Item not found" });
    res.json(withoutCost(updated));
  });

  app.delete("/api/billing-catalog/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteBillingCatalogItem(id);
    if (!deleted) return res.status(404).json({ error: "Item not found" });
    res.status(204).send();
  });

  // ── Service Packages ──────────────────────────────────────────────────────
  app.get("/api/service-packages", async (_req, res) => {
    const pkgs = await storage.getServicePackages();
    res.json(pkgs);
  });

  app.get("/api/service-packages/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const pkg = await storage.getServicePackage(id);
    if (!pkg) return res.status(404).json({ error: "Package not found" });
    const items = await storage.getPackageItems(id);
    res.json({ ...pkg, items });
  });

  app.post("/api/service-packages", async (req, res) => {
    const { items, ...pkgData } = req.body;
    const pkg = await storage.createServicePackage({ ...pkgData, createdAt: new Date().toISOString() });
    if (Array.isArray(items) && items.length > 0) {
      await storage.replacePackageItems(pkg.id, items);
    }
    const savedItems = await storage.getPackageItems(pkg.id);
    res.status(201).json({ ...pkg, items: savedItems });
  });

  app.patch("/api/service-packages/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const { items, ...pkgData } = req.body;
    const updated = await storage.updateServicePackage(id, pkgData);
    if (!updated) return res.status(404).json({ error: "Package not found" });
    if (Array.isArray(items)) {
      await storage.replacePackageItems(id, items);
    }
    const savedItems = await storage.getPackageItems(id);
    res.json({ ...updated, items: savedItems });
  });

  app.delete("/api/service-packages/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteServicePackage(id);
    if (!deleted) return res.status(404).json({ error: "Package not found" });
    res.status(204).send();
  });

  app.get("/api/service-packages/:id/items", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const items = await storage.getPackageItems(id);
    res.json(items);
  });

  // Returns the authenticated patient's id from their server-side session, or null.
  function sessionPatientId(req: any): number | null {
    return req.session?.patientId ?? null;
  }
  // Checks that the session belongs to the given patientId; sends 403 and returns false if not.
  function assertPatientSession(req: any, res: any, patientId: number): boolean {
    const sid = sessionPatientId(req);
    if (!sid || sid !== patientId) {
      res.status(403).json({ error: "Forbidden" });
      return false;
    }
    return true;
  }

  app.post("/api/patient-lab-reports/read", async (req, res) => {
    const patientId = parseId(String(req.body?.patientId ?? ""));
    if (!patientId) return res.status(400).json({ error: "Invalid patient ID" });
    if (!assertPatientSession(req, res, patientId)) return;
    try {
      const report = await scanClinicalDocument(req.body?.fileData, req.body?.mimeType, "blood");
      res.json({ ...report, requiresReview: true });
    } catch (error) {
      const status = error instanceof OcrError ? error.statusCode : 500;
      console.error("Patient lab report reading failed:", { status });
      res.status(status).json({
        error: error instanceof OcrError ? error.message : "Could not read the lab report.",
      });
    }
  });

  app.post("/api/patient-lab-results", async (req, res) => {
    const patientId = parseId(String(req.body?.patientId ?? ""));
    if (!patientId) return res.status(400).json({ error: "Invalid patient ID" });
    if (!assertPatientSession(req, res, patientId)) return;

    const { testName, date, value, unit, status, results } = req.body ?? {};
    if (typeof testName !== "string" || !testName.trim() || testName.length > 200) {
      return res.status(400).json({ error: "A valid test name is required" });
    }
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(`${date}T00:00:00.000Z`)) ||
      new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date) {
      return res.status(400).json({ error: "A valid report date is required" });
    }
    if (!results || typeof results !== "object" || Array.isArray(results) ||
      results.reviewedByPatient !== true || typeof results.rawValue !== "string" || !results.rawValue.trim()) {
      return res.status(400).json({ error: "Review and confirm the exact lab value before saving" });
    }
    const sourceDocumentId = parseId(String(results.sourceDocumentId ?? ""));
    if (!sourceDocumentId) return res.status(400).json({ error: "The uploaded source report is required" });
    const sourceDocument = await storage.getPatientDocument(sourceDocumentId);
    if (!sourceDocument || sourceDocument.patientId !== patientId) {
      return res.status(403).json({ error: "The uploaded source report does not belong to this patient" });
    }
    if (value !== null && (typeof value !== "number" || !Number.isFinite(value))) {
      return res.status(400).json({ error: "Invalid numeric lab value" });
    }
    const shortText = (input: unknown, limit: number) =>
      typeof input === "string" ? input.trim().slice(0, limit) : "";

    const result = await storage.createLabResult({
      patientId,
      testName: testName.trim(),
      date,
      value: value ?? null,
      unit: shortText(unit, 100) || null,
      status: shortText(status, 100) || "Patient-reported",
      category: "Patient-uploaded",
      results: {
        rawValue: shortText(results.rawValue, 200),
        referenceRange: shortText(results.referenceRange, 200),
        flag: shortText(results.flag, 100),
        provider: shortText(results.provider, 200),
        reviewedByPatient: true,
        source: "Patient-uploaded lab report",
        sourceDocumentId,
      },
      notes: "Patient-reviewed against uploaded report; not clinically verified.",
    });
    res.status(201).json(result);
  });

  app.get("/api/pregnancy-metrics", async (req, res) => {
    const patientId = sessionPatientId(req);
    if (!patientId) return res.status(403).json({ error: "Forbidden" });
    const metrics = await storage.getPregnancyMetrics(patientId);
    res.json(metrics);
  });

  app.post("/api/pregnancy-metrics", async (req, res) => {
    try {
      const { patientId, week, weight, systolic, diastolic, expected } = req.body;
      if (!patientId) return res.status(400).json({ error: "patientId required" });
      if (!assertPatientSession(req, res, parseInt(patientId))) return;
      if (week == null || isNaN(Number(week))) return res.status(400).json({ error: "week is required" });
      const metric = await storage.createPregnancyMetric({
        patientId: parseInt(patientId),
        week: parseInt(week),
        weight: weight != null ? parseFloat(weight) : undefined,
        systolic: systolic != null ? parseInt(systolic) : undefined,
        diastolic: diastolic != null ? parseInt(diastolic) : undefined,
        expected: expected != null ? parseFloat(expected) : undefined,
        enteredBy: "patient",
      });
      if (weight != null && !isNaN(parseFloat(weight))) {
        await storage.addWeightLog({
          patientId: parseInt(patientId),
          weight: parseFloat(weight),
          unit: "kg",
          date: new Date().toISOString().slice(0, 10),
          week: parseInt(week),
          loggedAt: new Date().toISOString(),
        });
      }
      if (systolic != null && diastolic != null &&
          !isNaN(parseInt(systolic)) && !isNaN(parseInt(diastolic))) {
        await storage.addBpLog({
          patientId: parseInt(patientId),
          systolic: parseInt(systolic),
          diastolic: parseInt(diastolic),
          date: new Date().toISOString().slice(0, 10),
          loggedAt: new Date().toISOString(),
        });
      }
      res.status(201).json(metric);
    } catch (e: any) { res.status(400).json({ error: e.message }); }
  });

  app.patch("/api/pregnancy-metrics/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    try {
      const existing = await storage.getPregnancyMetricById(id);
      if (!existing) return res.status(404).json({ error: "Not found" });
      if (!existing.patientId || !assertPatientSession(req, res, existing.patientId)) return;
      if (existing.enteredBy !== "patient") {
        return res.status(403).json({ error: "Cannot modify clinician-entered records" });
      }
      const { weight, systolic, diastolic, expected } = req.body;
      const patch: Record<string, any> = {};
      if (weight != null) patch.weight = parseFloat(weight);
      if (systolic != null) patch.systolic = parseInt(systolic);
      if (diastolic != null) patch.diastolic = parseInt(diastolic);
      if (expected != null) patch.expected = parseFloat(expected);
      const updated = await storage.updatePregnancyMetric(id, patch);
      res.json(updated);
    } catch (e: any) { res.status(400).json({ error: e.message }); }
  });

  app.get("/api/water-logs", async (req, res) => {
    const patientId = sessionPatientId(req);
    if (!patientId) return res.status(403).json({ error: "Forbidden" });
    const date = req.query.date as string | undefined;
    const logs = await storage.getWaterLogs(patientId, date);
    res.json(logs);
  });

  app.post("/api/water-logs", async (req, res) => {
    try {
      const { patientId, date, amountMl } = req.body;
      if (!patientId || !date) return res.status(400).json({ error: "patientId and date are required" });
      if (!assertPatientSession(req, res, parseInt(patientId))) return;
      const ml = parseInt(amountMl);
      if (isNaN(ml) || ml < 1 || ml > 5000) return res.status(400).json({ error: "amountMl must be between 1 and 5000" });
      const log = await storage.addWaterLog({ ...req.body, amountMl: ml, patientId: parseInt(patientId) });
      res.status(201).json(log);
    } catch (e: any) { res.status(400).json({ error: e.message }); }
  });

  app.delete("/api/water-logs/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const log = await storage.getWaterLog(id);
    if (!log) return res.status(404).json({ error: "Not found" });
    if (!assertPatientSession(req, res, log.patientId)) return;
    await storage.deleteWaterLog(id);
    res.status(204).send();
  });

  app.get("/api/medication-logs", async (req, res) => {
    const patientId = sessionPatientId(req);
    if (!patientId) return res.status(403).json({ error: "Forbidden" });
    const date = req.query.date as string | undefined;
    const logs = await storage.getMedicationLogs(patientId, date);
    res.json(logs);
  });

  app.post("/api/medication-logs", async (req, res) => {
    try {
      const { patientId, medicationId, takenDate } = req.body;
      if (!patientId || !medicationId || !takenDate) return res.status(400).json({ error: "patientId, medicationId, takenDate required" });
      const pid = parseInt(patientId);
      const mid = parseInt(medicationId);
      if (!assertPatientSession(req, res, pid)) return;
      const patientMeds = await storage.getMedications(pid);
      if (!patientMeds.some((m: any) => m.id === mid)) {
        return res.status(403).json({ error: "Medication does not belong to this patient" });
      }
      const existing = await storage.getMedicationLogs(pid, takenDate);
      if (existing.some((l: any) => l.medicationId === mid)) {
        return res.status(409).json({ error: "Already marked as taken for this date" });
      }
      const log = await storage.addMedicationLog({ ...req.body, patientId: pid, medicationId: mid });
      res.status(201).json(log);
    } catch (e: any) { res.status(400).json({ error: e.message }); }
  });

  app.post("/api/medication-logs/unmark", async (req, res) => {
    const { patientId, medicationId, takenDate } = req.body;
    if (!patientId || !medicationId || !takenDate) return res.status(400).json({ error: "patientId, medicationId, takenDate required" });
    if (!assertPatientSession(req, res, parseInt(patientId))) return;
    await storage.deleteMedicationLog(patientId, medicationId, takenDate);
    res.status(204).send();
  });

  app.get("/api/patient-documents", async (req, res) => {
    const patientId = sessionPatientId(req);
    if (!patientId) return res.status(403).json({ error: "Forbidden" });
    const docs = await storage.getPatientDocuments(patientId);
    res.json(docs.map((d: any) => ({ ...d, fileData: undefined })));
  });

  app.get("/api/patient-documents/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const doc = await storage.getPatientDocument(id);
    if (!doc) return res.status(404).json({ error: "Not found" });
    if (!assertPatientSession(req, res, doc.patientId)) return;
    // If the file is stored in S3, return a pre-signed URL instead of the raw base64
    if ((doc as { s3Key?: string | null }).s3Key) {
      try {
        const presignedUrl = await getPresignedDownloadUrl((doc as { s3Key: string }).s3Key);
        res.json({ ...doc, fileData: undefined, presignedUrl });
        return;
      } catch {
        res.status(502).json({ error: "Failed to generate download URL" });
        return;
      }
    }
    res.json(doc);
  });

  // POST /api/patient-documents
  // Supports two upload modes:
  //   1. multipart/form-data (field: "file", ?patientId=<id> in query string) —
  //      streamed to S3 via documentUpload() when S3 is configured.
  //      patientId MUST be in the query string so auth can run before multer reads the body.
  //   2. application/json with base64 "fileData" — dev / legacy clients
  app.post(
    "/api/patient-documents",
    // ── Step 1: Auth BEFORE any body bytes are consumed by multer ────────────
    // For multipart: patientId is taken from ?patientId= query param so we can
    // validate the session before the upload middleware streams bytes to S3.
    (req: Request, res: Response, next) => {
      const ct = req.headers["content-type"] ?? "";
      if (isS3Configured() && ct.includes("multipart/form-data")) {
        const pid = parseId((req.query.patientId ?? "") as string);
        if (!pid) {
          res.status(400).json({ error: "patientId query param required for multipart upload" });
          return;
        }
        if (!assertPatientSession(req, res, pid)) return; // ← auth enforced before S3 write
        // Store validated pid so step 2 can use it without re-querying
        (req as Request & { _validatedPid?: number })._validatedPid = pid;
        documentUpload(pid).single("file")(req, res, next);
      } else {
        next();
      }
    },
    // ── Step 2: Create document record ───────────────────────────────────────
    async (req: Request, res: Response) => {
      try {
        // Multipart → S3 streaming path: req.file is populated by multer-s3
        const s3File = req.file as (Express.Multer.File & { key?: string }) | undefined;
        if (s3File?.key) {
          const pid = (req as Request & { _validatedPid?: number })._validatedPid;
          if (!pid) { res.status(403).json({ error: "Forbidden" }); return; }
          const { docType } = req.body as { docType?: string };
          const allowedDocTypes = ["Diagnostic", "Prescription"];
          if (docType && !allowedDocTypes.includes(docType)) { res.status(400).json({ error: "docType must be Diagnostic or Prescription" }); return; }
          const doc = await storage.createPatientDocument({
            patientId: pid,
            fileName: s3File.originalname ?? s3File.fieldname,
            s3Key: s3File.key,
            mimeType: s3File.mimetype,
            docType: docType ?? null,
            uploadedAt: new Date().toISOString(),
          });
          res.status(201).json({ ...doc, fileData: undefined });
          return;
        }

        // JSON / base64 path — dev or clients that don't send multipart
        const { patientId, fileName, fileData, mimeType, docType } = req.body;
        if (!patientId || !fileName) { res.status(400).json({ error: "patientId and fileName required" }); return; }
        if (!assertPatientSession(req, res, parseInt(patientId))) return;
        const allowedMime = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf", "image/heic", "image/heif"];
        if (mimeType && !allowedMime.includes(mimeType)) { res.status(400).json({ error: "Unsupported file type" }); return; }
        if (fileData) {
          const sizeBytes = Math.ceil((fileData.length * 3) / 4);
          if (sizeBytes > 5 * 1024 * 1024) { res.status(400).json({ error: "File exceeds 5 MB limit" }); return; }
        }
        const allowedDocTypes = ["Diagnostic", "Prescription"];
        if (docType && !allowedDocTypes.includes(docType)) { res.status(400).json({ error: "docType must be Diagnostic or Prescription" }); return; }

        let s3Key: string | undefined;
        let storedFileData: string | undefined = fileData;
        if (fileData && isS3Configured()) {
          const ext = fileName.includes(".") ? fileName.slice(fileName.lastIndexOf(".")) : ".bin";
          const key = `documents/${patientId}/${Date.now()}${ext}`;
          const buffer = Buffer.from(fileData, "base64");
          await uploadBufferToS3(key, buffer, mimeType ?? "application/octet-stream");
          s3Key = key;
          storedFileData = undefined;
        }

        const doc = await storage.createPatientDocument({
          ...req.body,
          patientId: parseInt(patientId),
          fileData: storedFileData,
          s3Key,
          uploadedAt: new Date().toISOString(),
        });
        res.status(201).json({ ...doc, fileData: undefined });
      } catch (e: any) { res.status(400).json({ error: e.message }); }
    },
  );

  app.delete("/api/patient-documents/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const doc = await storage.getPatientDocument(id);
    if (!doc) return res.status(404).json({ error: "Not found" });
    if (!assertPatientSession(req, res, doc.patientId)) return;
    await storage.deletePatientDocument(id);
    res.status(204).send();
  });

  app.get("/api/medicine-suggestions", async (_req, res) => {
    const sources = await storage.getMedicineSuggestionSources();
    res.json(buildMedicineSuggestions(sources.catalog, sources.prescriptions, sources.medications));
  });

  app.get("/api/medicine-catalog", async (_req, res) => {
    const catalog = await storage.getMedicineCatalog();
    res.json(catalog);
  });

  app.post("/api/medicine-catalog", async (req, res) => {
    const entry = await storage.createMedicineCatalogEntry(req.body);
    res.status(201).json(entry);
  });

  app.patch("/api/medicine-catalog/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateMedicineCatalogEntry(id, req.body);
    if (!updated) return res.status(404).json({ error: "Medicine not found" });
    res.json(updated);
  });

  app.delete("/api/medicine-catalog/:id", async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteMedicineCatalogEntry(id);
    if (!deleted) return res.status(404).json({ error: "Medicine not found" });
    res.status(204).send();
  });

  registerPrescriptionReadingRoutes(app, (id) => storage.getPatient(id));

  app.get("/api/google-drive/status", async (_req, res) => {
    try {
      const files = await listLabReportFiles();
      const allDocs = await storage.getAllDocuments();
      const importedDriveIds = new Set<string>();
      for (const doc of allDocs) {
        if (doc.metadata && typeof doc.metadata === 'object' && (doc.metadata as any).driveFileId) {
          importedDriveIds.add((doc.metadata as any).driveFileId);
        }
      }
      const testReports = files.filter(f => f.name.startsWith('TestReport_'));
      const alreadyImported = testReports.filter(f => importedDriveIds.has(f.id)).length;

      res.json({
        connected: true,
        totalFiles: files.length,
        testReports: testReports.length,
        alreadyImported,
        pendingImport: testReports.length - alreadyImported,
      });
    } catch (err: any) {
      res.json({ connected: false, totalFiles: 0, error: err.message });
    }
  });

  app.get("/api/dashboard/stats", async (_req, res) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const patients = await storage.getPatients();
      const allAppointments = await storage.getAppointments();
      const todayAppointments = allAppointments.filter((a: any) => a.date === today);
      const allDocuments = await storage.getAllDocuments();
      const allClinicalNotes = await storage.getAllClinicalNotes();
      const allVisitHistory = await storage.getAllVisitHistory();
      const nutritionPlans = await storage.getNutritionPlans();
      const labTasks = await storage.getLabTasks();

      const fertilityTypes = ['fertility', 'ttc', 'iui', 'ivf', 'natural_conception', 'iui cycle', 'pcos'];
      const pregnancyTypes = ['pregnancy', 'pregnant', 'antenatal'];
      const postpartumTypes = ['postpartum', 'postnatal'];

      const fertilityCount = patients.filter((p: any) => fertilityTypes.some(t => (p.type || '').toLowerCase().includes(t))).length;

      const allPregnancyTypePatients = patients.filter((p: any) => pregnancyTypes.some(t => (p.type || '').toLowerCase().includes(t)));
      const pregnancyCount = allPregnancyTypePatients.filter((p: any) => {
        const ps = (p.pregnancyStatus || '').toLowerCase();
        if (['completed', 'aborted', 'not_continuing'].includes(ps)) return false;
        if (!p.lmp) return true;
        const lmpDate = new Date(p.lmp);
        if (isNaN(lmpDate.getTime())) return true;
        const weeks = Math.floor((Date.now() - lmpDate.getTime()) / (7 * 24 * 60 * 60 * 1000));
        return weeks >= 1 && weeks <= 42;
      }).length;

      const postpartumCount = patients.filter((p: any) => postpartumTypes.some(t => (p.type || '').toLowerCase().includes(t))).length;

      const allReferrals: any[] = [];
      for (const p of patients.slice(0, 100)) {
        try {
          const refs = await storage.getReferrals(p.id);
          allReferrals.push(...refs);
        } catch { }
      }
      const referralsIn = allReferrals.filter((r: any) => (r.direction || '').toLowerCase() === 'in' || (r.type || '').toLowerCase().includes('incoming')).length;
      const referralsOut = allReferrals.filter((r: any) => (r.direction || '').toLowerCase() === 'out' || (r.type || '').toLowerCase().includes('outgoing')).length;

      const highRiskPatients = patients.filter((p: any) => {
        const risk = (p.riskLevel || p.risk || '').toLowerCase();
        const type = (p.type || '').toLowerCase();
        return risk.includes('high') || type.includes('high risk');
      });

      const todayLabReports = allDocuments.filter((d: any) => d.category === 'Lab Report' && d.date === today).length;
      const recentLabReports = allDocuments.filter((d: any) => d.category === 'Lab Report').length;

      const todayNotes = allClinicalNotes.filter((n: any) => {
        const noteDate = n.date || (n.createdAt ? new Date(n.createdAt).toISOString().split('T')[0] : '');
        return noteDate === today;
      }).length;

      const recentNutritionUpdates = nutritionPlans.length;

      const todayVisits = allVisitHistory.filter((v: any) => v.date === today).length;

      const pregnantPatients = allPregnancyTypePatients.filter((p: any) => {
        const ps = (p.pregnancyStatus || '').toLowerCase();
        if (['completed', 'aborted', 'not_continuing'].includes(ps)) return false;
        if (!p.lmp) return true;
        const lmpDate = new Date(p.lmp);
        if (isNaN(lmpDate.getTime())) return true;
        const weeks = Math.floor((Date.now() - lmpDate.getTime()) / (7 * 24 * 60 * 60 * 1000));
        return weeks >= 1 && weeks <= 42;
      });
      const highBpAlerts = pregnantPatients.filter((p: any) => {
        const bp = (p.bp || '').toString().trim();
        if (!bp || !bp.includes('/')) return false;
        const systolic = parseInt(bp.split('/')[0], 10);
        return !isNaN(systolic) && systolic >= 140;
      }).length;
      const lowHbCases = pregnantPatients.filter((p: any) => {
        const hb = parseFloat(p.hb);
        return !isNaN(hb) && hb > 0 && hb < 10;
      }).length;

      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const thisMonthAppointments = allAppointments.filter((a: any) => {
        const d = new Date(a.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });

      const priorityPatients = [];
      const todayPatientIds = todayAppointments.map((a: any) => a.patientId);
      const todayPatients = patients.filter((p: any) => todayPatientIds.includes(p.id));

      const fertilityTodayPatients = todayPatients.filter((p: any) => fertilityTypes.some(t => (p.type || '').toLowerCase().includes(t)));
      const pregnancyTodayPatients = todayPatients.filter((p: any) => pregnancyTypes.some(t => (p.type || '').toLowerCase().includes(t)));
      const postpartumTodayPatients = todayPatients.filter((p: any) => postpartumTypes.some(t => (p.type || '').toLowerCase().includes(t)));

      if (fertilityTodayPatients.length > 0) priorityPatients.push({ ...fertilityTodayPatients[0], priorityType: 'fertility', priorityLevel: 'action' });
      else if (patients.filter((p: any) => fertilityTypes.some(t => (p.type || '').toLowerCase().includes(t))).length > 0) {
        const fp = patients.find((p: any) => fertilityTypes.some(t => (p.type || '').toLowerCase().includes(t)));
        if (fp) priorityPatients.push({ ...fp, priorityType: 'fertility', priorityLevel: 'action' });
      }

      if (pregnancyTodayPatients.length > 0) priorityPatients.push({ ...pregnancyTodayPatients[0], priorityType: 'pregnancy', priorityLevel: 'review' });
      else if (pregnantPatients.length > 0) priorityPatients.push({ ...pregnantPatients[0], priorityType: 'pregnancy', priorityLevel: 'review' });

      if (postpartumTodayPatients.length > 0) priorityPatients.push({ ...postpartumTodayPatients[0], priorityType: 'postpartum', priorityLevel: 'alert' });
      else {
        const pp = patients.find((p: any) => postpartumTypes.some(t => (p.type || '').toLowerCase().includes(t)));
        if (pp) priorityPatients.push({ ...pp, priorityType: 'postpartum', priorityLevel: 'alert' });
      }

      const usgReferralPatients = todayPatients.slice(0, 5).map((p: any) => {
        const type = (p.type || '').toLowerCase();
        let usgType = 'General USG';
        if (fertilityTypes.some(t => type.includes(t))) usgType = 'Follicular Study';
        else if (pregnancyTypes.some(t => type.includes(t))) {
          if (p.lmp) {
            const weeks = Math.floor((Date.now() - new Date(p.lmp).getTime()) / (7 * 24 * 60 * 60 * 1000));
            if (weeks <= 10) usgType = 'Early Pregnancy Scan';
            else if (weeks <= 14) usgType = 'NT Scan';
            else if (weeks <= 22) usgType = 'Anomaly Scan';
            else usgType = 'Growth Scan';
          } else usgType = 'Pregnancy Scan';
        }
        return { id: p.id, name: p.name, usgType, type: p.type };
      });

      const pendingLabTasks = labTasks.filter((t: any) => (t.status || '').toLowerCase() !== 'completed').length;

      res.json({
        today,
        todayAppointments: todayAppointments.length,
        totalPatients: patients.length,
        fertilityActive: fertilityCount,
        pregnancyFollowups: pregnancyCount,
        postpartumActive: postpartumCount,
        referralsIn,
        referralsOut: referralsOut || allReferrals.length,
        totalReferrals: allReferrals.length,
        highRiskAlerts: highRiskPatients.length,
        highRiskPatients: highRiskPatients.slice(0, 5).map((p: any) => ({ id: p.id, name: p.name, type: p.type })),
        priorityPatients,
        usgReferralPatients,
        thisMonthPregnancies: pregnancyCount,
        pendingLabTasks,
        teamActivity: {
          clinicalNotes: todayNotes,
          nutritionPlans: recentNutritionUpdates,
          labReportsToday: todayLabReports,
          labReportsTotal: recentLabReports,
          visitsToday: todayVisits,
        },
        clinicInsights: {
          pregnanciesThisMonth: pregnancyCount,
          highBpAlerts,
          lowHbCases,
        },
      });
    } catch (err: any) {
      console.error("Dashboard stats error:", err);
      res.status(500).json({ error: "Failed to fetch dashboard stats: " + err.message });
    }
  });

  app.get("/api/patients/by-category/:category", async (req: any, res: any) => {
    try {
      const { category } = req.params;
      const patients = await storage.getPatients();
      const allAppointments = await storage.getAppointments();
      const today = new Date().toISOString().split('T')[0];

      const fertilityTypes = ['fertility', 'ttc', 'iui', 'ivf', 'natural_conception', 'iui cycle', 'pcos'];
      const pregnancyTypes = ['pregnancy', 'pregnant', 'antenatal'];
      const postpartumTypes = ['postpartum', 'postnatal'];

      const calcWeeks = (lmp: string | null | undefined) => {
        if (!lmp) return null;
        const d = new Date(lmp);
        if (isNaN(d.getTime())) return null;
        return Math.floor((Date.now() - d.getTime()) / (7 * 24 * 60 * 60 * 1000));
      };

      let filtered: any[] = [];
      let title = '';

      switch (category) {
        case 'fertility':
          title = 'Fertility Active Patients';
          filtered = patients.filter((p: any) => fertilityTypes.some(t => (p.type || '').toLowerCase().includes(t)));
          break;
        case 'pregnancy':
          title = 'Active Pregnancy Follow-ups';
          filtered = patients.filter((p: any) => {
            if (!pregnancyTypes.some(t => (p.type || '').toLowerCase().includes(t))) return false;
            const ps = (p.pregnancyStatus || '').toLowerCase();
            if (['completed', 'aborted', 'not_continuing'].includes(ps)) return false;
            const weeks = calcWeeks(p.lmp);
            if (weeks === null) return true;
            return weeks >= 1 && weeks <= 42;
          });
          break;
        case 'pregnancy-all':
          title = 'All Pregnancy Patients';
          filtered = patients.filter((p: any) => pregnancyTypes.some(t => (p.type || '').toLowerCase().includes(t)));
          break;
        case 'postpartum':
          title = 'Postpartum Active Patients';
          filtered = patients.filter((p: any) => postpartumTypes.some(t => (p.type || '').toLowerCase().includes(t)));
          break;
        case 'high-risk':
          title = 'High Risk Patients';
          filtered = patients.filter((p: any) => {
            const risk = (p.riskLevel || p.risk || '').toLowerCase();
            const type = (p.type || '').toLowerCase();
            return risk.includes('high') || type.includes('high risk');
          });
          break;
        case 'today-appointments':
          title = "Today's Appointments";
          const todayAppts = allAppointments.filter((a: any) => a.date === today);
          const patientIds = todayAppts.map((a: any) => a.patientId);
          filtered = patients.filter((p: any) => patientIds.includes(p.id)).map((p: any) => {
            const appt = todayAppts.find((a: any) => a.patientId === p.id);
            return { ...p, appointmentId: appt?.id, appointmentTime: appt?.time, appointmentType: appt?.type };
          });
          break;
        case 'referrals':
          title = 'Patients with Referrals';
          const refPatients: any[] = [];
          for (const p of patients.slice(0, 200)) {
            try {
              const refs = await storage.getReferrals(p.id);
              if (refs.length > 0) refPatients.push({ ...p, referralCount: refs.length });
            } catch { }
          }
          filtered = refPatients;
          break;
        case 'high-bp':
          title = 'High BP Alert Patients';
          filtered = patients.filter((p: any) => {
            if (!pregnancyTypes.some(t => (p.type || '').toLowerCase().includes(t))) return false;
            const ps = (p.pregnancyStatus || '').toLowerCase();
            if (['completed', 'aborted', 'not_continuing'].includes(ps)) return false;
            const weeks = calcWeeks(p.lmp);
            if (weeks !== null && (weeks < 1 || weeks > 42)) return false;
            const bp = (p.bp || '').toString().trim();
            if (!bp || !bp.includes('/')) return false;
            const systolic = parseInt(bp.split('/')[0], 10);
            return !isNaN(systolic) && systolic >= 140;
          });
          break;
        default:
          title = 'All Patients';
          filtered = patients;
      }

      const result = filtered.map((p: any) => {
        const weeks = calcWeeks(p.lmp);
        return {
          id: p.id,
          name: p.name,
          age: p.age,
          type: p.type,
          phone: p.phone,
          email: p.email,
          lmp: p.lmp,
          bp: p.bp,
          gestationalWeeks: weeks,
          pregnancyStatus: p.pregnancyStatus || (weeks !== null && weeks > 42 ? 'completed' : weeks !== null ? 'active' : null),
          riskLevel: p.riskLevel || p.risk,
          appointmentTime: p.appointmentTime,
          appointmentType: p.appointmentType,
          appointmentId: p.appointmentId,
          referralCount: p.referralCount,
        };
      });

      res.json({ title, category, count: result.length, patients: result });
    } catch (err: any) {
      console.error("Patient category error:", err);
      res.status(500).json({ error: "Failed to fetch patients: " + err.message });
    }
  });

  app.patch("/api/patients/:id/pregnancy-status", async (req: any, res: any) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "Invalid ID" });
      const { pregnancyStatus } = req.body;
      const validStatuses = ['active', 'completed', 'aborted', 'not_continuing'];
      if (!validStatuses.includes(pregnancyStatus)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      }
      const patient = await storage.getPatient(id);
      if (!patient) return res.status(404).json({ error: "Patient not found" });
      const updated = await storage.updatePatient(id, { pregnancyStatus });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch("/api/patients/:id/prime-member", async (req: any, res: any) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "Invalid ID" });
      const { isPrimeMember } = req.body;
      const patient = await storage.getPatient(id);
      if (!patient) return res.status(404).json({ error: "Patient not found" });
      const updateData: any = { isPrimeMember: !!isPrimeMember };
      if (isPrimeMember && !patient.isPrimeMember) {
        updateData.primeMemberSince = new Date().toISOString().split("T")[0];
      }
      if (!isPrimeMember) {
        updateData.primeMemberSince = null;
      }
      const updated = await storage.updatePatient(id, updateData);
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/prime-members", async (req: any, res: any) => {
    try {
      const allPatients = await storage.getPatients();
      const primeMembers = allPatients.filter(p => p.isPrimeMember);
      res.json(primeMembers);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/owner/attendance", async (req: any, res: any) => {
    try {
      const { startDate, endDate } = req.query;
      const records = await storage.getAttendance(startDate, endDate);
      res.json(records);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/owner/attendance", async (req: any, res: any) => {
    try {
      const actor = await getAccessActor(req, res);
      if (!actor) { if (!res.headersSent) res.status(401).json({ error: "Owner sign-in required." }); return; }
      if (!("userId" in actor) || actor.role !== "owner") { res.status(403).json({ error: "Owner access required." }); return; }
      const record = await storage.createAttendance(req.body);
      res.json(record);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/owner/dashboard", async (req: any, res: any) => {
    try {
      const allPatients = await storage.getPatients();
      const allAppointments = await storage.getAppointments();
      const allInvoices = await storage.getAllInvoices();
      const allExpenses = await storage.getExpenses();
      const allAttendance = await storage.getAttendance();
      const allLabResults = await storage.getAllDocuments();

      const today = clinicDate();
      const todayAttendance = allAttendance.filter(a => a.date === today);
      const presentToday = todayAttendance.filter(a => a.status === "present" || (a.status === "half-day" && a.clockIn)).length;
      const nonAbsentToday = todayAttendance.filter(a => ["leave", "regular_day_off", "clinic_closed", "pending_approval", "rejected"].includes(a.status || "")).length;
      const totalStaff = new Set(allAttendance.map(a => a.employeeName)).size;

      const totalRevenue = allInvoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
      const totalExpensesAmt = allExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);

      const thisMonth = new Date().toISOString().slice(0, 7);
      const monthlyInvoiceRevenue = allInvoices.filter(inv => inv.date?.startsWith(thisMonth)).reduce((sum, inv) => sum + (inv.total || 0), 0);
      const monthlyReferralCommission = (await storage.getDiagnosticReferrals())
        .filter(r => r.status === "report_received" && (r.reportReceivedAt || "").startsWith(thisMonth))
        .reduce((sum, r) => sum + (r.commissionAmount || 0), 0);
      const monthlyRevenue = monthlyInvoiceRevenue + monthlyReferralCommission;

      // Cost of goods: B2B price of billed lab tests / linked inventory purchase price, at current cost prices.
      const [costCatalog, costInventory] = await Promise.all([storage.getBillingCatalog(), storage.getInventoryItems()]);
      const catalogCost = new Map(costCatalog.filter(c => c.costPrice != null).map(c => [c.id, c.costPrice as number]));
      const normalizeCatalogName = (name: unknown) => String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
      const catalogByName = new Map<string, number[]>();
      for (const item of costCatalog) {
        const key = normalizeCatalogName(item.name);
        if (key) catalogByName.set(key, [...(catalogByName.get(key) || []), item.id]);
      }
      const inventoryCost = new Map<number, number>();
      for (const inv of costInventory) {
        if (inv.catalogItemId && inv.costPrice != null && !inventoryCost.has(inv.catalogItemId)) inventoryCost.set(inv.catalogItemId, inv.costPrice);
      }
      const inventoryItemCost = new Map(costInventory.filter(item => item.costPrice != null).map(item => [item.id, item.costPrice as number]));
      let monthlyCostOfGoods = 0;
      let uncostedLines = 0;
      for (const inv of allInvoices.filter(i => i.date?.startsWith(thisMonth))) {
        for (const line of (Array.isArray(inv.items) ? inv.items : []) as any[]) {
          const rawInventoryItemId = Number(line?.inventoryItemId);
          const inventoryItemId = Number.isInteger(rawInventoryItemId) && rawInventoryItemId > 0 ? rawInventoryItemId : 0;
          const rawQuantity = Number(line?.quantity ?? line?.qty ?? 1);
          const qty = Number.isFinite(rawQuantity) ? rawQuantity : 0;
          if (qty <= 0) continue;
          if (inventoryItemId) {
            const unitCost = inventoryItemCost.get(inventoryItemId);
            if (unitCost == null) uncostedLines += 1;
            else monthlyCostOfGoods += unitCost * qty;
            continue;
          }
          const rawCatalogItemId = Number(line?.catalogItemId);
          let catalogItemId = Number.isInteger(rawCatalogItemId) && rawCatalogItemId > 0 ? rawCatalogItemId : 0;
          if (!catalogItemId) {
            const matches = catalogByName.get(normalizeCatalogName(line?.name ?? line?.serviceName)) || [];
            if (matches.length === 1) catalogItemId = matches[0];
          }
          if (!catalogItemId) {
            uncostedLines += 1;
            continue;
          }
          const unitCost = catalogCost.get(catalogItemId) ?? inventoryCost.get(catalogItemId);
          if (unitCost == null) uncostedLines += 1;
          else monthlyCostOfGoods += unitCost * qty;
        }
      }
      monthlyCostOfGoods = Math.round(monthlyCostOfGoods * 100) / 100;
      const monthlyExpenses = allExpenses.filter(exp => exp.date?.startsWith(thisMonth)).reduce((sum, exp) => sum + (exp.amount || 0), 0);

      const todayAppointments = allAppointments.filter(a => a.date === today);

      res.json({
        monthlyReferralCommission,
        monthlyCostOfGoods,
        uncostedLines,
        totalPatients: allPatients.length,
        totalStaff,
        presentToday,
        absentToday: Math.max(0, totalStaff - presentToday - nonAbsentToday),
        totalRevenue,
        totalExpenses: totalExpensesAmt,
        monthlyRevenue,
        monthlyExpenses,
        netProfit: monthlyRevenue - monthlyCostOfGoods - monthlyExpenses,
        totalAppointments: allAppointments.length,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ─── PHASE 3: AI-AUGMENTED WORKFORCE ─────────────────────────────────────

  // 1. AI Triage Queue — sorted appointment list with urgency reason
  app.get("/api/appointments/triage", async (req: any, res: any) => {
    try {
      const { date } = req.query;
      const today = date || new Date().toISOString().split("T")[0];
      const appts = await storage.getAppointmentsByDate(today);
      const allPatients = await storage.getPatients();
      const allVisits = await storage.getAllVisitHistory();

      interface TriageRow {
        appointmentId: number;
        patientId: number;
        patientName: string;
        patientType: string | null;
        time: string;
        date: string;
        status: string | null;
        visitMode: string | null;
        riskLevel: string;
        riskScore: number;
        triageScore: number;
        triageReason: string;
        daysSinceVisit: number | null;
        gestWeeks: number | null;
      }

      const enriched: TriageRow[] = [];
      for (const a of appts.filter(a => a.status !== "cancelled" && a.status !== "Cancelled")) {
        const patient = allPatients.find(p => p.id === a.patientId);
        if (!patient) continue;

        const riskScore = (patient as any).riskScore as { level?: string; score?: number; factors?: { factor: string }[] } | undefined;
        const riskLevel = riskScore?.level || "Low";
        const riskNum = riskScore?.score || 0;

        // Days since last visit
        const patientVisits = allVisits.filter(v => v.patientId === patient.id);
        const lastVisitDate = patientVisits.length > 0
          ? patientVisits.sort((x, y) => y.date.localeCompare(x.date))[0].date
          : null;
        const daysSinceVisit = lastVisitDate
          ? Math.floor((Date.now() - new Date(lastVisitDate).getTime()) / (1000 * 60 * 60 * 24))
          : 999;

        // Gestational week if pregnant
        const lmpDate = patient.lmp ? new Date(patient.lmp) : null;
        const gestWeeks = lmpDate
          ? Math.floor((Date.now() - lmpDate.getTime()) / (1000 * 60 * 60 * 24 * 7))
          : null;

        // Triage score: risk (0-100) + overdue bonus + trimester urgency
        let triageScore = riskNum;
        if (daysSinceVisit > 30) triageScore += 20;
        if (daysSinceVisit > 60) triageScore += 10;
        if (gestWeeks !== null && (gestWeeks >= 36 || gestWeeks <= 10)) triageScore += 15;

        // One-line triage reason
        const reasons: string[] = [];
        if (riskLevel === "Critical" || riskLevel === "High") reasons.push(`${riskLevel} risk`);
        if (daysSinceVisit > 30) reasons.push(`${daysSinceVisit}d since last visit`);
        if (gestWeeks !== null) reasons.push(`${gestWeeks}w pregnant`);
        if (patient.bp) {
          const sys = parseInt((patient.bp || "").split("/")[0]);
          if (!isNaN(sys) && sys >= 140) reasons.push("BP elevated");
        }
        if (riskScore?.factors?.[0]?.factor) reasons.push(riskScore.factors[0].factor);

        enriched.push({
          appointmentId: a.id,
          patientId: patient.id,
          patientName: patient.name,
          patientType: patient.type ?? null,
          time: a.time,
          date: a.date,
          status: a.status ?? null,
          visitMode: a.visitMode ?? null,
          riskLevel,
          riskScore: riskNum,
          triageScore,
          triageReason: reasons.slice(0, 2).join(", ") || "Routine visit",
          daysSinceVisit: daysSinceVisit === 999 ? null : daysSinceVisit,
          gestWeeks,
        });
      }
      enriched.sort((a, b) => b.triageScore - a.triageScore);

      appendAuditLog({
        event: "triage_run",
        date: today,
        appointmentCount: enriched.length,
        topPatient: enriched[0]?.patientName ?? null,
        topScore: enriched[0]?.triageScore ?? null,
      });

      // Stamp triage scores onto appointment records for retrospective querying
      const now = new Date().toISOString();
      const stampResults = await Promise.allSettled(
        enriched.map(item =>
          storage.updateAppointment(item.appointmentId, {
            triageScore: item.triageScore,
            triageReason: item.triageReason,
            triageScoredAt: now,
          })
        )
      );
      stampResults.forEach((result, i) => {
        if (result.status === "rejected") {
          console.error(`[triage] Failed to stamp score for appt ${enriched[i]?.appointmentId}:`, result.reason?.message);
        }
      });

      res.json({ date: today, count: enriched.length, appointments: enriched });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 2. Voice-to-SOAP transcription — accept base64 audio, return structured SOAP
  app.post("/api/voice/soap-transcribe", async (req: any, res: any) => {
    try {
      const { audioData, mimeType, patientContext, priorVisitContext } = req.body;
      if (!audioData) return res.status(400).json({ error: "audioData is required" });
      if (!AI_AVAILABLE) return res.status(503).json({ error: "AI features not available in this environment" });
      const boundedPriorVisitContext = typeof priorVisitContext === "string" ? priorVisitContext.slice(0, 4000) : "";

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: mimeType || "audio/webm",
                  data: audioData,
                },
              },
              {
                text: `You are a medical transcription AI for a women's reproductive health clinic in India. Transcribe and structure only the current voice recording into a SOAP note.${patientContext ? `\n\nPatient context: ${patientContext}` : ""}${boundedPriorVisitContext ? `\n\nPrior visit and prescription context (historical reference only; not today's findings):\n${boundedPriorVisitContext}` : ""}

Use prior context only to understand references such as medication names. Do not copy previous symptoms, findings, assessments, prescriptions, or plans into today's note unless they are explicitly stated in the recording. Do not infer adherence, treatment response, or side effects from the prescription. If the recording does not state a current fact, leave it out.

Return a JSON object with exactly these fields (use empty string if not mentioned):
{
  "subjective": "Patient's symptoms, complaints, and history as described",
  "objective": "Examination findings, vitals, observations mentioned",
  "assessment": "Clinical assessment, diagnosis, or impression",
  "plan": "Treatment plan, medications, follow-up instructions",
  "rawTranscript": "Full verbatim transcript of the recording"
}

Be concise and clinically accurate. Convert spoken language to structured clinical notes.`,
              },
            ],
          },
        ],
        config: { responseMimeType: "application/json" },
      });

      const text = response.text || "{}";
      const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const parsed = JSON.parse(cleaned);

      res.json({ success: true, soap: parsed });
    } catch (err: any) {
      console.error("[voice-soap] Error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // 3. Post-visit WhatsApp summary
  app.post("/api/appointments/:id/post-visit-summary", async (req: any, res: any) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "Invalid ID" });

      const appt = await storage.getAppointments().then(all => all.find(a => a.id === id));
      if (!appt) return res.status(404).json({ error: "Appointment not found" });

      const patient = appt.patientId ? await storage.getPatient(appt.patientId) : null;
      if (!patient) return res.status(404).json({ error: "Patient not found" });

      const visits = await storage.getVisitHistory(patient.id);
      const latestVisit = visits.sort((a, b) => b.date.localeCompare(a.date))[0];
      const meds = await storage.getMedications(patient.id);
      const activeMeds = meds.filter(m => m.status === "active" || m.status === "Active" || !m.status);

      // Generate plain-language summary using Gemini
      if (!AI_AVAILABLE) return res.status(503).json({ error: "AI features not available in this environment" });
      const summaryResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Generate a warm, friendly post-visit WhatsApp summary for a patient visiting a women's reproductive health clinic.

Patient: ${patient.name}, Age: ${patient.age}
Today's visit diagnosis/assessment: ${latestVisit?.diagnosis || latestVisit?.assessment || "General consultation"}
Plan notes: ${latestVisit?.planNotes || ""}
Active medications: ${activeMeds.slice(0, 5).map(m => `${m.name}${m.dose ? ` ${m.dose}` : ""}${m.frequency ? ` (${m.frequency})` : ""}`).join(", ") || "None prescribed"}
Next appointment: ${patient.nextReview || "To be scheduled"}

Write a WhatsApp message (not too long, max 180 words) in a warm, supportive tone. Include:
1. A brief summary of today's visit
2. Key medications to take (if any)
3. Important instructions or things to watch for
4. Next steps / follow-up

Use simple, non-clinical language. End with "_Saivie Reproductive Intelligence_". Use WhatsApp formatting (bold with *text*).`,
              },
            ],
          },
        ],
      });

      const summaryText = summaryResponse.text || "";

      if (patient.phone) {
        await whatsapp.sendTextMessage(patient.phone, summaryText);
      }

      // Save post-visit summary as a permanent clinical note on the patient record
      await storage.createClinicalNote({
        patientId: patient.id,
        appointmentId: id,
        date: new Date().toISOString().split("T")[0],
        type: "visit_summary",
        title: "Post-Visit WhatsApp Summary",
        content: summaryText,
        tags: ["whatsapp", "post-visit-summary"],
        isPrivate: 0,
      });

      res.json({
        success: true,
        patientName: patient.name,
        phone: patient.phone || null,
        message: summaryText,
        sent: !!patient.phone,
      });
    } catch (err: any) {
      console.error("[post-visit-summary] Error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // 4. AI Schedule Optimisation
  app.post("/api/appointments/optimise-schedule", async (req: any, res: any) => {
    try {
      const { date } = req.body;
      const targetDate = date || new Date().toISOString().split("T")[0];
      const appts = await storage.getAppointmentsByDate(targetDate);
      const allPatients = await storage.getPatients();

      const enriched = appts
        .filter(a => a.status !== "cancelled" && a.status !== "Cancelled")
        .map(a => {
          const patient = allPatients.find(p => p.id === a.patientId);
          return {
            id: a.id,
            time: a.time,
            endTime: a.endTime,
            duration: a.duration || 30,
            patientName: patient?.name || "Unknown",
            patientType: patient?.type || "",
            visitMode: a.visitMode,
            status: a.status,
            riskScore: (patient as any)?.riskScore?.score || 0,
            riskLevel: (patient as any)?.riskScore?.level || "Low",
          };
        });

      if (enriched.length === 0) {
        // Still persist the run so the owner can see it was attempted
        await storage.createScheduleOptimisation({
          date: targetDate,
          suggestions: [],
          summary: "No appointments found for this date.",
          estimatedTimeSaved: null,
          totalAppointments: 0,
          suggestionsCount: 0,
          createdAt: new Date().toISOString(),
        });
        appendAuditLog({ event: "schedule_optimised", date: targetDate, totalAppointments: 0, suggestionsCount: 0 });
        return res.json({ date: targetDate, suggestions: [], message: "No appointments to optimise." });
      }

      if (!AI_AVAILABLE) return res.status(503).json({ error: "AI features not available in this environment" });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are a clinic scheduling optimisation AI. Analyse these appointments and suggest an optimised schedule.

Date: ${targetDate}
Appointments:
${JSON.stringify(enriched, null, 2)}

Optimisation goals:
1. High/Critical risk patients should be seen earlier in the day
2. Telemedicine slots should be grouped to minimise context switching
3. Longer consultations (30+ min) should not be scheduled back-to-back without a buffer
4. Patients who haven't visited in >30 days should be prioritised

Return a JSON object:
{
  "suggestions": [
    {
      "appointmentId": number,
      "currentTime": "HH:MM",
      "suggestedTime": "HH:MM",
      "reason": "brief reason for change"
    }
  ],
  "summary": "2-3 sentence plain English summary of the optimisation recommendations",
  "estimatedTimeSaved": "e.g. 45 minutes of idle time eliminated"
}

Only include appointments that should move. If schedule is already optimal, return empty suggestions array with a positive summary.`,
              },
            ],
          },
        ],
        config: { responseMimeType: "application/json" },
      });

      const text = response.text || "{}";
      const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const parsed = JSON.parse(cleaned);
      appendAuditLog({
        event: "schedule_optimised",
        date: targetDate,
        totalAppointments: enriched.length,
        suggestionsCount: parsed.suggestions?.length || 0,
        estimatedTimeSaved: parsed.estimatedTimeSaved || null,
        summary: parsed.summary || null,
      });

      // Persist to DB for retrospective owner queries (awaited so failures surface)
      await storage.createScheduleOptimisation({
        date: targetDate,
        suggestions: parsed.suggestions || [],
        summary: parsed.summary || null,
        estimatedTimeSaved: parsed.estimatedTimeSaved || null,
        totalAppointments: enriched.length,
        suggestionsCount: parsed.suggestions?.length || 0,
        createdAt: new Date().toISOString(),
      });

      res.json({ date: targetDate, ...parsed, totalAppointments: enriched.length });
    } catch (err: any) {
      console.error("[optimise-schedule] Error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // 5a. AI Audit Log — returns all logged AI events newest-first
  app.get("/api/owner/audit-log", (_req: any, res: any) => {
    const entries = readAuditLog(200);
    res.json({ entries, count: entries.length });
  });

  // 5b. Schedule Optimisation History — DB-backed, newest-first
  app.get("/api/owner/optimisation-history", async (_req: any, res: any) => {
    try {
      const records = await storage.getScheduleOptimisations(100);
      res.json({ records, count: records.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Staff accounts management — list all users and their phone status (owner only)
  app.get("/api/owner/staff-accounts", async (req: any, res: any) => {
    const callerId = await getStaffUserId(req, res);
    if (!callerId) return;
    const caller = await storage.getUser(callerId);
    if (!caller || caller.role !== "owner") {
      return res.status(403).json({ error: "Owner access required" });
    }
    try {
      const allUsers = await storage.getUsers();
      const staffRoles = new Set(["owner", "admin", "receptionist", "clinician", "nurse", "staff"]);
      const safeUsers = allUsers
        .filter((u: any) => staffRoles.has(u.role))
        .map((u: any) => ({
          id: u.id,
          username: u.username,
          displayName: u.displayName ?? null,
          role: u.role,
          phone: u.phone ?? null,
          email: u.email ?? null,
          providerId: u.providerId ?? null,
        }));
      res.json(safeUsers);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch("/api/owner/staff-accounts/:id/name", async (req, res) => {
    const callerId = await getStaffUserId(req, res);
    if (!callerId) return;
    const caller = await storage.getUser(callerId);
    if (!caller || caller.role !== "owner") {
      return res.status(403).json({ error: "Owner access required" });
    }
    const { displayName } = req.body;
    if (displayName !== null && typeof displayName !== "string") {
      return res.status(400).json({ error: "Personal name must be a string or null" });
    }
    const trimmed = typeof displayName === "string" ? displayName.trim() : "";
    if (trimmed.length > 100) {
      return res.status(400).json({ error: "Personal name must be 100 characters or fewer" });
    }
    const updated = await storage.updateUserDisplayName(req.params.id, trimmed || null);
    if (!updated) return res.status(404).json({ error: "User not found" });
    res.json({ id: updated.id, displayName: updated.displayName ?? null });
  });
  app.patch("/api/owner/staff-accounts/:id/provider", async (req, res) => {
    const callerId = await getStaffUserId(req, res);
    if (!callerId) return;
    if ((await storage.getUser(callerId))?.role !== "owner") return res.status(403).json({ error: "Owner access required" });
    const user = await storage.getUser(req.params.id);
    if (!user || !["clinician", "owner"].includes(user.role || "")) return res.status(400).json({ error: "Only doctor accounts can be linked to a provider." });
    const id = req.body?.providerId;
    if (id !== null && (!Number.isSafeInteger(id) || id < 1 || !await onlineStore.provider(id))) return res.status(400).json({ error: "Select a valid doctor or clear the mapping." });
    try {
      const result = await pool.query("UPDATE users SET provider_id = $2 WHERE id = $1 RETURNING id,provider_id", [user.id, id]);
      res.json({ id: result.rows[0].id, providerId: result.rows[0].provider_id });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "23505") return res.status(409).json({ error: "That doctor is already linked to another account." });
      console.error("[online-consultations] Doctor mapping update failed");
      res.status(500).json({ error: "Could not update doctor account mapping." });
    }
  });

  // Update a staff account's phone number (owner only)
  app.patch("/api/owner/staff-accounts/:id/phone", async (req: any, res: any) => {
    const callerId = await getStaffUserId(req, res);
    if (!callerId) return;
    const caller = await storage.getUser(callerId);
    if (!caller || caller.role !== "owner") {
      return res.status(403).json({ error: "Owner access required" });
    }
    const { id } = req.params;
    const { phone } = req.body as { phone?: string | null };
    if (phone !== undefined && phone !== null && typeof phone !== "string") {
      return res.status(400).json({ error: "phone must be a string or null" });
    }
    const trimmed = typeof phone === "string" ? phone.trim() : null;
    // Basic E.164-style sanity check: allow null (clear) or a non-empty string with digits
    if (trimmed !== null && !/^\+?[\d\s\-()]{7,20}$/.test(trimmed)) {
      return res.status(400).json({ error: "Phone must be a valid number (e.g. +919876543210)" });
    }
    try {
      const updated = await storage.updateUserPhone(id, trimmed || null);
      if (!updated) return res.status(404).json({ error: "User not found" });
      res.json({ id: updated.id, username: updated.username, role: updated.role, phone: updated.phone ?? null });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update a staff account's OTP fallback email (owner only)
  app.patch("/api/owner/staff-accounts/:id/email", async (req: any, res: any) => {
    const callerId = await getStaffUserId(req, res);
    if (!callerId) return;
    const caller = await storage.getUser(callerId);
    if (!caller || caller.role !== "owner") {
      return res.status(403).json({ error: "Owner access required" });
    }
    const { id } = req.params;
    const { email } = req.body as { email?: string | null };
    if (email !== undefined && email !== null && typeof email !== "string") {
      return res.status(400).json({ error: "email must be a string or null" });
    }
    const trimmed = typeof email === "string" ? email.trim().toLowerCase() : null;
    if (trimmed && (trimmed.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))) {
      return res.status(400).json({ error: "Enter a valid email address" });
    }
    try {
      const updated = await storage.updateUserEmail(id, trimmed || null);
      if (!updated) return res.status(404).json({ error: "User not found" });
      res.json({ id: updated.id, username: updated.username, role: updated.role, phone: updated.phone ?? null, email: updated.email ?? null });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 5. Owner AI Weekly Insights
  app.post("/api/owner/ai-insights", async (req: any, res: any) => {
    try {
      const allPatients = await storage.getPatients();
      const allAppointments = await storage.getAppointments();
      const allInvoices = await storage.getAllInvoices();
      const allExpenses = await storage.getExpenses();
      const allAttendance = await storage.getAttendance();

      const today = new Date();
      const thisMonth = today.toISOString().slice(0, 7);
      const thisWeekStart = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

      const monthlyRevenue = allInvoices.filter(i => i.date?.startsWith(thisMonth)).reduce((s, i) => s + (i.total || 0), 0);
      const monthlyExpenses = allExpenses.filter(e => e.date?.startsWith(thisMonth)).reduce((s, e) => s + (e.amount || 0), 0);
      const weeklyAppts = allAppointments.filter(a => a.date >= thisWeekStart);

      // Diagnosis frequency from all visits
      const allVisits = await storage.getAllVisitHistory();
      const diagnosisCounts: Record<string, number> = {};
      allVisits.filter(v => v.date >= thisWeekStart).forEach(v => {
        const diag = v.diagnosis || v.assessment;
        if (diag) {
          const key = diag.toLowerCase().slice(0, 40);
          diagnosisCounts[key] = (diagnosisCounts[key] || 0) + 1;
        }
      });
      const topDiagnoses = Object.entries(diagnosisCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([d, count]) => `${d} (${count}x)`);

      // Staff utilisation
      const presentDays = allAttendance.filter(a => a.date >= thisWeekStart && a.status === "present").length;
      const totalStaff = new Set(allAttendance.map(a => a.employeeName)).size;

      // High-risk patients
      const highRiskCount = allPatients.filter((p: any) => p.riskScore?.level === "High" || p.riskScore?.level === "Critical").length;

      const context = {
        reportPeriod: `${thisWeekStart} to ${today.toISOString().split("T")[0]}`,
        totalPatients: allPatients.length,
        newPatientsThisMonth: allPatients.filter((p: any) => p.lastVisit?.startsWith(thisMonth)).length,
        weeklyAppointments: weeklyAppts.length,
        completedThisWeek: weeklyAppts.filter(a => a.status === "Completed" || a.status === "completed").length,
        monthlyRevenue,
        monthlyExpenses,
        netProfit: monthlyRevenue - monthlyExpenses,
        topDiagnoses,
        staffUtilisationThisWeek: totalStaff > 0 ? Math.round((presentDays / (totalStaff * 5)) * 100) : 0,
        highRiskPatientCount: highRiskCount,
      };

      if (!AI_AVAILABLE) return res.status(503).json({ error: "AI features not available in this environment" });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are a clinic business intelligence AI. Generate a concise weekly insights report for the clinic owner of a women's reproductive health clinic in India.

Clinic Data:
${JSON.stringify(context, null, 2)}

Return a JSON object:
{
  "headline": "One compelling sentence summarising the week",
  "sections": [
    {
      "title": "Patient Volume",
      "insight": "2-3 sentence insight about appointment trends and patient activity",
      "trend": "up" | "down" | "stable",
      "metric": "key number or % to highlight"
    },
    {
      "title": "Revenue & Finance",
      "insight": "2-3 sentence insight about revenue, expenses, and profitability",
      "trend": "up" | "down" | "stable",
      "metric": "key number or % to highlight"
    },
    {
      "title": "Clinical Focus",
      "insight": "2-3 sentence insight about the most common conditions and clinical patterns this week",
      "trend": "up" | "down" | "stable",
      "metric": "key number or % to highlight"
    },
    {
      "title": "Staff & Operations",
      "insight": "2-3 sentence insight about staff attendance, utilisation, and operational efficiency",
      "trend": "up" | "down" | "stable",
      "metric": "key number or % to highlight"
    }
  ],
  "actionItems": ["specific recommended action 1", "specific recommended action 2", "specific recommended action 3"],
  "generatedAt": "${new Date().toISOString()}"
}`,
              },
            ],
          },
        ],
        config: { responseMimeType: "application/json" },
      });

      const text = response.text || "{}";
      const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const parsed = JSON.parse(cleaned);
      res.json({ success: true, insights: parsed, context });
    } catch (err: any) {
      console.error("[ai-insights] Error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // ── Post-Op (SaivieRecover tablet) routes ────────────────────────────────────
  registerRecoveryPasscodeLogin(app, {
    usersForPasscode: async (passcode) => (await pool.query<{ id: string; username: string; role: string | null }>("SELECT id, username, role FROM users WHERE password = $1 LIMIT 2", [passcode])).rows,
    issueToken: issueStaffToken,
  });
  registerStaffSessionRenewal(app, staffSessions);

  // Staff login: authenticate using username+password stored in users table
  app.post("/api/postop/auth/login", async (req, res) => {
    const { username, passcode, otp, ticket } = req.body;
    if (!username || !passcode) return res.status(400).json({ error: "username and passcode required" });
    const user = await storage.getUserByPasscode(passcode);
    if (!user || user.username !== username) return res.status(401).json({ error: "Invalid credentials" });
    if (!otp && !ticket) return res.status(400).json({ error: "Verification code required" });
    if (ticket) {
      const ticketUserId = consumeOtpTicket(String(ticket));
      if (!ticketUserId || ticketUserId !== user.id) {
        return res.status(401).json({ error: "Invalid or expired verification ticket" });
      }
    } else {
      const phone = user.phone;
      if (!phone) return res.status(401).json({ error: "Invalid or expired verification code" });
      const postopOtpResult = validateOtp(phone, String(otp));
      if (postopOtpResult === "locked") {
        return res.status(429).json({ error: "Too many failed attempts. Your code has been invalidated — please request a new one." });
      }
      if (postopOtpResult !== "ok") {
        return res.status(401).json({ error: "Invalid or expired verification code" });
      }
    }
    const staffToken = await issueStaffToken(user.id);
    res.json({ staffToken, user: { id: user.id, username: user.username, role: user.role } });
  });

  // Get post-op observations for a patient (requires valid staff Bearer token).
  // patientId must NOT appear in the URL (CodeQL js/sensitive-get-query).
  // Pass it via the X-Patient-Id request header instead.
  registerSurgeryWorkflow(app, createSurgeryStore(pool), getAccessActor);
  registerPregnancyEpisodes(app, createPregnancyEpisodeStore(pool), getAccessActor);
  registerPatientPeriod(app, createPatientPeriodStore(pool), getAccessActor);
  registerCycleBodyContent(app, pool, getAccessActor);
  registerBasalTemperature(app, createBasalTemperatureStore(pool), getAccessActor);
  registerPatientContent(app, pool, getAccessActor, async (patientId) => {
    const [patient, medications, episodes] = await Promise.all([
      storage.getPatient(patientId),
      storage.getMedications(patientId),
      createPregnancyEpisodeStore(pool).list(patientId),
    ]);
    const currentEpisode = episodes.find((episode) => episode.details.status === "current");
    const lmp = currentEpisode?.details.lmp || patient?.lmp || null;
    return buildPregnancyContentFeed({
      patientId,
      lmp,
      medications,
      riskScore: patient?.riskScore,
      weekGuide: (week) => {
        const trimester = week < 13 ? "first" : week < 28 ? "second" : "third";
        return {
          fruit: trimester === "first" ? "a small developing baby" : trimester === "second" ? "an increasingly active baby" : "a baby preparing for birth",
          length: "",
          weight: "",
          development: [trimester === "second"
            ? "Your baby is growing rapidly and may respond to sound."
            : trimester === "third"
              ? "Your baby is gaining weight and preparing for birth."
              : "Your baby's major organs and tissues continue to develop."],
          symptoms: [week < 13
            ? "Nausea and fatigue can be common"
            : week < 28
              ? "Energy may improve, with possible backache or nasal congestion"
              : "You may notice pelvic pressure, tiredness and more frequent movements"],
          dos: ["Attend scheduled antenatal appointments", "Follow your clinician's medicine and nutrition plan"],
          donts: ["Do not start or stop medicines without clinician advice"],
          nutrition: trimester === "second"
            ? "Include iron-rich foods and calcium sources as recommended."
            : "Follow the nutrition plan from your care team.",
        };
      },
    });
  });
  registerDeliveries(app, createDeliveryStore(pool), getAccessActor);
  registerPregnancyMovements(app, createPregnancyMovementStore(pool), getAccessActor);
  registerPregnancyFollowUps(app, createPregnancyFollowUpStore(pool), getAccessActor);
  registerPregnancyMedicationReconciliation(app, createPregnancyMedicationReconciliationStore(pool), getAccessActor);
  registerMenopauseCare(app, createMenopauseStore(pool), getAccessActor);
  registerBookingCatalog(app, createBookingCatalogStore(pool), getAccessActor);

  app.use("/api", (err: any, _req: any, res: any, _next: any) => {
    console.error("API Error:", err.message);
    res.status(500).json({ error: err.message || "Internal server error" });
  });

  return httpServer;
}

// ── SaivieDesk (Receptionist Intake) Routes ───────────────────────────────────

// Helper: validate desk staff token AND verify receptionist/admin role
async function getDeskStaffUserId(req: Request, res: Response): Promise<string | null> {
  const userId = await getStaffUserId(req, res);
  if (!userId) return null;
  const user = await storage.getUser(userId);
  if (!user || !["staff", "receptionist", "admin", "owner"].includes(user.role || "")) {
    res.status(403).json({ error: "Registration staff access required." });
    return null;
  }
  return userId;
}

// Tightly-scoped intake schema — only the fields a receptionist may set
const deskCreateSchema = insertPatientSchema.pick(registrationFields).strict();
const deskUpdateSchema = insertPatientSchema.pick(registrationFields).partial().strict();

async function handleDeskAuth(req: Request, res: Response) {
  try {
    const { identifier, username, passcode, pin, otp, ticket } = req.body as {
      identifier?: string; username?: string; passcode?: string; pin?: string; otp?: string; ticket?: string;
    };
    const id = (identifier ?? username ?? "").trim();
    const secret = (pin ?? passcode ?? "").trim();
    if (!id || !secret) {
      return res.status(400).json({ error: "identifier (username or phone) and PIN are required" });
    }
    const userByPin = await storage.getUserByPasscode(secret);
    let user = userByPin && (userByPin.username === id || userByPin.phone === id) ? userByPin : undefined;
    if (!user) {
      const userByPhone = await storage.getUserByPhone(id);
      if (userByPhone?.password === secret) user = userByPhone;
    }
    if (!user) {
      const userByUsername = await storage.getUserByUsername(id);
      if (userByUsername?.password === secret) user = userByUsername;
    }
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    if (user.role !== "receptionist" && user.role !== "admin" && user.role !== "owner") {
      return res.status(403).json({ error: "Access denied. Receptionist, admin, or owner role required." });
    }
    if (!otp && !ticket) return res.status(400).json({ error: "Verification code required" });
    if (ticket) {
      const ticketUserId = consumeOtpTicket(String(ticket));
      if (!ticketUserId || ticketUserId !== user.id) {
        return res.status(401).json({ error: "Invalid or expired verification ticket" });
      }
    } else {
      const phone = user.phone;
      if (!phone) return res.status(401).json({ error: "Invalid or expired verification code" });
      const deskOtpResult = validateOtp(phone, String(otp));
      if (deskOtpResult === "locked") {
        return res.status(429).json({ error: "Too many failed attempts. Your code has been invalidated — please request a new one." });
      }
      if (deskOtpResult !== "ok") {
        return res.status(401).json({ error: "Invalid or expired verification code" });
      }
    }
    const staffToken = await issueStaffToken(user.id);
    res.json({ staffToken, user: { id: user.id, username: user.username, role: user.role } });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
  }
}

export async function registerDeskRoutes(app: Express) {
  registerLocalReportRoutes(app, async (req, res, next) => {
    const id = await getStaffUserId(req, res);
    if (!id) return;
    try {
      const user = await storage.getUser(id);
      if (!user || !["owner", "admin", "receptionist", "clinician"].includes(user.role || "")) {
        res.status(403).json({ error: "Staff report-import access required." });
        return;
      }
      res.locals.importActorId = id;
      next();
    } catch (error) {
      next(error);
    }
  }, createLocalReportStore(pool));

  // POST /api/desk/auth — receptionist / admin login (primary path)
  app.post("/api/desk/auth", handleDeskAuth);

  // POST /api/staff/auth — alias used by some clients
  app.post("/api/staff/auth", handleDeskAuth);

  // GET /api/desk/patients?search= — search patients (receptionist/admin only)
  app.get("/api/desk/patients", async (req, res) => {
    if (!(await getDeskStaffUserId(req, res))) return;
    try {
      const q = ((req.query.search as string) || (req.query.q as string) || "").toLowerCase().trim();
      const all = await storage.getPatients();
      const results = q
        ? all.filter(p => p.name?.toLowerCase().includes(q) || p.phone?.includes(q) || p.email?.toLowerCase().includes(q)).slice(0, 30)
        : all.slice(0, 30);
      res.json(results);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });

  // GET /api/desk/patients/:id — get single patient by ID (receptionist/admin only)
  app.get("/api/desk/patients/:id", async (req, res) => {
    if (!(await getDeskStaffUserId(req, res))) return;
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) { res.status(400).json({ error: "Invalid patient ID" }); return; }
      const patient = await storage.getPatient(id);
      if (!patient) { res.status(404).json({ error: "Patient not found" }); return; }
      res.json(patient);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });

  // POST /api/desk/patients — create new patient (receptionist/admin only)
  app.post("/api/desk/patients", async (req, res) => {
    if (!(await getDeskStaffUserId(req, res))) return;
    try {
      const parsed = deskCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid patient data", issues: parsed.error.flatten().fieldErrors });
        return;
      }
      const data = parsed.data;
      const phone = data.phone?.trim();
      if (phone) {
        const all = await storage.getPatients();
        const duplicate = all.find(p => p.phone === phone);
        if (duplicate) {
          res.status(409).json({ error: "A patient with this phone number already exists", existingId: duplicate.id });
          return;
        }
      }
      const patient = await storage.createPatient(data);
      res.status(201).json(patient);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });

  // PATCH /api/desk/patients/:id — update patient (receptionist/admin only)
  app.patch("/api/desk/patients/:id", async (req, res) => {
    if (!(await getDeskStaffUserId(req, res))) return;
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) { res.status(400).json({ error: "Invalid patient ID" }); return; }
      const parsed = deskUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid patient data", issues: parsed.error.flatten().fieldErrors });
        return;
      }
      const data = parsed.data;
      const newPhone = data.phone?.trim();
      if (newPhone) {
        const all = await storage.getPatients();
        const conflict = all.find(p => p.phone === newPhone && p.id !== id);
        if (conflict) {
          res.status(409).json({ error: "Another patient already has this phone number", existingId: conflict.id });
          return;
        }
      }
      const patient = await storage.updatePatient(id, data);
      if (!patient) { res.status(404).json({ error: "Patient not found" }); return; }
      res.json(patient);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });

  // GET /api/desk/providers — get providers list (receptionist/admin only)
  app.get("/api/desk/providers", async (req, res) => {
    if (!(await getDeskStaffUserId(req, res))) return;
    try {
      const providers = await storage.getProviders();
      res.json(providers);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });

  // POST /api/desk/appointments — book appointment (receptionist/admin only)
  app.post("/api/desk/appointments", async (req, res) => {
    if (!(await getDeskStaffUserId(req, res))) return;
    try {
      const { patientId, providerId, serviceId, date, time, type, reason, visitType } = req.body as {
        patientId: string | number;
        providerId?: string | number;
        serviceId?: string | number;
        date: string;
        time: string;
        type?: string;
        reason?: string;
        visitType?: string;
      };
      if (!patientId || !date || !time) return res.status(400).json({ error: "patientId, date and time required" });
      const appt = await storage.createAppointment({
        patientId: Number(patientId),
        providerId: providerId ? Number(providerId) : null,
        serviceId: serviceId ? Number(serviceId) : null,
        date,
        time,
        type: type || "Consultation",
        reason: reason || null,
        visitType: visitType || null,
        status: "Confirmed",
      });
      res.status(201).json(appt);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });
}

// ── SaivieGene Genome Routes ──────────────────────────────────────────────────
export async function registerGenomeRoutes(app: Express): Promise<void> {
  const genomeJobs = new Map<string, { status: "processing" | "done" | "error"; patientId?: number; fileName?: string }>();

  // Fallback multer for dev environments without S3 configured (200 MB RAM limit)
  const memoryGenomeUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 200 * 1024 * 1024 },
  }).single("file");

  // POST /api/genome/upload — authenticate FIRST, then stream genome file to S3 (or RAM in dev)
  app.post(
    "/api/genome/upload",
    // ── Step 1: Authenticate BEFORE any body bytes reach multer ──────────────
    // This prevents unauthenticated requests from creating S3 objects.
    (req: Request, res: Response, next) => {
      const patientId = getMobilePatientId(req, res);
      if (!patientId) return; // 401/403 already sent
      // Stash validated patientId so step 2 can read it without re-parsing headers
      (req as Request & { _authedPatientId?: number })._authedPatientId = patientId;

      if (isS3Configured()) {
        genomeUpload(String(patientId)).single("file")(req, res, next);
      } else {
        memoryGenomeUpload(req, res, next);
      }
    },
    // ── Step 2: Process the upload result ────────────────────────────────────
    async (req: Request, res: Response) => {
      try {
      // Auth is already verified in step 1; this call is a lightweight re-read.
      const patientId = (req as Request & { _authedPatientId?: number })._authedPatientId
        ?? getMobilePatientId(req, res);
      if (!patientId) return;

      const file = (req as Request & { file?: Express.Multer.File & { key?: string } }).file;
      if (!file) {
        res.status(400).json({ error: "No genome file uploaded" });
        return;
      }

      const jobId = crypto.randomBytes(16).toString("hex");
      const fileName = file.originalname ?? "genome.vcf";
      // multer-s3 sets file.key; memoryStorage does not
      const s3Key: string | undefined = (file as { key?: string }).key;

      genomeJobs.set(jobId, { status: "processing", patientId, fileName });

      // Kick off async analysis.
      // When s3Key is set, analyseGenomeFromKey reads the file from S3
      // (S3 I/O lives in genome-engine, not here).
      // When s3Key is absent (dev / memoryStorage), fall back to the in-RAM buffer.
      (async () => {
        try {
          const result = s3Key
            ? await analyseGenomeFromKey(s3Key, fileName)
            : analyseGenome((file as Express.Multer.File).buffer.toString("utf8"), fileName);

          const client = await (await import("../db")).pool.connect();
          try {
            await client.query(
              `INSERT INTO genome_analyses
                (patient_id, job_id, status, file_name, s3_key, snp_count, health_risks, predispositions, pharmacogenomics, traits, raw_markers, analysed_at, created_at)
               VALUES ($1, $2, 'done', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
               ON CONFLICT (job_id) DO UPDATE SET
                status = 'done',
                s3_key = EXCLUDED.s3_key,
                snp_count = EXCLUDED.snp_count,
                health_risks = EXCLUDED.health_risks,
                predispositions = EXCLUDED.predispositions,
                pharmacogenomics = EXCLUDED.pharmacogenomics,
                traits = EXCLUDED.traits,
                raw_markers = EXCLUDED.raw_markers,
                analysed_at = EXCLUDED.analysed_at`,
              [
                patientId,
                jobId,
                fileName,
                s3Key ?? null,
                result.snpCount,
                JSON.stringify(result.healthRisks),
                JSON.stringify(result.predispositions),
                JSON.stringify(result.pharmacogenomics),
                JSON.stringify(result.traits),
                JSON.stringify(result.rawMarkers),
                new Date().toISOString(),
                new Date().toISOString(),
              ]
            );
          } finally {
            client.release();
          }

          genomeJobs.set(jobId, { status: "done", patientId, fileName });
        } catch (err) {
          genomeJobs.set(jobId, { status: "error", patientId, fileName });
        }
      })();

      res.status(202).json({ jobId, status: "processing" });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
    },
  );

  // 30 req/min per IP on all genome endpoints — compute-heavy, prevent abuse
  const genomeLimiter = rateLimit({
    windowMs: 60_000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later." },
  });

  // GET /api/genome/status/:jobId — poll analysis status
  app.get("/api/genome/status/:jobId", genomeLimiter, async (req: Request, res: Response) => {
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;

    const jobId = Array.isArray(req.params.jobId) ? req.params.jobId[0] : req.params.jobId;
    const job = genomeJobs.get(jobId);

    if (!job) {
      // Check DB
      try {
        const client = await (await import("../db")).pool.connect();
        try {
          const result = await client.query(
            "SELECT status FROM genome_analyses WHERE job_id = $1 AND patient_id = $2",
            [jobId, patientId]
          );
          if (result.rows.length === 0) {
            res.status(404).json({ error: "Job not found" });
            return;
          }
          res.json({ jobId, status: result.rows[0].status });
        } finally {
          client.release();
        }
      } catch (err: unknown) {
        res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
      }
      return;
    }

    if (job.patientId !== patientId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    res.json({ jobId, status: job.status });
  });

  // GET /api/genome/analyze/:jobId — alias for status polling (matches expected contract)
  app.get("/api/genome/analyze/:jobId", genomeLimiter, async (req: Request, res: Response) => {
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;
    const jobId = Array.isArray(req.params.jobId) ? req.params.jobId[0] : req.params.jobId;
    const job = genomeJobs.get(jobId);
    if (!job) {
      try {
        const client = await (await import("../db")).pool.connect();
        try {
          const result = await client.query(
            "SELECT status FROM genome_analyses WHERE job_id = $1 AND patient_id = $2",
            [jobId, patientId]
          );
          if (result.rows.length === 0) { res.status(404).json({ error: "Job not found" }); return; }
          res.json({ jobId, status: result.rows[0].status });
        } finally { client.release(); }
      } catch (err: unknown) {
        res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
      }
      return;
    }
    if (job.patientId !== patientId) { res.status(403).json({ error: "Forbidden" }); return; }
    res.json({ jobId, status: job.status });
  });

  // GET /api/genome/results — get most recent analysis results for the authenticated patient
  app.get("/api/genome/results", genomeLimiter, async (req: Request, res: Response) => {
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;

    try {
      const client = await (await import("../db")).pool.connect();
      try {
        const result = await client.query(
          `SELECT id, status, file_name, snp_count, health_risks, predispositions, pharmacogenomics, traits, analysed_at
           FROM genome_analyses
           WHERE patient_id = $1 AND status = 'done'
           ORDER BY analysed_at DESC
           LIMIT 1`,
          [patientId]
        );

        if (result.rows.length === 0) {
          res.status(404).json({ error: "No genome analysis found" });
          return;
        }

        const row = result.rows[0];
        res.json({
          id: row.id,
          status: row.status,
          fileName: row.file_name,
          snpCount: row.snp_count,
          healthRisks: row.health_risks ?? [],
          predispositions: row.predispositions ?? [],
          pharmacogenomics: row.pharmacogenomics ?? [],
          traits: row.traits ?? [],
          analysedAt: row.analysed_at,
        });
      } finally {
        client.release();
      }
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });

  // GET /api/genome/results/patient — clinician portal: get patient genome insights.
  // patientId must NOT appear in the URL (CodeQL js/sensitive-get-query).
  // Pass it via the X-Patient-Id request header instead.
  // Access requires: valid staff Bearer token OR a clinician-role session user.
  app.get("/api/genome/results/patient", genomeLimiter, async (req: Request, res: Response) => {
    const auth = (req.headers["authorization"] ?? "") as string;
    const hasStaffToken = auth ? !!await getStaffUserId(req, res) : false;
    if (auth && !hasStaffToken) return;
    const sessionPatientId = ((req as any).session)?.patientId as number | undefined;
    if (!hasStaffToken && !sessionPatientId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    // Derive patientId from X-Patient-Id header — never from URL params.
    const pid = parseId((req.headers["x-patient-id"] as string) ?? "");
    if (!pid) { res.status(400).json({ error: "Missing or invalid X-Patient-Id header" }); return; }
    // If accessed via session (not staff token), verify the session user is a clinician.
    if (!hasStaffToken && sessionPatientId) {
      try {
        const authClient = await (await import("../db")).pool.connect();
        try {
          const userRow = await authClient.query(
            `SELECT u.role FROM users u
             JOIN patients p ON p.id = $1
             WHERE u.phone = p.phone OR u.id::text = p.id::text
             LIMIT 1`,
            [sessionPatientId]
          );
          const role = userRow.rows[0]?.role ?? "patient";
          if (role === "patient" && pid !== sessionPatientId) {
            res.status(403).json({ error: "Access denied: clinician role required to view other patients' genome data" });
            return;
          }
        } finally { authClient.release(); }
      } catch {
        if (!hasStaffToken) {
          res.status(403).json({ error: "Unable to verify access permissions" });
          return;
        }
      }
    }
    try {

      const client = await (await import("../db")).pool.connect();
      try {
        const result = await client.query(
          `SELECT id, status, file_name, snp_count, health_risks, predispositions, pharmacogenomics, traits, analysed_at
           FROM genome_analyses
           WHERE patient_id = $1 AND status = 'done'
           ORDER BY analysed_at DESC
           LIMIT 1`,
          [pid]
        );

        if (result.rows.length === 0) {
          res.status(404).json({ error: "No genome analysis found for this patient" });
          return;
        }

        const row = result.rows[0];
        res.json({
          id: row.id,
          status: row.status,
          fileName: row.file_name,
          snpCount: row.snp_count,
          healthRisks: row.health_risks ?? [],
          predispositions: row.predispositions ?? [],
          pharmacogenomics: row.pharmacogenomics ?? [],
          traits: row.traits ?? [],
          analysedAt: row.analysed_at,
        });
      } finally {
        client.release();
      }
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });

  // GET /api/genome/report — generate and download an HTML report
  app.get("/api/genome/report", genomeLimiter, async (req: Request, res: Response) => {
    const patientId = getMobilePatientId(req, res);
    if (!patientId) return;

    try {
      const client = await (await import("../db")).pool.connect();
      try {
        const result = await client.query(
          `SELECT file_name, snp_count, health_risks, predispositions, pharmacogenomics, traits, analysed_at
           FROM genome_analyses
           WHERE patient_id = $1 AND status = 'done'
           ORDER BY analysed_at DESC LIMIT 1`,
          [patientId]
        );

        if (result.rows.length === 0) {
          res.status(404).json({ error: "No analysis found" });
          return;
        }

        const row = result.rows[0];
        const date = row.analysed_at ? new Date(row.analysed_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "Unknown date";

        const html = generateReportHtml({
          fileName: row.file_name,
          snpCount: row.snp_count,
          healthRisks: row.health_risks ?? [],
          predispositions: row.predispositions ?? [],
          pharmacogenomics: row.pharmacogenomics ?? [],
          traits: row.traits ?? [],
          date,
        });

        res.setHeader("Content-Type", "text/html");
        res.setHeader("Content-Disposition", `attachment; filename="saiviegene-report.html"`);
        res.send(html);
      } finally {
        client.release();
      }
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
    }
  });
}

function escHtml(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function generateReportHtml(data: {
  fileName: string;
  snpCount: number;
  healthRisks: Array<{ name: string; risk: string; score: number; description: string }>;
  predispositions: Array<{ name: string; likelihood: string; gene: string; description: string }>;
  pharmacogenomics: Array<{ drug: string; response: string; gene: string; recommendation: string }>;
  traits: Array<{ trait: string; value: string; description: string }>;
  date: string;
}): string {
  const riskColor = (r: string) => r === "high" ? "#ef4444" : r === "moderate" ? "#f59e0b" : "#22c55e";
  const likeColor = (l: string) => l === "elevated" ? "#ef4444" : l === "reduced" ? "#22c55e" : "#94a3b8";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>SaivieGene Genome Report</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; background: #0a0e1a; color: #e2e8f0; margin: 0; padding: 24px; }
  .header { background: linear-gradient(135deg, #1a1f35, #0f1525); border: 1px solid #2a3050; border-radius: 16px; padding: 32px; margin-bottom: 24px; }
  .logo { font-size: 14px; font-weight: 700; letter-spacing: 4px; color: #d4a017; margin-bottom: 16px; }
  h1 { font-size: 28px; margin: 0 0 8px 0; color: #f1f5f9; }
  .subtitle { color: #64748b; font-size: 14px; }
  .section { background: #111827; border: 1px solid #1e293b; border-radius: 12px; padding: 20px; margin-bottom: 16px; }
  .section h2 { font-size: 16px; font-weight: 700; margin: 0 0 16px 0; color: #d4a017; letter-spacing: 1px; text-transform: uppercase; }
  .item { border-bottom: 1px solid #1e293b; padding: 12px 0; }
  .item:last-child { border-bottom: none; }
  .item-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
  .item-name { font-weight: 600; color: #f1f5f9; font-size: 15px; }
  .badge { font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 20px; }
  .item-desc { color: #64748b; font-size: 13px; line-height: 1.5; }
  .gene { color: #7dd3fc; font-family: monospace; font-size: 12px; margin-top: 4px; }
  .rec { color: #a3e635; font-size: 13px; margin-top: 6px; font-style: italic; }
  .disclaimer { background: #0f172a; border: 1px solid #1e293b; border-radius: 8px; padding: 16px; margin-top: 24px; font-size: 12px; color: #475569; line-height: 1.6; }
  .stats { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 16px; }
  .stat { background: #0f172a; border-radius: 8px; padding: 12px 16px; }
  .stat-val { font-size: 20px; font-weight: 700; color: #d4a017; }
  .stat-lab { font-size: 12px; color: #64748b; margin-top: 2px; }
</style>
</head>
<body>
<div class="header">
  <div class="logo">⬡ SAIVIEGENE</div>
  <h1>Genome Analysis Report</h1>
  <div class="subtitle">Analysed: ${escHtml(data.date)} &nbsp;·&nbsp; File: ${escHtml(data.fileName)}</div>
  <div class="stats">
    <div class="stat"><div class="stat-val">${escHtml(data.snpCount.toLocaleString())}</div><div class="stat-lab">SNPs Analysed</div></div>
    <div class="stat"><div class="stat-val">${escHtml(data.healthRisks.length + data.predispositions.length)}</div><div class="stat-lab">Conditions Screened</div></div>
    <div class="stat"><div class="stat-val">${escHtml(data.pharmacogenomics.length)}</div><div class="stat-lab">Drug Interactions</div></div>
  </div>
</div>

<div class="section">
  <h2>🛡 Health Risks</h2>
  ${data.healthRisks.map((r) => `
  <div class="item">
    <div class="item-header">
      <div class="item-name">${escHtml(r.name)}</div>
      <span class="badge" style="background:${riskColor(r.risk)}22;color:${riskColor(r.risk)}">${escHtml(r.risk?.toUpperCase())}</span>
    </div>
    <div class="item-desc">${escHtml(r.description)}</div>
  </div>`).join("")}
</div>

<div class="section">
  <h2>🧬 Disease Predispositions</h2>
  ${data.predispositions.map((p) => `
  <div class="item">
    <div class="item-header">
      <div class="item-name">${escHtml(p.name)}</div>
      <span class="badge" style="background:${likeColor(p.likelihood)}22;color:${likeColor(p.likelihood)}">${escHtml(p.likelihood?.toUpperCase())}</span>
    </div>
    <div class="gene">Gene: ${escHtml(p.gene)}</div>
    <div class="item-desc">${escHtml(p.description)}</div>
  </div>`).join("")}
</div>

<div class="section">
  <h2>💊 Pharmacogenomics</h2>
  ${data.pharmacogenomics.map((pgx) => `
  <div class="item">
    <div class="item-header">
      <div class="item-name">${escHtml(pgx.drug)}</div>
      <span class="badge" style="background:#7c3aed22;color:#a78bfa">${escHtml(pgx.response?.toUpperCase())}</span>
    </div>
    <div class="gene">Gene: ${escHtml(pgx.gene)}</div>
    <div class="rec">→ ${escHtml(pgx.recommendation)}</div>
  </div>`).join("")}
</div>

<div class="section">
  <h2>✨ Traits & Ancestry</h2>
  ${data.traits.map((t) => `
  <div class="item">
    <div class="item-header">
      <div class="item-name">${escHtml(t.trait)}</div>
      <span class="badge" style="background:#0d916022;color:#34d399">${escHtml(t.value)}</span>
    </div>
    <div class="item-desc">${escHtml(t.description)}</div>
  </div>`).join("")}
</div>

<div class="disclaimer">
  <strong>Medical Disclaimer:</strong> This report is generated for informational and educational purposes only. It does not constitute medical advice, diagnosis, or treatment recommendations. Genetic predispositions identified here do not guarantee the development of any condition. Always consult a qualified healthcare professional before making any health decisions. SaivieGene complies with applicable data protection and HIPAA privacy regulations.
</div>
</body>
</html>`;
}
