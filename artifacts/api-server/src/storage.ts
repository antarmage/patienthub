import { eq, desc, sql, gte, lte, and, inArray } from "drizzle-orm";
import type { TranscriptionTx } from "./prescription-transcriptions";
import type { StaffAttendanceStore } from "./staff-attendance";
import { attendanceTiming } from "../../../lib/db/src/attendance-timing";
import { assertPreconsult, prepareReceptionVitals, receptionMeasurements, receptionVitalsPrefill, type ReceptionVitalsInput, type ReceptionVitalsRecord } from "./reception-access";
import { commitReceptionDetailsEdit, type ReceptionDetailsEditInput, type ReceptionDetailsEditActor } from "./reception-details-edit";
import { db, pool } from "./db";
import { markPregnantIfUptPositive } from "./upt-pregnancy";
import {
  users, patients, providers, services, appointments, labTasks,
  nutritionPlans, workouts, hormoneReadings, pregnancyMetrics, follicleData, usgData, labResults, visitHistory,
  medications, clinicalNotes, referrals, invoices, consentForms, documents, patientProtocols,
  type User, type InsertUser,
  type Patient, type InsertPatient,
  type Provider, type InsertProvider,
  type Service, type InsertService,
  type Appointment, type InsertAppointment,
  type LabTask, type InsertLabTask,
  type NutritionPlan, type InsertNutritionPlan,
  type Workout, type InsertWorkout,
  type HormoneReading, type InsertHormoneReading,
  type PregnancyMetric, type InsertPregnancyMetric,
  type FollicleData, type InsertFollicleData,
  type UsgData, type InsertUsgData,
  type LabResult, type InsertLabResult,
  type VisitHistory, type InsertVisitHistory,
  type Medication, type InsertMedication,
  type ClinicalNote, type InsertClinicalNote,
  type Referral, type InsertReferral,
  type Invoice, type InsertInvoice,
  type ConsentForm, type InsertConsentForm,
  type Document, type InsertDocument,
  type PatientProtocol, type InsertPatientProtocol,
  medicineCatalog,
  type MedicineCatalog, type InsertMedicineCatalog,
  followUpCalls,
  type FollowUpCall, type InsertFollowUpCall,
  attendance,
  staffAttendanceShifts,
  type Attendance, type InsertAttendance,
  expenses,
  type Expense, type InsertExpense,
  billingCatalog,
  type BillingCatalog, type InsertBillingCatalog,
  inventoryItems, inventoryMovements,
  vaccinationSchedules, vaccinationRecords,
  type VaccinationSchedule, type InsertVaccinationSchedule, type VaccinationRecord, type InsertVaccinationRecord,
  referralPartners, diagnosticReferrals, referralPartnerServices,
  type ReferralPartner, type InsertReferralPartner, type DiagnosticReferral, type InsertDiagnosticReferral,
  type ReferralPartnerService, type InsertReferralPartnerService,
  type InventoryItem, type InsertInventoryItem, type InventoryMovement,
  scheduleOptimisations,
  type ScheduleOptimisation, type InsertScheduleOptimisation,
  servicePackages,
  type ServicePackage, type InsertServicePackage,
  packageItems,
  type PackageItem, type InsertPackageItem,
  waterLogs,
  type WaterLog, type InsertWaterLog,
  weightLogs,
  type WeightLog, type InsertWeightLog,
  bpLogs,
  type BpLog, type InsertBpLog,
  medicationLogs,
  type MedicationLog, type InsertMedicationLog,
  patientDocuments,
  type PatientDocument, type InsertPatientDocument,
  invoiceTemplateSettings,
  clinicReceptionAccess,
  type InvoiceTemplateSettings, type InsertInvoiceTemplateSettings,
  primePricingRules,
  type PrimePricingRules, type InsertPrimePricingRules,
  postopObservations,
  type PostopObservation, type InsertPostopObservation,
} from "@workspace/db";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  updateUserPhone(id: string, phone: string | null): Promise<User | undefined>;
  updateUserEmail(id: string, email: string | null): Promise<User | undefined>;
  updateUserDisplayName(id: string, displayName: string | null): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getPatients(): Promise<Patient[]>;
  getPatient(id: number): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;
  updatePatient(id: number, data: Partial<InsertPatient>): Promise<Patient | undefined>;
  saveReceptionDetailsEdit(id: number, input: ReceptionDetailsEditInput, actor: ReceptionDetailsEditActor): Promise<Patient>;
  updatePatientRiskData(id: number, data: { riskScore?: Record<string, unknown>; trimesterChecklist?: Record<string, unknown> }): Promise<void>;

  getProviders(): Promise<Provider[]>;
  getProvider(id: number): Promise<Provider | undefined>;
  createProvider(provider: InsertProvider): Promise<Provider>;
  updateProvider(id: number, data: Partial<InsertProvider>): Promise<Provider | undefined>;

  getServices(): Promise<Service[]>;
  createService(service: InsertService): Promise<Service>;

  getAppointments(): Promise<Appointment[]>;
  getAppointmentsByDate(date: string): Promise<Appointment[]>;
  getAppointmentsByRange(from?: string, to?: string): Promise<Appointment[]>;
  getAppointmentsByPatient(patientId: number): Promise<Appointment[]>;
  createAppointment(appt: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: number, data: Partial<InsertAppointment>): Promise<Appointment | undefined>;

  getScheduleOptimisations(limit?: number): Promise<ScheduleOptimisation[]>;
  createScheduleOptimisation(record: InsertScheduleOptimisation): Promise<ScheduleOptimisation>;

  getLabTasks(): Promise<LabTask[]>;
  createLabTask(task: InsertLabTask): Promise<LabTask>;
  updateLabTask(id: number, data: Partial<InsertLabTask>): Promise<LabTask | undefined>;

  getNutritionPlans(): Promise<NutritionPlan[]>;
  createNutritionPlan(plan: InsertNutritionPlan): Promise<NutritionPlan>;

  getWorkouts(): Promise<Workout[]>;
  createWorkout(workout: InsertWorkout): Promise<Workout>;

  getHormoneReadings(patientId: number): Promise<HormoneReading[]>;
  createHormoneReading(reading: InsertHormoneReading): Promise<HormoneReading>;

  getPregnancyMetrics(patientId: number): Promise<PregnancyMetric[]>;
  createPregnancyMetric(metric: InsertPregnancyMetric): Promise<PregnancyMetric>;

  getFollicleData(patientId: number): Promise<FollicleData[]>;
  createFollicleData(data: InsertFollicleData): Promise<FollicleData>;

  getUsgData(patientId: number): Promise<UsgData[]>;
  createUsgData(data: InsertUsgData): Promise<UsgData>;

  getLabResults(patientId: number): Promise<LabResult[]>;
  getLabResultsByTask(labTaskId: number): Promise<LabResult[]>;
  createLabResult(result: InsertLabResult): Promise<LabResult>;

  getVisitHistory(patientId: number): Promise<VisitHistory[]>;
  getAllVisitHistory(): Promise<VisitHistory[]>;
  createVisitHistory(visit: InsertVisitHistory): Promise<VisitHistory>;
  updateVisitHistory(id: number, data: Partial<InsertVisitHistory>): Promise<VisitHistory | undefined>;

  getMedications(patientId: number): Promise<Medication[]>;
  getMedicineSuggestionSources(): Promise<{ catalog: MedicineCatalog[]; prescriptions: unknown[]; medications: unknown[] }>;
  createMedication(med: InsertMedication): Promise<Medication>;
  updateMedication(id: number, data: Partial<InsertMedication>): Promise<Medication | undefined>;
  deleteMedication(id: number): Promise<boolean>;

  getClinicalNotes(patientId: number): Promise<ClinicalNote[]>;
  getAllClinicalNotes(): Promise<ClinicalNote[]>;
  createClinicalNote(note: InsertClinicalNote): Promise<ClinicalNote>;
  updateClinicalNote(id: number, data: Partial<InsertClinicalNote>): Promise<ClinicalNote | undefined>;
  deleteClinicalNote(id: number): Promise<boolean>;

  getReferrals(patientId: number): Promise<Referral[]>;
  createReferral(referral: InsertReferral): Promise<Referral>;
  updateReferral(id: number, data: Partial<InsertReferral>): Promise<Referral | undefined>;
  deleteReferral(id: number): Promise<boolean>;

  getInvoices(patientId: number): Promise<Invoice[]>;
  createInvoice(invoice: InsertInvoice): Promise<Invoice>;
  createInvoiceWithStock(invoice: InsertInvoice, reason: string): Promise<Invoice>;
  updateInvoice(id: number, data: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  deleteInvoice(id: number): Promise<boolean>;
  getInvoiceTemplateSettings(): Promise<InvoiceTemplateSettings | undefined>;
  saveInvoiceTemplateSettings(data: Partial<InsertInvoiceTemplateSettings>): Promise<InvoiceTemplateSettings>;
  getReceptionClinicalDetailsVisible(): Promise<boolean>;
  saveReceptionClinicalDetailsVisible(visible: boolean, userId: string): Promise<void>;
  getReceptionVitals(id: number): Promise<ReceptionVitalsRecord>;
  saveReceptionVitals(id: number, input: ReceptionVitalsInput, userId: string): Promise<ReceptionVitalsRecord>;
  getPrimePricingRules(): Promise<PrimePricingRules | undefined>;
  savePrimePricingRules(data: Partial<InsertPrimePricingRules>): Promise<PrimePricingRules>;

  getConsentForms(patientId: number): Promise<ConsentForm[]>;
  createConsentForm(form: InsertConsentForm): Promise<ConsentForm>;
  updateConsentForm(id: number, data: Partial<InsertConsentForm>): Promise<ConsentForm | undefined>;
  deleteConsentForm(id: number): Promise<boolean>;

  getDocuments(patientId: number): Promise<Document[]>;
  getAllDocuments(): Promise<Document[]>;
  createDocument(doc: InsertDocument): Promise<Document>;
  updateDocument(id: number, data: Partial<InsertDocument>): Promise<Document | undefined>;
  deleteDocument(id: number): Promise<boolean>;

  getUserByPasscode(passcode: string): Promise<User | undefined>;
  getUserByPhone(phone: string): Promise<User | undefined>;

  getPatientProtocol(patientId: number): Promise<PatientProtocol | undefined>;
  savePatientProtocol(protocol: InsertPatientProtocol): Promise<PatientProtocol>;

  getMedicineCatalog(): Promise<MedicineCatalog[]>;
  createMedicineCatalogEntry(entry: InsertMedicineCatalog): Promise<MedicineCatalog>;
  updateMedicineCatalogEntry(id: number, data: Partial<InsertMedicineCatalog>): Promise<MedicineCatalog | undefined>;
  deleteMedicineCatalogEntry(id: number): Promise<boolean>;

  getFollowUpCalls(): Promise<FollowUpCall[]>;
  createFollowUpCall(call: InsertFollowUpCall): Promise<FollowUpCall>;
  updateFollowUpCall(id: number, data: Partial<InsertFollowUpCall>): Promise<FollowUpCall | undefined>;
  deleteFollowUpCall(id: number): Promise<boolean>;

  getAttendance(startDate?: string, endDate?: string): Promise<Attendance[]>;
  createAttendance(record: InsertAttendance): Promise<Attendance>;
  getStaffAttendance(employeeId: string, startDate: string, endDate: string): Promise<Attendance[]>;
  saveStaffAttendance(record: InsertAttendance): Promise<Attendance>;

  getExpenses(startDate?: string, endDate?: string): Promise<Expense[]>;
  createExpense(expense: InsertExpense): Promise<Expense>;

  getAllInvoices(): Promise<Invoice[]>;

  getBillingCatalog(): Promise<BillingCatalog[]>;
  getInventoryItems(): Promise<InventoryItem[]>;
  createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem>;
  updateInventoryItem(id: number, data: Partial<InsertInventoryItem>): Promise<InventoryItem | undefined>;
  deleteInventoryItem(id: number): Promise<boolean>;
  adjustInventoryItem(id: number, change: number, reason?: string): Promise<InventoryItem | undefined>;
  applyInvoiceStock(items: Array<{ catalogItemId?: number; inventoryItemId?: number; quantity?: number }>, direction: 1 | -1, reason: string): Promise<void>;
  getInventoryMovements(id: number): Promise<InventoryMovement[]>;
  getVaccinationSchedules(): Promise<VaccinationSchedule[]>;
  createVaccinationSchedule(schedule: InsertVaccinationSchedule): Promise<VaccinationSchedule>;
  updateVaccinationSchedule(id: number, data: Partial<InsertVaccinationSchedule>): Promise<VaccinationSchedule | undefined>;
  deleteVaccinationSchedule(id: number): Promise<boolean>;
  getVaccinationRecords(): Promise<VaccinationRecord[]>;
  createVaccinationRecord(record: InsertVaccinationRecord): Promise<VaccinationRecord>;
  getReferralPartners(): Promise<ReferralPartner[]>;
  createReferralPartner(data: InsertReferralPartner): Promise<ReferralPartner>;
  updateReferralPartner(id: number, data: Partial<InsertReferralPartner>): Promise<ReferralPartner | undefined>;
  deleteReferralPartner(id: number): Promise<boolean>;
  getReferralPartnerServices(partnerId: number): Promise<ReferralPartnerService[]>;
  upsertReferralPartnerServices(partnerId: number, rows: { name: string; price: number }[]): Promise<ReferralPartnerService[]>;
  updateReferralPartnerService(id: number, data: Partial<InsertReferralPartnerService>): Promise<ReferralPartnerService | undefined>;
  deleteReferralPartnerService(id: number): Promise<boolean>;
  getDiagnosticReferrals(): Promise<DiagnosticReferral[]>;
  getDiagnosticReferral(id: number): Promise<DiagnosticReferral | undefined>;
  createDiagnosticReferral(data: InsertDiagnosticReferral): Promise<DiagnosticReferral>;
  updateDiagnosticReferral(id: number, data: Partial<InsertDiagnosticReferral>): Promise<DiagnosticReferral | undefined>;
  createBillingCatalogItem(item: InsertBillingCatalog): Promise<BillingCatalog>;
  updateBillingCatalogItem(id: number, data: Partial<InsertBillingCatalog>): Promise<BillingCatalog | undefined>;
  deleteBillingCatalogItem(id: number): Promise<boolean>;

  getServicePackages(): Promise<ServicePackage[]>;
  getServicePackage(id: number): Promise<ServicePackage | undefined>;
  createServicePackage(pkg: InsertServicePackage): Promise<ServicePackage>;
  updateServicePackage(id: number, data: Partial<InsertServicePackage>): Promise<ServicePackage | undefined>;
  deleteServicePackage(id: number): Promise<boolean>;
  getPackageItems(packageId: number): Promise<PackageItem[]>;
  addPackageItem(item: InsertPackageItem): Promise<PackageItem>;
  deletePackageItem(id: number): Promise<boolean>;
  replacePackageItems(packageId: number, items: Omit<InsertPackageItem, "packageId">[]): Promise<PackageItem[]>;

  getPregnancyMetricById(id: number): Promise<PregnancyMetric | undefined>;
  updatePregnancyMetric(id: number, data: Partial<InsertPregnancyMetric>): Promise<PregnancyMetric | undefined>;

  // Pregnancy Hub self-tracking
  getWaterLogs(patientId: number, date?: string): Promise<WaterLog[]>;
  getWaterLog(id: number): Promise<WaterLog | undefined>;
  addWaterLog(log: InsertWaterLog): Promise<WaterLog>;
  deleteWaterLog(id: number): Promise<boolean>;

  getWeightLogs(patientId: number): Promise<WeightLog[]>;
  addWeightLog(log: InsertWeightLog): Promise<WeightLog>;

  getBpLogs(patientId: number): Promise<BpLog[]>;
  addBpLog(log: InsertBpLog): Promise<BpLog>;

  getMedicationLogs(patientId: number, date?: string): Promise<MedicationLog[]>;
  addMedicationLog(log: InsertMedicationLog): Promise<MedicationLog>;
  deleteMedicationLog(patientId: number, medicationId: number, takenDate: string): Promise<boolean>;

  getPatientDocuments(patientId: number): Promise<PatientDocument[]>;
  getPatientDocument(id: number): Promise<PatientDocument | undefined>;
  createPatientDocument(doc: InsertPatientDocument): Promise<PatientDocument>;
  deletePatientDocument(id: number): Promise<boolean>;

  getPostopObservations(patientId: number): Promise<PostopObservation[]>;
  createPostopObservation(obs: InsertPostopObservation): Promise<PostopObservation>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async updateUserPhone(id: string, phone: string | null): Promise<User | undefined> {
    const [updated] = await db.update(users).set({ phone }).where(eq(users.id, id)).returning();
    return updated;
  }

  async updateUserEmail(id: string, email: string | null): Promise<User | undefined> {
    const [updated] = await db.update(users).set({ email }).where(eq(users.id, id)).returning();
    return updated;
  }

  async updateUserDisplayName(id: string, displayName: string | null): Promise<User | undefined> {
    const [updated] = await db.update(users).set({ displayName }).where(eq(users.id, id)).returning();
    return updated;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getPatients(): Promise<Patient[]> {
    return db.select().from(patients);
  }

  async getPatient(id: number): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.id, id));
    return patient;
  }

  async createPatient(patient: InsertPatient): Promise<Patient> {
    const [created] = await db.insert(patients).values(patient).returning();
    return created;
  }

  async updatePatient(id: number, data: Partial<InsertPatient>): Promise<Patient | undefined> {
    const [updated] = await db.update(patients).set(data).where(eq(patients.id, id)).returning();
    return updated;
  }

  async saveReceptionDetailsEdit(id: number, input: ReceptionDetailsEditInput, actor: ReceptionDetailsEditActor): Promise<Patient> {
    return db.transaction((tx) => commitReceptionDetailsEdit({
      async lockPatient(patientId) {
        const [patient] = await tx.select().from(patients).where(eq(patients.id, patientId)).for("update");
        return patient;
      },
      async updatePatient(patientId, update) {
        const [updated] = await tx.update(patients).set(update).where(eq(patients.id, patientId)).returning();
        return updated;
      },
    }, id, input, actor));
  }

  async updatePatientRiskData(id: number, data: { riskScore?: Record<string, unknown>; trimesterChecklist?: Record<string, unknown> }): Promise<void> {
    if (data.riskScore !== undefined && data.trimesterChecklist !== undefined) {
      await db.execute(
        sql`UPDATE patients SET risk_score = ${JSON.stringify(data.riskScore)}::jsonb, trimester_checklist = ${JSON.stringify(data.trimesterChecklist)}::jsonb WHERE id = ${id}`
      );
    } else if (data.riskScore !== undefined) {
      await db.execute(
        sql`UPDATE patients SET risk_score = ${JSON.stringify(data.riskScore)}::jsonb WHERE id = ${id}`
      );
    } else if (data.trimesterChecklist !== undefined) {
      await db.execute(
        sql`UPDATE patients SET trimester_checklist = ${JSON.stringify(data.trimesterChecklist)}::jsonb WHERE id = ${id}`
      );
    }
  }

  async getProviders(): Promise<Provider[]> {
    return db.select().from(providers);
  }

  async getProvider(id: number): Promise<Provider | undefined> {
    const [provider] = await db.select().from(providers).where(eq(providers.id, id));
    return provider;
  }

  async createProvider(provider: InsertProvider): Promise<Provider> {
    const [created] = await db.insert(providers).values(provider).returning();
    return created;
  }

  async updateProvider(id: number, data: Partial<InsertProvider>): Promise<Provider | undefined> {
    const [updated] = await db.update(providers).set(data).where(eq(providers.id, id)).returning();
    return updated;
  }

  async getServices(): Promise<Service[]> {
    return db.select().from(services);
  }

  async createService(service: InsertService): Promise<Service> {
    const [created] = await db.insert(services).values(service).returning();
    return created;
  }

  async getAppointments(): Promise<Appointment[]> {
    return db.select().from(appointments);
  }

  async getAppointmentsByDate(date: string): Promise<Appointment[]> {
    return db.select().from(appointments).where(eq(appointments.date, date));
  }

  async getAppointmentsByRange(from?: string, to?: string): Promise<Appointment[]> {
    return db.select().from(appointments).where(and(
      from ? gte(appointments.date, from) : undefined,
      to ? lte(appointments.date, to) : undefined,
    ));
  }

  async getAppointmentsByPatient(patientId: number): Promise<Appointment[]> {
    return db.select().from(appointments).where(eq(appointments.patientId, patientId));
  }

  async createAppointment(appt: InsertAppointment): Promise<Appointment> {
    const [created] = await db.insert(appointments).values(appt).returning();
    return created;
  }

  async updateAppointment(id: number, data: Partial<InsertAppointment>): Promise<Appointment | undefined> {
    return db.transaction(async (tx) => {
      const [updated] = await tx.update(appointments).set(data).where(eq(appointments.id, id)).returning();
      if (["cancelled", "canceled", "no-show"].includes(String(data.status).toLowerCase())) {
        await tx.execute(sql`DELETE FROM onboarding_links WHERE appointment_id = ${id}`);
      }
      if (["cancelled", "canceled", "no-show"].includes(String(data.status).toLowerCase()) || data.visitMode && data.visitMode !== "telemedicine") {
        await tx.execute(sql`UPDATE online_consultations SET revoked = true, meeting_ended = true,
          clinician_started = false, patient_admitted = false, patient_attendee_id = NULL,
          encrypted_patient_join_token = NULL, clinician_attendee_id = NULL,
          encrypted_clinician_join_token = NULL, updated_at = now() WHERE appointment_id = ${id}`);
      }
      return updated;
    });
  }

  async getLabTasks(): Promise<LabTask[]> {
    return db.select().from(labTasks);
  }

  async createLabTask(task: InsertLabTask): Promise<LabTask> {
    const [created] = await db.insert(labTasks).values(task).returning();
    return created;
  }

  async updateLabTask(id: number, data: Partial<InsertLabTask>): Promise<LabTask | undefined> {
    const [updated] = await db.update(labTasks).set(data).where(eq(labTasks.id, id)).returning();
    return updated;
  }

  async getNutritionPlans(): Promise<NutritionPlan[]> {
    return db.select().from(nutritionPlans);
  }

  async createNutritionPlan(plan: InsertNutritionPlan): Promise<NutritionPlan> {
    const [created] = await db.insert(nutritionPlans).values(plan).returning();
    return created;
  }

  async getWorkouts(): Promise<Workout[]> {
    return db.select().from(workouts);
  }

  async createWorkout(workout: InsertWorkout): Promise<Workout> {
    const [created] = await db.insert(workouts).values(workout).returning();
    return created;
  }

  async getHormoneReadings(patientId: number): Promise<HormoneReading[]> {
    return db.select().from(hormoneReadings).where(eq(hormoneReadings.patientId, patientId));
  }

  async createHormoneReading(reading: InsertHormoneReading): Promise<HormoneReading> {
    const [created] = await db.insert(hormoneReadings).values(reading).returning();
    return created;
  }

  async getPregnancyMetrics(patientId: number): Promise<PregnancyMetric[]> {
    return db.select().from(pregnancyMetrics).where(eq(pregnancyMetrics.patientId, patientId));
  }

  async createPregnancyMetric(metric: InsertPregnancyMetric): Promise<PregnancyMetric> {
    const [created] = await db.insert(pregnancyMetrics).values(metric).returning();
    return created;
  }

  async getFollicleData(patientId: number): Promise<FollicleData[]> {
    return db.select().from(follicleData).where(eq(follicleData.patientId, patientId));
  }

  async createFollicleData(data: InsertFollicleData): Promise<FollicleData> {
    const [created] = await db.insert(follicleData).values(data).returning();
    return created;
  }

  async getUsgData(patientId: number): Promise<UsgData[]> {
    return db.select().from(usgData).where(eq(usgData.patientId, patientId));
  }

  async createUsgData(data: InsertUsgData): Promise<UsgData> {
    const [created] = await db.insert(usgData).values(data).returning();
    return created;
  }

  async getLabResults(patientId: number): Promise<LabResult[]> {
    return db.select().from(labResults).where(eq(labResults.patientId, patientId));
  }

  async getLabResultsByTask(labTaskId: number): Promise<LabResult[]> {
    return db.select().from(labResults).where(eq(labResults.labTaskId, labTaskId));
  }

  async createLabResult(result: InsertLabResult): Promise<LabResult> {
    return db.transaction(async (tx) => {
      const details = result.results && typeof result.results === "object" && !Array.isArray(result.results)
        ? result.results as Record<string, unknown> : null;
      const sourceKey = details?.source === "Patient-uploaded lab report" ? "patient" : "document";
      const sourceDocumentId = details?.sourceDocumentId;
      const patientDocumentId = details?.sourcePatientDocumentId ?? (sourceKey === "patient" ? sourceDocumentId : undefined);
      if (sourceKey === "document" && sourceDocumentId != null) {
        const id = Number(sourceDocumentId);
        if (!Number.isSafeInteger(id) || id < 1 || !result.patientId) throw Object.assign(new Error("Invalid source report."), { status: 400 });
        const source = await tx.select({ id: documents.id }).from(documents)
          .where(and(eq(documents.id, id), eq(documents.patientId, result.patientId))).for("share");
        if (!source.length) throw Object.assign(new Error("Source report no longer exists."), { status: 409 });
      }
      if (patientDocumentId != null) {
        const id = Number(patientDocumentId);
        if (!Number.isSafeInteger(id) || id < 1 || !result.patientId) throw Object.assign(new Error("Invalid source report."), { status: 400 });
        const source = await tx.select({ id: patientDocuments.id }).from(patientDocuments)
          .where(and(eq(patientDocuments.id, id), eq(patientDocuments.patientId, result.patientId))).for("share");
        if (!source.length) throw Object.assign(new Error("Source report no longer exists."), { status: 409 });
      }
      const [created] = await tx.insert(labResults).values(result).returning();
      return created;
    }).then(async (created) => {
      await markPregnantIfUptPositive(pool, created.patientId);
      return created;
    });
  }

  async getVisitHistory(patientId: number): Promise<VisitHistory[]> {
    return db.select().from(visitHistory)
      .where(eq(visitHistory.patientId, patientId))
      .orderBy(visitHistory.date, visitHistory.id);
  }

  async getAllVisitHistory(): Promise<VisitHistory[]> {
    return db.select().from(visitHistory).orderBy(visitHistory.date);
  }

  async createVisitHistory(visit: InsertVisitHistory): Promise<VisitHistory> {
    const [created] = await db.insert(visitHistory).values(visit).returning();
    await markPregnantIfUptPositive(pool, created.patientId);
    return created;
  }

  async updateVisitHistory(id: number, data: Partial<InsertVisitHistory>): Promise<VisitHistory | undefined> {
    const [updated] = await db.update(visitHistory).set(data).where(eq(visitHistory.id, id)).returning();
    if (updated) await markPregnantIfUptPositive(pool, updated.patientId);
    return updated;
  }

  async prescriptionTranscriptionTransaction<T>(work: (tx: TranscriptionTx) => Promise<T>): Promise<T> {
    return db.transaction((tx) => work({
      async lockAppointment(id) {
        const [row] = await tx.select({ id: appointments.id, patientId: appointments.patientId, date: appointments.date })
          .from(appointments).where(eq(appointments.id, id)).for("update");
        return row;
      },
      async linkedTranscription(appointmentId, patientId) {
        const [row] = await tx.select().from(visitHistory).where(and(eq(visitHistory.patientId, patientId),
          sql`${visitHistory.prescriptions}->>'source' = 'receptionist-paper-transcription'`,
          sql`${visitHistory.prescriptions}->>'doctorIssuedPaper' = 'true'`,
          sql`${visitHistory.prescriptions}->>'linkedAppointmentId' = ${String(appointmentId)}`)).limit(1);
        return row;
      },
      async lockVisit(id) {
        const [row] = await tx.select().from(visitHistory).where(eq(visitHistory.id, id)).for("update");
        return row ? { ...row, patientId: row.patientId } : undefined;
      },
      async createVisit(data) {
        const [created] = await tx.insert(visitHistory).values(data as InsertVisitHistory).returning();
        return created;
      },
      async updateVisit(id, data) {
        const [updated] = await tx.update(visitHistory).set(data as Partial<InsertVisitHistory>).where(eq(visitHistory.id, id)).returning();
        return updated;
      },
      getMedications: (patientId, ids) => tx.select().from(medications)
        .where(and(eq(medications.patientId, patientId), inArray(medications.id, ids))),
      async createMedication(data) {
        const [created] = await tx.insert(medications).values(data).returning();
        return created;
      },
      async updateMedication(id, data) {
        const [updated] = await tx.update(medications).set(data).where(eq(medications.id, id)).returning();
        return updated;
      },
      async deleteMedication(id) {
        const [deleted] = await tx.delete(medications).where(eq(medications.id, id)).returning({ id: medications.id });
        return !!deleted;
      },
      async createPatientDocument(data) {
        const [created] = await tx.insert(patientDocuments).values(data).returning();
        return created;
      },
    }));
  }

  async getMedications(patientId: number): Promise<Medication[]> {
    return db.select().from(medications).where(eq(medications.patientId, patientId));
  }

  async getMedicineSuggestionSources() {
    const [catalog, visits, savedMedications] = await Promise.all([
      this.getMedicineCatalog(),
      db.select({ prescriptions: visitHistory.prescriptions }).from(visitHistory).orderBy(desc(visitHistory.date)),
      db.select({
        name: medications.name, dose: medications.dose, frequency: medications.frequency,
        duration: medications.duration, instructions: medications.instructions, route: medications.route,
      }).from(medications).orderBy(desc(medications.id)),
    ]);
    return { catalog, prescriptions: visits.map((visit) => visit.prescriptions), medications: savedMedications };
  }

  async createMedication(med: InsertMedication): Promise<Medication> {
    const [created] = await db.insert(medications).values(med).returning();
    return created;
  }

  async updateMedication(id: number, data: Partial<InsertMedication>): Promise<Medication | undefined> {
    const [updated] = await db.update(medications).set(data).where(eq(medications.id, id)).returning();
    return updated;
  }

  async deleteMedication(id: number): Promise<boolean> {
    const [deleted] = await db.delete(medications).where(eq(medications.id, id)).returning();
    return !!deleted;
  }

  async getClinicalNotes(patientId: number): Promise<ClinicalNote[]> {
    return db.select().from(clinicalNotes).where(eq(clinicalNotes.patientId, patientId));
  }

  async getAllClinicalNotes(): Promise<ClinicalNote[]> {
    return db.select().from(clinicalNotes).orderBy(clinicalNotes.date);
  }

  async createClinicalNote(note: InsertClinicalNote): Promise<ClinicalNote> {
    const [created] = await db.insert(clinicalNotes).values(note).returning();
    return created;
  }

  async updateClinicalNote(id: number, data: Partial<InsertClinicalNote>): Promise<ClinicalNote | undefined> {
    const [updated] = await db.update(clinicalNotes).set(data).where(eq(clinicalNotes.id, id)).returning();
    return updated;
  }

  async deleteClinicalNote(id: number): Promise<boolean> {
    const [deleted] = await db.delete(clinicalNotes).where(eq(clinicalNotes.id, id)).returning();
    return !!deleted;
  }

  async getReferrals(patientId: number): Promise<Referral[]> {
    return db.select().from(referrals).where(eq(referrals.patientId, patientId));
  }

  async createReferral(referral: InsertReferral): Promise<Referral> {
    const [created] = await db.insert(referrals).values(referral).returning();
    return created;
  }

  async updateReferral(id: number, data: Partial<InsertReferral>): Promise<Referral | undefined> {
    const [updated] = await db.update(referrals).set(data).where(eq(referrals.id, id)).returning();
    return updated;
  }

  async deleteReferral(id: number): Promise<boolean> {
    const [deleted] = await db.delete(referrals).where(eq(referrals.id, id)).returning();
    return !!deleted;
  }

  async getInvoices(patientId: number): Promise<Invoice[]> {
    return db.select().from(invoices).where(eq(invoices.patientId, patientId));
  }

  async createInvoice(invoice: InsertInvoice): Promise<Invoice> {
    const [created] = await db.insert(invoices).values(invoice).returning();
    return created;
  }

  async createInvoiceWithStock(invoice: InsertInvoice, reason: string): Promise<Invoice> {
    return db.transaction(async (tx) => {
      const [created] = await tx.insert(invoices).values(invoice).returning();
      const lines = Array.isArray(invoice.items) ? invoice.items as Array<{ inventoryItemId?: number; quantity?: number }> : [];
      const quantitiesByItem = new Map<number, number>();
      for (const line of lines) {
        const itemId = Number(line.inventoryItemId);
        const quantity = Number(line.quantity);
        if (!Number.isInteger(itemId) || itemId <= 0 || !Number.isFinite(quantity) || quantity <= 0) continue;
        quantitiesByItem.set(itemId, (quantitiesByItem.get(itemId) || 0) + quantity);
      }

      for (const [itemId, quantity] of quantitiesByItem) {
        const [updated] = await tx.update(inventoryItems)
          .set({
            quantity: sql`${inventoryItems.quantity} - ${quantity}`,
            updatedAt: new Date().toISOString(),
          })
          .where(and(
            eq(inventoryItems.id, itemId),
            eq(inventoryItems.isActive, true),
            gte(inventoryItems.quantity, quantity),
          ))
          .returning({ id: inventoryItems.id });
        if (!updated) {
          const [item] = await tx.select({ name: inventoryItems.name, quantity: inventoryItems.quantity })
            .from(inventoryItems)
            .where(eq(inventoryItems.id, itemId));
          if (!item) throw new Error("A selected product is no longer available");
          throw new Error(`Not enough stock for ${item.name}. Available: ${item.quantity}; requested: ${quantity}`);
        }

        await tx.insert(inventoryMovements).values({
          itemId,
          change: -quantity,
          reason: `${reason} · invoice #${created.id}`,
          createdAt: new Date().toISOString(),
        });
      }
      return created;
    });
  }

  async updateInvoice(id: number, data: Partial<InsertInvoice>): Promise<Invoice | undefined> {
    const [updated] = await db.update(invoices).set(data).where(eq(invoices.id, id)).returning();
    return updated;
  }

  async deleteInvoice(id: number): Promise<boolean> {
    const [deleted] = await db.delete(invoices).where(eq(invoices.id, id)).returning();
    return !!deleted;
  }

  async getInvoiceTemplateSettings(): Promise<InvoiceTemplateSettings | undefined> {
    const [settings] = await db.select().from(invoiceTemplateSettings).where(eq(invoiceTemplateSettings.id, 1)).limit(1);
    return settings;
  }

  async getReceptionClinicalDetailsVisible(): Promise<boolean> {
    const [setting] = await db.select().from(clinicReceptionAccess).where(eq(clinicReceptionAccess.id, 1));
    return setting?.clinicalDetailsVisible === true;
  }

  async saveReceptionClinicalDetailsVisible(visible: boolean, userId: string): Promise<void> {
    const values = { clinicalDetailsVisible: visible, updatedBy: userId, updatedAt: new Date().toISOString() };
    await db.insert(clinicReceptionAccess).values({ id: 1, ...values })
      .onConflictDoUpdate({ target: clinicReceptionAccess.id, set: values });
  }

  async getReceptionVitals(id: number): Promise<ReceptionVitalsRecord> {
    const [row] = await db.select({ appointment: appointments, patient: patients }).from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id)).where(eq(appointments.id, id));
    if (!row) throw Object.assign(new Error("Appointment or associated patient not found"), { status: 404 });
    const historical = await db.execute(sql`
      SELECT height FROM (
        SELECT vitals->>'height' AS height,date::text AS recorded_date,id
        FROM appointments WHERE patient_id=${row.patient.id} AND id<>${id} AND date<=${row.appointment.date}
        UNION ALL
        SELECT vitals->>'height' AS height,date::text AS recorded_date,id
        FROM visit_history WHERE patient_id=${row.patient.id} AND date<=${row.appointment.date}::date
      ) readings WHERE height IS NOT NULL AND height ~ '^[0-9]+([.][0-9]+)?$'
        AND CASE WHEN height ~ '^[0-9]+([.][0-9]+)?$' THEN height::numeric BETWEEN 30 AND 250 ELSE false END
      ORDER BY recorded_date DESC,id DESC LIMIT 1
    `);
    return {
      appointmentId: id, patientId: row.appointment.patientId!,
      vitals: receptionMeasurements(row.appointment.vitals), lmp: row.appointment.patientReportedLmp?.value ?? null,
      prefill: receptionVitalsPrefill(row.patient, row.appointment.patientReportedLmp, historical.rows[0]?.height),
    };
  }

  async saveReceptionVitals(id: number, input: ReceptionVitalsInput, userId: string): Promise<ReceptionVitalsRecord> {
    return db.transaction(async (tx) => {
      const [appointment] = await tx.select().from(appointments).where(eq(appointments.id, id)).for("update");
      if (!appointment?.patientId) throw Object.assign(new Error("Appointment or associated patient not found"), { status: 404 });
      assertPreconsult(appointment);
      const [patient] = await tx.select().from(patients).where(eq(patients.id, appointment.patientId)).for("update");
      if (!patient) throw Object.assign(new Error("Associated patient not found"), { status: 404 });
      const update = prepareReceptionVitals(appointment.vitals, input, userId);
      await tx.update(appointments).set(update).where(eq(appointments.id, id));
      const history = patient.history && typeof patient.history === "object" && !Array.isArray(patient.history)
        ? patient.history as Record<string, unknown> : {};
      // Patient-reported dates remain separate from clinician-confirmed pregnancy dates.
      await tx.update(patients).set({ history: { ...history, patientReportedLmp: { ...update.patientReportedLmp, appointmentId: id } } })
        .where(eq(patients.id, patient.id));
      return { appointmentId: id, patientId: patient.id, vitals: receptionMeasurements(update.vitals), lmp: input.lmp };
    });
  }

  async saveInvoiceTemplateSettings(data: Partial<InsertInvoiceTemplateSettings>): Promise<InvoiceTemplateSettings> {
    const updatedAt = new Date().toISOString();
    const [settings] = await db.insert(invoiceTemplateSettings)
      .values({ id: 1, ...data, updatedAt })
      .onConflictDoUpdate({ target: invoiceTemplateSettings.id, set: { ...data, updatedAt } })
      .returning();
    return settings;
  }

  async getPrimePricingRules(): Promise<PrimePricingRules | undefined> {
    const [rules] = await db.select().from(primePricingRules).where(eq(primePricingRules.id, 1)).limit(1);
    return rules;
  }

  async savePrimePricingRules(data: Partial<InsertPrimePricingRules>): Promise<PrimePricingRules> {
    const updatedAt = new Date().toISOString();
    const [rules] = await db.insert(primePricingRules)
      .values({ id: 1, ...data, updatedAt })
      .onConflictDoUpdate({ target: primePricingRules.id, set: { ...data, updatedAt } })
      .returning();
    return rules;
  }

  async getConsentForms(patientId: number): Promise<ConsentForm[]> {
    return db.select().from(consentForms).where(eq(consentForms.patientId, patientId));
  }

  async createConsentForm(form: InsertConsentForm): Promise<ConsentForm> {
    const [created] = await db.insert(consentForms).values(form).returning();
    return created;
  }

  async updateConsentForm(id: number, data: Partial<InsertConsentForm>): Promise<ConsentForm | undefined> {
    const [updated] = await db.update(consentForms).set(data).where(eq(consentForms.id, id)).returning();
    return updated;
  }

  async deleteConsentForm(id: number): Promise<boolean> {
    const [deleted] = await db.delete(consentForms).where(eq(consentForms.id, id)).returning();
    return !!deleted;
  }

  async getDocuments(patientId: number): Promise<Document[]> {
    return db.select().from(documents).where(eq(documents.patientId, patientId));
  }

  async getAllDocuments(): Promise<Document[]> {
    return db.select().from(documents);
  }

  async createDocument(doc: InsertDocument): Promise<Document> {
    const [created] = await db.insert(documents).values(doc).returning();
    return created;
  }

  async updateDocument(id: number, data: Partial<InsertDocument>): Promise<Document | undefined> {
    const [updated] = await db.update(documents).set(data).where(eq(documents.id, id)).returning();
    return updated;
  }

  async deleteDocument(id: number): Promise<boolean> {
    const [deleted] = await db.delete(documents).where(eq(documents.id, id)).returning();
    return !!deleted;
  }

  async getUserByPasscode(passcode: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.password, passcode));
    return user;
  }

  async getUserByPhone(phone: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.phone, phone));
    return user;
  }

  async getPatientProtocol(patientId: number): Promise<PatientProtocol | undefined> {
    const [latest] = await db.select().from(patientProtocols).where(eq(patientProtocols.patientId, patientId))
      .orderBy(desc(patientProtocols.id)).limit(1);
    return latest;
  }

  async savePatientProtocol(protocol: InsertPatientProtocol): Promise<PatientProtocol> {
    const [saved] = await db.insert(patientProtocols).values(protocol).returning();
    return saved;
  }

  async getMedicineCatalog(): Promise<MedicineCatalog[]> {
    return db.select().from(medicineCatalog).where(eq(medicineCatalog.isActive, true));
  }

  async createMedicineCatalogEntry(entry: InsertMedicineCatalog): Promise<MedicineCatalog> {
    const [created] = await db.insert(medicineCatalog).values(entry).returning();
    return created;
  }

  async updateMedicineCatalogEntry(id: number, data: Partial<InsertMedicineCatalog>): Promise<MedicineCatalog | undefined> {
    const [updated] = await db.update(medicineCatalog).set(data).where(eq(medicineCatalog.id, id)).returning();
    return updated;
  }

  async deleteMedicineCatalogEntry(id: number): Promise<boolean> {
    const [deleted] = await db.update(medicineCatalog).set({ isActive: false }).where(eq(medicineCatalog.id, id)).returning();
    return !!deleted;
  }

  async getFollowUpCalls(): Promise<FollowUpCall[]> {
    return db.select().from(followUpCalls);
  }

  async createFollowUpCall(call: InsertFollowUpCall): Promise<FollowUpCall> {
    const [created] = await db.insert(followUpCalls).values(call).returning();
    return created;
  }

  async updateFollowUpCall(id: number, data: Partial<InsertFollowUpCall>): Promise<FollowUpCall | undefined> {
    const [updated] = await db.update(followUpCalls).set(data).where(eq(followUpCalls.id, id)).returning();
    return updated;
  }

  async deleteFollowUpCall(id: number): Promise<boolean> {
    const result = await db.delete(followUpCalls).where(eq(followUpCalls.id, id)).returning();
    return result.length > 0;
  }

  async getAttendance(startDate?: string, endDate?: string): Promise<Attendance[]> {
    const conditions = [];
    if (startDate) conditions.push(gte(attendance.date, startDate));
    if (endDate) conditions.push(lte(attendance.date, endDate));
    if (conditions.length > 0) {
      return db.select().from(attendance).where(and(...conditions)).orderBy(desc(attendance.date));
    }
    return db.select().from(attendance).orderBy(desc(attendance.date));
  }

  async createAttendance(record: InsertAttendance): Promise<Attendance> {
    const [shift] = record.employeeId ? await db.select().from(staffAttendanceShifts).where(eq(staffAttendanceShifts.employeeId, record.employeeId)) : [];
    const timing = attendanceTiming(record.date, record.clockIn, shift || null);
    if (record.timeOffPeriod === "morning") timing.lateMinutes = null;
    const [created] = await db.insert(attendance).values({ ...record, ...timing }).returning();
    return created;
  }

  async withStaffAttendanceLock<T>(employeeId: string, work: (store: Pick<StaffAttendanceStore, "list" | "save">) => Promise<T>): Promise<T> {
    return db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`staff-attendance:${employeeId}`}))`);
      return work({
        list: (id, start, end) => this.getStaffAttendance(id, start, end, tx),
        save: (record) => this.saveStaffAttendance(record, tx),
      });
    });
  }

  async getStaffAttendance(employeeId: string, startDate: string, endDate: string, client: Pick<typeof db, "select" | "insert"> = db): Promise<Attendance[]> {
    return client.select().from(attendance).where(and(
      eq(attendance.employeeId, employeeId),
      gte(attendance.date, startDate),
      lte(attendance.date, endDate),
    )).orderBy(desc(attendance.date));
  }

  async saveStaffAttendance(record: InsertAttendance, client: Pick<typeof db, "select" | "insert"> = db): Promise<Attendance> {
    const [previous] = record.employeeId ? await this.getStaffAttendance(record.employeeId, record.date, record.date, client) : [];
    const sameClockIn = !!record.clockIn && previous?.clockIn === record.clockIn;
    const [shift] = !sameClockIn && record.employeeId ? await client.select().from(staffAttendanceShifts).where(eq(staffAttendanceShifts.employeeId, record.employeeId)) : [];
    const timing = sameClockIn
      ? { shiftStart: previous.shiftStart, graceMinutes: previous.graceMinutes, lateMinutes: previous.lateMinutes }
      : attendanceTiming(record.date, record.clockIn, shift || null);
    if (record.timeOffPeriod === "morning") timing.lateMinutes = null;
    const [saved] = await client.insert(attendance).values({ ...record, ...timing }).onConflictDoUpdate({
      target: [attendance.employeeId, attendance.date],
      set: {
        employeeName: record.employeeName,
        role: record.role,
        clockIn: record.clockIn,
        clockOut: record.clockOut,
        status: record.status,
        hoursWorked: record.hoursWorked,
        notes: record.notes,
        timeOffPeriod: record.timeOffPeriod,
        ...timing,
      },
    }).returning();
    return saved;
  }

  async getExpenses(startDate?: string, endDate?: string): Promise<Expense[]> {
    const conditions = [];
    if (startDate) conditions.push(gte(expenses.date, startDate));
    if (endDate) conditions.push(lte(expenses.date, endDate));
    if (conditions.length > 0) {
      return db.select().from(expenses).where(and(...conditions)).orderBy(desc(expenses.date));
    }
    return db.select().from(expenses).orderBy(desc(expenses.date));
  }

  async createExpense(expense: InsertExpense): Promise<Expense> {
    const [created] = await db.insert(expenses).values(expense).returning();
    return created;
  }

  async getAllInvoices(): Promise<Invoice[]> {
    return db.select().from(invoices);
  }

  async getInventoryItems(): Promise<InventoryItem[]> {
    return db.select().from(inventoryItems).orderBy(inventoryItems.category, inventoryItems.name);
  }

  async createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem> {
    const [created] = await db.insert(inventoryItems).values({ ...item, updatedAt: new Date().toISOString() }).returning();
    if (created.quantity) {
      await db.insert(inventoryMovements).values({ itemId: created.id, change: created.quantity, reason: "Opening stock", createdAt: new Date().toISOString() });
    }
    return created;
  }

  async updateInventoryItem(id: number, data: Partial<InsertInventoryItem>): Promise<InventoryItem | undefined> {
    const [updated] = await db.update(inventoryItems).set({ ...data, updatedAt: new Date().toISOString() }).where(eq(inventoryItems.id, id)).returning();
    return updated;
  }

  async deleteInventoryItem(id: number): Promise<boolean> {
    const result = await db.delete(inventoryItems).where(eq(inventoryItems.id, id)).returning();
    return result.length > 0;
  }

  async adjustInventoryItem(id: number, change: number, reason?: string): Promise<InventoryItem | undefined> {
    const [updated] = await db
      .update(inventoryItems)
      .set({ quantity: sql`GREATEST(0, ${inventoryItems.quantity} + ${change})`, updatedAt: new Date().toISOString() })
      .where(eq(inventoryItems.id, id))
      .returning();
    if (updated) {
      await db.insert(inventoryMovements).values({ itemId: id, change, reason: reason || null, createdAt: new Date().toISOString() });
    }
    return updated;
  }

  async applyInvoiceStock(items: Array<{ catalogItemId?: number; inventoryItemId?: number; quantity?: number }>, direction: 1 | -1, reason: string): Promise<void> {
    for (const line of items) {
      const inventoryItemId = Number(line?.inventoryItemId);
      const quantity = Number(line?.quantity);
      if (inventoryItemId > 0 && quantity > 0) {
        await this.adjustInventoryItem(inventoryItemId, direction * quantity, reason);
        continue;
      }
      // Keep restoring quantities for invoices created before products were billed directly.
      if (direction !== 1) continue;
      const catalogItemId = Number(line?.catalogItemId);
      if (!catalogItemId || !(quantity > 0)) continue;
      const linked = await db.select().from(inventoryItems).where(and(eq(inventoryItems.catalogItemId, catalogItemId), eq(inventoryItems.isActive, true)));
      for (const item of linked) {
        await this.adjustInventoryItem(item.id, direction * quantity, reason);
      }
    }
  }

  async getInventoryMovements(id: number): Promise<InventoryMovement[]> {
    return db.select().from(inventoryMovements).where(eq(inventoryMovements.itemId, id)).orderBy(desc(inventoryMovements.id));
  }

  async getVaccinationSchedules(): Promise<VaccinationSchedule[]> {
    return db.select().from(vaccinationSchedules).orderBy(vaccinationSchedules.vaccineName, vaccinationSchedules.id);
  }

  async createVaccinationSchedule(schedule: InsertVaccinationSchedule): Promise<VaccinationSchedule> {
    const [created] = await db.insert(vaccinationSchedules).values(schedule).returning();
    return created;
  }

  async updateVaccinationSchedule(id: number, data: Partial<InsertVaccinationSchedule>): Promise<VaccinationSchedule | undefined> {
    const [updated] = await db.update(vaccinationSchedules).set(data).where(eq(vaccinationSchedules.id, id)).returning();
    return updated;
  }

  async deleteVaccinationSchedule(id: number): Promise<boolean> {
    const [deleted] = await db.delete(vaccinationSchedules).where(eq(vaccinationSchedules.id, id)).returning();
    return !!deleted;
  }

  async getVaccinationRecords(): Promise<VaccinationRecord[]> {
    return db.select().from(vaccinationRecords);
  }

  async createVaccinationRecord(record: InsertVaccinationRecord): Promise<VaccinationRecord> {
    const [created] = await db.insert(vaccinationRecords).values(record).returning();
    return created;
  }

  async getReferralPartners(): Promise<ReferralPartner[]> {
    return db.select().from(referralPartners).orderBy(referralPartners.name);
  }

  async createReferralPartner(data: InsertReferralPartner): Promise<ReferralPartner> {
    const [created] = await db.insert(referralPartners).values(data).returning();
    return created;
  }

  async updateReferralPartner(id: number, data: Partial<InsertReferralPartner>): Promise<ReferralPartner | undefined> {
    const [updated] = await db.update(referralPartners).set(data).where(eq(referralPartners.id, id)).returning();
    return updated;
  }

  async deleteReferralPartner(id: number): Promise<boolean> {
    const used = await db.select({ id: diagnosticReferrals.id }).from(diagnosticReferrals).where(eq(diagnosticReferrals.partnerId, id)).limit(1);
    if (used.length) {
      await db.update(referralPartners).set({ isActive: false }).where(eq(referralPartners.id, id));
      return true;
    }
    const result = await db.delete(referralPartners).where(eq(referralPartners.id, id)).returning();
    return result.length > 0;
  }

  async getReferralPartnerServices(partnerId: number): Promise<ReferralPartnerService[]> {
    return db.select().from(referralPartnerServices).where(eq(referralPartnerServices.partnerId, partnerId)).orderBy(referralPartnerServices.name);
  }

  async upsertReferralPartnerServices(partnerId: number, rows: { name: string; price: number }[]): Promise<ReferralPartnerService[]> {
    if (!rows.length) return [];
    return db.insert(referralPartnerServices)
      .values(rows.map((r) => ({ partnerId, name: r.name, price: r.price, isActive: true })))
      .onConflictDoUpdate({
        target: [referralPartnerServices.partnerId, referralPartnerServices.name],
        set: { price: sql`excluded.price`, isActive: true },
      })
      .returning();
  }

  async updateReferralPartnerService(id: number, data: Partial<InsertReferralPartnerService>): Promise<ReferralPartnerService | undefined> {
    const [updated] = await db.update(referralPartnerServices).set(data).where(eq(referralPartnerServices.id, id)).returning();
    return updated;
  }

  async deleteReferralPartnerService(id: number): Promise<boolean> {
    const result = await db.delete(referralPartnerServices).where(eq(referralPartnerServices.id, id)).returning();
    return result.length > 0;
  }

  async getDiagnosticReferrals(): Promise<DiagnosticReferral[]> {
    return db.select().from(diagnosticReferrals).orderBy(desc(diagnosticReferrals.id));
  }

  async getDiagnosticReferral(id: number): Promise<DiagnosticReferral | undefined> {
    const [row] = await db.select().from(diagnosticReferrals).where(eq(diagnosticReferrals.id, id));
    return row;
  }

  async createDiagnosticReferral(data: InsertDiagnosticReferral): Promise<DiagnosticReferral> {
    const [created] = await db.insert(diagnosticReferrals).values(data).returning();
    return created;
  }

  async updateDiagnosticReferral(id: number, data: Partial<InsertDiagnosticReferral>): Promise<DiagnosticReferral | undefined> {
    const [updated] = await db.update(diagnosticReferrals).set(data).where(eq(diagnosticReferrals.id, id)).returning();
    return updated;
  }

  async getBillingCatalog(): Promise<BillingCatalog[]> {
    return db.select().from(billingCatalog).orderBy(billingCatalog.category, billingCatalog.name);
  }

  async createBillingCatalogItem(item: InsertBillingCatalog): Promise<BillingCatalog> {
    const [created] = await db.insert(billingCatalog).values(item).returning();
    return created;
  }

  async updateBillingCatalogItem(id: number, data: Partial<InsertBillingCatalog>): Promise<BillingCatalog | undefined> {
    const [updated] = await db.update(billingCatalog).set(data).where(eq(billingCatalog.id, id)).returning();
    return updated;
  }

  async deleteBillingCatalogItem(id: number): Promise<boolean> {
    const result = await db.delete(billingCatalog).where(eq(billingCatalog.id, id)).returning();
    return result.length > 0;
  }

  async getServicePackages(): Promise<ServicePackage[]> {
    return db.select().from(servicePackages).orderBy(servicePackages.category, servicePackages.name);
  }

  async getServicePackage(id: number): Promise<ServicePackage | undefined> {
    const [pkg] = await db.select().from(servicePackages).where(eq(servicePackages.id, id));
    return pkg;
  }

  async createServicePackage(pkg: InsertServicePackage): Promise<ServicePackage> {
    const [created] = await db.insert(servicePackages).values(pkg).returning();
    return created;
  }

  async updateServicePackage(id: number, data: Partial<InsertServicePackage>): Promise<ServicePackage | undefined> {
    const [updated] = await db.update(servicePackages).set(data).where(eq(servicePackages.id, id)).returning();
    return updated;
  }

  async deleteServicePackage(id: number): Promise<boolean> {
    const result = await db.delete(servicePackages).where(eq(servicePackages.id, id)).returning();
    return result.length > 0;
  }

  async getPackageItems(packageId: number): Promise<PackageItem[]> {
    return db.select().from(packageItems).where(eq(packageItems.packageId, packageId));
  }

  async addPackageItem(item: InsertPackageItem): Promise<PackageItem> {
    const [created] = await db.insert(packageItems).values(item).returning();
    return created;
  }

  async deletePackageItem(id: number): Promise<boolean> {
    const result = await db.delete(packageItems).where(eq(packageItems.id, id)).returning();
    return result.length > 0;
  }

  async replacePackageItems(packageId: number, items: Omit<InsertPackageItem, "packageId">[]): Promise<PackageItem[]> {
    await db.delete(packageItems).where(eq(packageItems.packageId, packageId));
    if (items.length === 0) return [];
    const rows = items.map(i => ({ ...i, packageId }));
    return db.insert(packageItems).values(rows).returning();
  }

  async getScheduleOptimisations(limit = 50): Promise<ScheduleOptimisation[]> {
    return db.select().from(scheduleOptimisations)
      .orderBy(desc(scheduleOptimisations.createdAt))
      .limit(limit);
  }

  async createScheduleOptimisation(record: InsertScheduleOptimisation): Promise<ScheduleOptimisation> {
    const [created] = await db.insert(scheduleOptimisations).values(record).returning();
    return created;
  }

  async getPregnancyMetricById(id: number): Promise<PregnancyMetric | undefined> {
    const [row] = await db.select().from(pregnancyMetrics).where(eq(pregnancyMetrics.id, id));
    return row;
  }

  async updatePregnancyMetric(id: number, data: Partial<InsertPregnancyMetric>): Promise<PregnancyMetric | undefined> {
    const [updated] = await db.update(pregnancyMetrics).set(data).where(eq(pregnancyMetrics.id, id)).returning();
    return updated;
  }

  async getWaterLog(id: number): Promise<WaterLog | undefined> {
    const [row] = await db.select().from(waterLogs).where(eq(waterLogs.id, id));
    return row;
  }

  async getWaterLogs(patientId: number, date?: string): Promise<WaterLog[]> {
    if (date) {
      return db.select().from(waterLogs).where(and(eq(waterLogs.patientId, patientId), eq(waterLogs.date, date)));
    }
    return db.select().from(waterLogs).where(eq(waterLogs.patientId, patientId)).orderBy(desc(waterLogs.date));
  }

  async addWaterLog(log: InsertWaterLog): Promise<WaterLog> {
    const [created] = await db.insert(waterLogs).values(log).returning();
    return created;
  }

  async deleteWaterLog(id: number): Promise<boolean> {
    const result = await db.delete(waterLogs).where(eq(waterLogs.id, id)).returning();
    return result.length > 0;
  }

  async getWeightLogs(patientId: number): Promise<WeightLog[]> {
    return db.select().from(weightLogs).where(eq(weightLogs.patientId, patientId)).orderBy(desc(weightLogs.loggedAt));
  }

  async addWeightLog(log: InsertWeightLog): Promise<WeightLog> {
    const [created] = await db.insert(weightLogs).values(log).returning();
    return created;
  }

  async getBpLogs(patientId: number): Promise<BpLog[]> {
    return db.select().from(bpLogs).where(eq(bpLogs.patientId, patientId)).orderBy(desc(bpLogs.loggedAt));
  }

  async addBpLog(log: InsertBpLog): Promise<BpLog> {
    const [created] = await db.insert(bpLogs).values(log).returning();
    return created;
  }

  async getMedicationLogs(patientId: number, date?: string): Promise<MedicationLog[]> {
    if (date) {
      return db.select().from(medicationLogs).where(and(eq(medicationLogs.patientId, patientId), eq(medicationLogs.takenDate, date)));
    }
    return db.select().from(medicationLogs).where(eq(medicationLogs.patientId, patientId)).orderBy(desc(medicationLogs.takenDate));
  }

  async addMedicationLog(log: InsertMedicationLog): Promise<MedicationLog> {
    const [created] = await db.insert(medicationLogs).values(log).returning();
    return created;
  }

  async deleteMedicationLog(patientId: number, medicationId: number, takenDate: string): Promise<boolean> {
    const result = await db.delete(medicationLogs).where(
      and(eq(medicationLogs.patientId, patientId), eq(medicationLogs.medicationId, medicationId), eq(medicationLogs.takenDate, takenDate))
    ).returning();
    return result.length > 0;
  }

  async getPatientDocument(id: number): Promise<PatientDocument | undefined> {
    const [doc] = await db.select().from(patientDocuments).where(eq(patientDocuments.id, id));
    return doc;
  }

  async getPatientDocuments(patientId: number): Promise<PatientDocument[]> {
    return db.select().from(patientDocuments).where(eq(patientDocuments.patientId, patientId)).orderBy(desc(patientDocuments.uploadedAt));
  }

  async createPatientDocument(doc: InsertPatientDocument): Promise<PatientDocument> {
    const [created] = await db.insert(patientDocuments).values(doc).returning();
    return created;
  }

  async deletePatientDocument(id: number): Promise<boolean> {
    const result = await db.delete(patientDocuments).where(eq(patientDocuments.id, id)).returning();
    return result.length > 0;
  }

  async getPostopObservations(patientId: number): Promise<PostopObservation[]> {
    return db.select().from(postopObservations)
      .where(eq(postopObservations.patientId, patientId))
      .orderBy(desc(postopObservations.observedAt));
  }

  async createPostopObservation(obs: InsertPostopObservation): Promise<PostopObservation> {
    const [created] = await db.insert(postopObservations).values(obs).returning();
    return created;
  }
}

export const storage = new DatabaseStorage();
