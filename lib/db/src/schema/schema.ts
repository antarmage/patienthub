import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, real, numeric, date, jsonb, boolean, uniqueIndex, uuid, timestamp, foreignKey, check, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import type { PregnancyEpisodeDetails } from "../pregnancy-episodes";
import type { PregnancyFollowUp } from "../pregnancy-follow-up";
import type { MenopauseRecord } from "../menopause";
import type { DietChartDetails } from "../diet-chart";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  displayName: text("display_name"),
  password: text("password").notNull(),
  role: text("role"),
  phone: text("phone").unique(),
  email: text("email"),
  providerId: integer("provider_id"),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  role: true,
  email: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const patients = pgTable("patients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  age: integer("age").notNull(),
  status: text("status"),
  focus: text("focus"),
  lastVisit: text("last_visit"),
  cycleDay: integer("cycle_day"),
  avatar: text("avatar"),
  mode: text("mode"),
  referredBy: text("referred_by"),
  referredTo: text("referred_to"),
  vaccination: text("vaccination"),
  insurance: text("insurance"),
  contraception: text("contraception"),
  history: jsonb("history"),
  type: text("type"),
  mood: text("mood"),
  weight: real("weight"),
  hb: real("hb"),
  genomics: jsonb("genomics"),
  functional: jsonb("functional"),
  intervention: jsonb("intervention"),
  plan: text("plan"),
  nextReview: text("next_review"),
  clinicianNote: text("clinician_note"),
  condition: text("condition"),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  lmp: text("lmp"),
  dob: text("dob"),
  procedureDate: text("procedure_date"),
  height: text("height"),
  bp: text("bp"),
  pregnancyStatus: text("pregnancy_status"),
  isPrimeMember: boolean("is_prime_member").default(false),
  primeMemberSince: text("prime_member_since"),
  riskScore: jsonb("risk_score"),
  trimesterChecklist: jsonb("trimester_checklist"),
});

export const insertPatientSchema = createInsertSchema(patients).omit({ id: true });
export type InsertPatient = z.infer<typeof insertPatientSchema>;
export type Patient = typeof patients.$inferSelect;

export const providers = pgTable("providers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role"),
  specialty: text("specialty"),
  availability: text("availability"),
  qualification: text("qualification"),
  regNumber: text("reg_number"),
  regCouncil: text("reg_council"),
  regYear: text("reg_year"),
  additionalQualifications: text("additional_qualifications"),
  clinicName: text("clinic_name"),
  clinicAddress: text("clinic_address"),
  clinicPhone: text("clinic_phone"),
  clinicTiming: text("clinic_timing"),
  photoUrl: text("photo_url"),
});

export const insertProviderSchema = createInsertSchema(providers).omit({ id: true });
export type InsertProvider = z.infer<typeof insertProviderSchema>;
export type Provider = typeof providers.$inferSelect;

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  serviceId: text("service_id"),
  name: text("name").notNull(),
  duration: text("duration"),
  price: text("price"),
});

export const insertServiceSchema = createInsertSchema(services).omit({ id: true });
export type InsertService = z.infer<typeof insertServiceSchema>;
export type Service = typeof services.$inferSelect;

export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  providerId: integer("provider_id").references(() => providers.id),
  serviceId: integer("service_id").references(() => services.id),
  date: date("date").notNull(),
  time: text("time").notNull(),
  endTime: text("end_time"),
  duration: integer("duration"),
  type: text("type"),
  status: text("status"),
  reason: text("reason"),
  chiefComplaint: text("chief_complaint"),
  visitType: text("visit_type"),
  visitMode: text("visit_mode"),
  surveyType: text("survey_type"),
  priority: text("priority"),
  room: text("room"),
  billingCode: text("billing_code"),
  billingAmount: real("billing_amount"),
  paymentStatus: text("payment_status"),
  insuranceClaim: text("insurance_claim"),
  checkedInAt: text("checked_in_at"),
  seenAt: text("seen_at"),
  completedAt: text("completed_at"),
  followUpDate: date("follow_up_date"),
  followUpNotes: text("follow_up_notes"),
  notes: text("notes"),
  vitals: jsonb("vitals"),
  patientReportedLmp: jsonb("patient_reported_lmp").$type<{ value: string | null; source: "patient-reported"; recordedAt: string; recordedBy: string }>(),
  telemedicineLink: text("telemedicine_link"),
  whatsappReminderSent: text("whatsapp_reminder_sent"),
  triageScore: integer("triage_score"),
  triageReason: text("triage_reason"),
  triageScoredAt: text("triage_scored_at"),
});

export const insertAppointmentSchema = createInsertSchema(appointments).omit({ id: true });
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointments.$inferSelect;

export const labTasks = pgTable("lab_tasks", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  test: text("test").notNull(),
  due: text("due").notNull(),
  orderedAt: text("ordered_at").default(sql`CURRENT_TIMESTAMP::text`),
  status: text("status"),
});

export const insertLabTaskSchema = createInsertSchema(labTasks).omit({ id: true });
export type InsertLabTask = z.infer<typeof insertLabTaskSchema>;
export type LabTask = typeof labTasks.$inferSelect;

export const nutritionPlans = pgTable("nutrition_plans", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  tags: text("tags").array(),
  assignedTo: integer("assigned_to"),
});

export const insertNutritionPlanSchema = createInsertSchema(nutritionPlans).omit({ id: true });
export type InsertNutritionPlan = z.infer<typeof insertNutritionPlanSchema>;
export type NutritionPlan = typeof nutritionPlans.$inferSelect;

export const workouts = pgTable("workouts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phase: text("phase"),
  intensity: text("intensity"),
});

export const insertWorkoutSchema = createInsertSchema(workouts).omit({ id: true });
export type InsertWorkout = z.infer<typeof insertWorkoutSchema>;
export type Workout = typeof workouts.$inferSelect;

export const hormoneReadings = pgTable("hormone_readings", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  day: integer("day").notNull(),
  estrogen: real("estrogen"),
  progesterone: real("progesterone"),
  lh: real("lh"),
  fsh: real("fsh"),
  symptoms: integer("symptoms"),
});

export const insertHormoneReadingSchema = createInsertSchema(hormoneReadings).omit({ id: true });
export type InsertHormoneReading = z.infer<typeof insertHormoneReadingSchema>;
export type HormoneReading = typeof hormoneReadings.$inferSelect;

export const pregnancyMetrics = pgTable("pregnancy_metrics", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  week: integer("week").notNull(),
  weight: real("weight"),
  expected: real("expected"),
  systolic: integer("systolic"),
  diastolic: integer("diastolic"),
  enteredBy: text("entered_by"),
});

export const insertPregnancyMetricSchema = createInsertSchema(pregnancyMetrics).omit({ id: true });
export type InsertPregnancyMetric = z.infer<typeof insertPregnancyMetricSchema>;
export type PregnancyMetric = typeof pregnancyMetrics.$inferSelect;

export const follicleData = pgTable("follicle_data", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  day: integer("day"),
  left: real("left"),
  right: real("right"),
  endometrium: real("endometrium"),
});

export const insertFollicleDataSchema = createInsertSchema(follicleData).omit({ id: true });
export type InsertFollicleData = z.infer<typeof insertFollicleDataSchema>;
export type FollicleData = typeof follicleData.$inferSelect;

export const usgData = pgTable("usg_data", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  week: integer("week"),
  hc: real("hc"),
  ac: real("ac"),
  fl: real("fl"),
});

export const insertUsgDataSchema = createInsertSchema(usgData).omit({ id: true });
export type InsertUsgData = z.infer<typeof insertUsgDataSchema>;
export type UsgData = typeof usgData.$inferSelect;

export const labResults = pgTable("lab_results", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  labTaskId: integer("lab_task_id").references(() => labTasks.id),
  testName: text("test_name").notNull(),
  category: text("category"),
  date: date("date").notNull(),
  results: jsonb("results"),
  unit: text("unit"),
  value: real("value"),
  referenceMin: real("reference_min"),
  referenceMax: real("reference_max"),
  status: text("status"),
  notes: text("notes"),
});

export const insertLabResultSchema = createInsertSchema(labResults).omit({ id: true });
export type InsertLabResult = z.infer<typeof insertLabResultSchema>;
export type LabResult = typeof labResults.$inferSelect;

export const visitHistory = pgTable("visit_history", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  appointmentId: integer("appointment_id").references(() => appointments.id),
  providerId: integer("provider_id").references(() => providers.id),
  date: date("date").notNull(),
  visitType: text("visit_type"),
  chiefComplaint: text("chief_complaint"),
  diagnosis: text("diagnosis"),
  vitals: jsonb("vitals"),
  examination: jsonb("examination"),
  subjective: text("subjective"),
  objective: text("objective"),
  assessment: text("assessment"),
  assessmentDetails: jsonb("assessment_details"),
  planNotes: text("plan_notes"),
  prescriptions: jsonb("prescriptions"),
  procedures: jsonb("procedures"),
  labsOrdered: jsonb("labs_ordered"),
  followUpPlan: text("follow_up_plan"),
  outcome: text("outcome"),
});

export const insertVisitHistorySchema = createInsertSchema(visitHistory).omit({ id: true });
export type InsertVisitHistory = z.infer<typeof insertVisitHistorySchema>;
export type VisitHistory = typeof visitHistory.$inferSelect;

export const pregnancyEpisodes = pgTable("pregnancy_episodes", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patients.id),
  details: jsonb("details").$type<PregnancyEpisodeDetails>().notNull(),
  version: integer("version").notNull().default(1),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  updatedBy: varchar("updated_by").notNull().references(() => users.id),
  updatedAt: text("updated_at").notNull(),
}, (table) => [uniqueIndex("pregnancy_episodes_id_patient_idx").on(table.id, table.patientId),
  uniqueIndex("pregnancy_episodes_number_idx").on(table.patientId, sql`((${table.details}->>'number')::int)`),
  uniqueIndex("pregnancy_episodes_current_idx").on(table.patientId).where(sql`${table.details}->>'status'='current'`)]);

export const pregnancyFollowUpPlans = pgTable("pregnancy_follow_up_plans", {
  patientId: integer("patient_id").primaryKey().references(() => patients.id),
  plan: jsonb("plan").$type<PregnancyFollowUp | null>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by").notNull(),
  audit: jsonb("audit").notNull().default(sql`'[]'::jsonb`),
});

export const menopauseCare = pgTable("menopause_care", {
  patientId: integer("patient_id").primaryKey().references(() => patients.id),
  enabled: boolean("enabled").notNull().default(false),
  version: integer("version").notNull().default(0),
  audit: jsonb("audit").notNull().default(sql`'[]'::jsonb`),
});

export const menopauseEntries = pgTable("menopause_entries", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => menopauseCare.patientId),
  date: date("date").notNull(),
  appointmentId: integer("appointment_id").references(() => appointments.id),
  record: jsonb("record").$type<MenopauseRecord>().notNull(),
  approvedStage: text("approved_stage"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  actorId: text("actor_id").notNull(),
  recordedBy: text("recorded_by").notNull(),
  source: text("source").notNull(),
}, (table) => [
  check("menopause_entries_source_check", sql`${table.source} IN ('Patient','Clinician')`),
  index("menopause_entries_patient_date_idx").on(table.patientId, table.date, table.id),
]);

export const pregnancyEpisodeRecords = pgTable("pregnancy_episode_records", {
  id: serial("id").primaryKey(),
  episodeId: integer("episode_id").notNull(),
  patientId: integer("patient_id").notNull().references(() => patients.id),
  appointmentId: integer("appointment_id").unique().references(() => appointments.id),
  visitId: integer("visit_id").unique().references(() => visitHistory.id),
  labResultId: integer("lab_result_id").unique().references(() => labResults.id),
}, (table) => [
  foreignKey({ name: "pregnancy_episode_records_episode_patient_fk", columns: [table.episodeId, table.patientId], foreignColumns: [pregnancyEpisodes.id, pregnancyEpisodes.patientId] }),
  check("pregnancy_episode_records_one_record", sql`num_nonnulls(${table.appointmentId},${table.visitId},${table.labResultId})=1`),
  index("pregnancy_episode_records_patient_idx").on(table.patientId),
]);

export const medications = pgTable("medications", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  name: text("name").notNull(),
  dose: text("dose"),
  frequency: text("frequency"),
  duration: text("duration"),
  instructions: text("instructions"),
  route: text("route"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  prescribedBy: integer("prescribed_by").references(() => providers.id),
  status: text("status"),
  notes: text("notes"),
});

export const insertMedicationSchema = createInsertSchema(medications).omit({ id: true });
export type InsertMedication = z.infer<typeof insertMedicationSchema>;
export type Medication = typeof medications.$inferSelect;

export const clinicalNotes = pgTable("clinical_notes", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  providerId: integer("provider_id").references(() => providers.id),
  appointmentId: integer("appointment_id").references(() => appointments.id),
  date: date("date").notNull(),
  type: text("type"),
  title: text("title"),
  content: text("content").notNull(),
  tags: text("tags").array(),
  isPrivate: integer("is_private"),
});

export const insertClinicalNoteSchema = createInsertSchema(clinicalNotes).omit({ id: true });
export type InsertClinicalNote = z.infer<typeof insertClinicalNoteSchema>;
export type ClinicalNote = typeof clinicalNotes.$inferSelect;

export const referrals = pgTable("referrals", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  referredByProviderId: integer("referred_by_provider_id").references(() => providers.id),
  referredToProviderId: integer("referred_to_provider_id").references(() => providers.id),
  referredToExternal: text("referred_to_external"),
  date: date("date").notNull(),
  reason: text("reason"),
  urgency: text("urgency"),
  status: text("status"),
  notes: text("notes"),
  outcome: text("outcome"),
});

export const insertReferralSchema = createInsertSchema(referrals).omit({ id: true });
export type InsertReferral = z.infer<typeof insertReferralSchema>;
export type Referral = typeof referrals.$inferSelect;

export const clinicReceptionAccess = pgTable("clinic_reception_access", {
  id: integer("id").primaryKey().default(1),
  clinicalDetailsVisible: boolean("clinical_details_visible").notNull().default(false),
  updatedBy: varchar("updated_by").references(() => users.id),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP::text`),
});

export const invoiceTemplateSettings = pgTable("invoice_template_settings", {
  id: integer("id").primaryKey().default(1),
  clinicName: text("clinic_name").notNull().default(""),
  clinicAddress: text("clinic_address"),
  clinicPhone: text("clinic_phone"),
  clinicEmail: text("clinic_email"),
  taxRegistration: text("tax_registration"),
  logoUrl: text("logo_url"),
  footerText: text("footer_text"),
  sections: jsonb("sections").$type<Record<string, boolean>>().notNull().default(sql`'{}'::jsonb`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP::text`),
});

export const insertInvoiceTemplateSettingsSchema = createInsertSchema(invoiceTemplateSettings).omit({ id: true, updatedAt: true });
export type InsertInvoiceTemplateSettings = z.infer<typeof insertInvoiceTemplateSettingsSchema>;
export type InvoiceTemplateSettings = typeof invoiceTemplateSettings.$inferSelect;

export const primePricingRules = pgTable("prime_pricing_rules", {
  id: integer("id").primaryKey().default(1),
  consultationFee: real("consultation_fee").notNull().default(600),
  consultationItemIds: jsonb("consultation_item_ids").$type<number[]>().notNull().default(sql`'[]'::jsonb`),
  labDiscountPercent: real("lab_discount_percent").notNull().default(20),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP::text`),
});

export const insertPrimePricingRulesSchema = createInsertSchema(primePricingRules).omit({ id: true, updatedAt: true });
export type InsertPrimePricingRules = z.infer<typeof insertPrimePricingRulesSchema>;
export type PrimePricingRules = typeof primePricingRules.$inferSelect;

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  createdBy: text("created_by"),
  patientId: integer("patient_id").references(() => patients.id),
  appointmentId: integer("appointment_id").references(() => appointments.id),
  date: date("date").notNull(),
  items: jsonb("items"),
  subtotal: real("subtotal"),
  tax: real("tax"),
  total: real("total"),
  paymentMethod: text("payment_method"),
  paymentStatus: text("payment_status"),
  insuranceClaimId: text("insurance_claim_id"),
  diagnoses: jsonb("diagnoses").$type<import("../icd").IcdDiagnosis[]>(),
  notes: text("notes"),
  templateSnapshot: jsonb("template_snapshot"),
  discountTotal: real("discount_total").notNull().default(0),
  discountDetails: jsonb("discount_details"),
});

export const insertInvoiceSchema = createInsertSchema(invoices).omit({ id: true });
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type Invoice = typeof invoices.$inferSelect;

export const icdCatalog = pgTable("icd10_catalog", {
  code: text("code").primaryKey(),
  title: text("title").notNull(),
  release: text("release").notNull(),
  leaf: boolean("leaf").notNull(),
  terms: text("terms").notNull().default(""),
});

export const encounterDiagnoses = pgTable("encounter_diagnoses", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patients.id),
  appointmentId: integer("appointment_id").references(() => appointments.id),
  visitId: integer("visit_id").references(() => visitHistory.id),
  diagnoses: jsonb("diagnoses").notNull().$type<import("../icd").IcdDiagnosis[]>(),
  confirmedBy: varchar("confirmed_by").notNull().references(() => users.id),
  confirmedAt: text("confirmed_at").notNull(),
});

export const personalBillingTemplates = pgTable("personal_billing_templates", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  groupName: text("group_name").notNull(),
  items: jsonb("items").notNull().$type<import("../billing-templates").BillingTemplateItem[]>(),
});

export const consentForms = pgTable("consent_forms", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  formType: text("form_type").notNull(),
  signedDate: date("signed_date"),
  signedVia: text("signed_via"),
  status: text("status"),
  expiryDate: date("expiry_date"),
  notes: text("notes"),
});

export const insertConsentFormSchema = createInsertSchema(consentForms).omit({ id: true });
export type InsertConsentForm = z.infer<typeof insertConsentFormSchema>;
export type ConsentForm = typeof consentForms.$inferSelect;

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  name: text("name").notNull(),
  type: text("type"),
  category: text("category"),
  date: date("date").notNull(),
  uploadedBy: integer("uploaded_by").references(() => providers.id),
  description: text("description"),
  metadata: jsonb("metadata"),
});

export const localReportImports = pgTable("local_report_imports", {
  importId: uuid("import_id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patients.id),
  payloadSha256: text("payload_sha256").notNull(),
  receipt: jsonb("receipt").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDocumentSchema = createInsertSchema(documents).omit({ id: true });
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documents.$inferSelect;

export const patientProtocols = pgTable("patient_protocols", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull(),
  primaryGoal: text("primary_goal"),
  dietaryStrategy: text("dietary_strategy"),
  weeklyPlan: jsonb("weekly_plan"),
  chartDetails: jsonb("chart_details").$type<DietChartDetails>(),
  notes: text("notes"),
  savedBy: text("saved_by"),
  savedAt: text("saved_at"),
});

export const insertPatientProtocolSchema = createInsertSchema(patientProtocols).omit({ id: true });
export type InsertPatientProtocol = z.infer<typeof insertPatientProtocolSchema>;
export type PatientProtocol = typeof patientProtocols.$inferSelect;

export const medicineCatalog = pgTable("medicine_catalog", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  genericName: text("generic_name"),
  defaultDose: text("default_dose"),
  doseOptions: text("dose_options").array(),
  defaultFrequency: text("default_frequency"),
  route: text("route"),
  category: text("category"),
  isActive: boolean("is_active").default(true),
});

export const insertMedicineCatalogSchema = createInsertSchema(medicineCatalog).omit({ id: true });
export type InsertMedicineCatalog = z.infer<typeof insertMedicineCatalogSchema>;
export type MedicineCatalog = typeof medicineCatalog.$inferSelect;

export const followUpCalls = pgTable("follow_up_calls", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id),
  patientName: text("patient_name").notNull(),
  phone: text("phone"),
  patientType: text("patient_type"),
  consultationDate: text("consultation_date"),
  plannedDate: text("planned_date"),
  actualDate: text("actual_date"),
  lmp: text("lmp"),
  notes: text("notes"),
  feeling: text("feeling"),
  gotMedicines: text("got_medicines"),
  concerns: text("concerns"),
  crossSell: text("cross_sell"),
  nextVisit: text("next_visit"),
  nextMilestone: text("next_milestone"),
  didntPickCallTime: text("didnt_pick_call_time"),
  followUp: text("follow_up"),
  followUpDate: text("follow_up_date"),
  status: text("status").default("pending"),
  createdBy: text("created_by"),
  sourceKey: text("source_key"),
  triggerType: text("trigger_type"),
  triggerReason: text("trigger_reason"),
  dueDate: text("due_date"),
}, (table) => [
  uniqueIndex("follow_up_calls_source_key_idx").on(table.sourceKey),
]);

export const insertFollowUpCallSchema = createInsertSchema(followUpCalls).omit({ id: true });
export type InsertFollowUpCall = z.infer<typeof insertFollowUpCallSchema>;
export type FollowUpCall = typeof followUpCalls.$inferSelect;

export const billingCatalog = pgTable("billing_catalog", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  price: real("price").notNull(),
  taxRate: real("tax_rate").default(0),
  hsnCode: text("hsn_code"),
  description: text("description"),
  isActive: boolean("is_active").default(true),
  costPrice: real("cost_price"),
});

export const insertBillingCatalogSchema = createInsertSchema(billingCatalog).omit({ id: true });
export type InsertBillingCatalog = z.infer<typeof insertBillingCatalogSchema>;
export type BillingCatalog = typeof billingCatalog.$inferSelect;

export const bookingCategories = pgTable("booking_categories", {
  id: serial("id").primaryKey(), name: text("name").notNull(), sortOrder: integer("sort_order").notNull(),
  isActive: boolean("is_active").notNull(), careArea: text("care_area").notNull().default(""),
  description: text("description").notNull().default(""), version: integer("version").notNull().default(1),
}, (table) => [uniqueIndex("booking_categories_name_idx").on(sql`lower(${table.name})`)]);
export const bookingServiceAssignments = pgTable("booking_service_assignments", {
  serviceId: integer("service_id").primaryKey().references(() => billingCatalog.id, { onDelete: "cascade" }),
  categoryIds: jsonb("category_ids").$type<number[]>().notNull().default(sql`'[]'::jsonb`),
  version: integer("version").notNull().default(1),
});
export const bookingCatalogMigrations = pgTable("booking_catalog_migrations", { name: text("name").primaryKey() });
export const bookingCatalogAudit = pgTable("booking_catalog_audit", {
  id: serial("id").primaryKey(), actorId: text("actor_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(), change: jsonb("change").notNull(),
});

export const inventoryItems = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull().default("Supplement"),
  catalogItemId: integer("catalog_item_id"),
  taxRate: real("tax_rate").notNull().default(0),
  unit: text("unit").notNull().default("units"),
  quantity: real("quantity").notNull().default(0),
  lowStockThreshold: real("low_stock_threshold").notNull().default(5),
  batchNumber: text("batch_number"),
  expiryDate: date("expiry_date"),
  supplier: text("supplier"),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: text("updated_at"),
  sellingPrice: real("selling_price"),
  costPrice: real("cost_price"),
  primeDiscountPercent: real("prime_discount_percent").notNull().default(0),
  nonPrimeDiscountPercent: real("non_prime_discount_percent").notNull().default(0),
});

export const insertInventoryItemSchema = createInsertSchema(inventoryItems).omit({ id: true });
export type InsertInventoryItem = z.infer<typeof insertInventoryItemSchema>;
export type InventoryItem = typeof inventoryItems.$inferSelect;

export const inventoryMovements = pgTable("inventory_movements", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => inventoryItems.id, { onDelete: "cascade" }),
  change: real("change").notNull(),
  reason: text("reason"),
  createdAt: text("created_at").notNull(),
});

export type InventoryMovement = typeof inventoryMovements.$inferSelect;

export const vaccinationSchedules = pgTable("vaccination_schedules", {
  id: serial("id").primaryKey(),
  vaccineName: text("vaccine_name").notNull(),
  eligibility: text("eligibility").notNull(),
  minAge: real("min_age"),
  maxAge: real("max_age"),
  doseOffsetsMonths: jsonb("dose_offsets_months").notNull().default([]),
  doseGestationalWeeks: jsonb("dose_gestational_weeks").notNull().default([]),
  reminderLeadDays: integer("reminder_lead_days").notNull().default(7),
  isActive: boolean("is_active").notNull().default(true),
});

export type VaccinationSchedule = typeof vaccinationSchedules.$inferSelect;
export type InsertVaccinationSchedule = typeof vaccinationSchedules.$inferInsert;

export const vaccinationRecords = pgTable("vaccination_records", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  pregnancyEpisodeId: integer("pregnancy_episode_id"),
  scheduleId: integer("schedule_id").notNull().references(() => vaccinationSchedules.id, { onDelete: "cascade" }),
  doseNumber: integer("dose_number").notNull(),
  administeredDate: date("administered_date").notNull(),
  createdAt: text("created_at").notNull(),
}, (t) => [
  uniqueIndex("vaccination_records_patient_schedule_dose_idx").on(t.patientId, t.scheduleId, t.doseNumber).where(sql`${t.pregnancyEpisodeId} IS NULL`),
  uniqueIndex("vaccination_records_episode_schedule_dose_idx").on(t.patientId, t.pregnancyEpisodeId, t.scheduleId, t.doseNumber).where(sql`${t.pregnancyEpisodeId} IS NOT NULL`),
  foreignKey({ columns: [t.pregnancyEpisodeId, t.patientId], foreignColumns: [pregnancyEpisodes.id, pregnancyEpisodes.patientId], name: "vaccination_records_episode_patient_fk" }),
]);

export type VaccinationRecord = typeof vaccinationRecords.$inferSelect;
export type InsertVaccinationRecord = typeof vaccinationRecords.$inferInsert;

export const referralPartners = pgTable("referral_partners", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  commissionPercent: real("commission_percent").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  priceListSeeded: boolean("price_list_seeded").notNull().default(false),
});

export type ReferralPartner = typeof referralPartners.$inferSelect;
export type InsertReferralPartner = typeof referralPartners.$inferInsert;

// Each diagnostic centre's own scan rate card (patient price), independent of the clinic billing catalog.
export const referralPartnerServices = pgTable("referral_partner_services", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").notNull(),
  name: text("name").notNull(),
  price: real("price").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
}, (t) => [uniqueIndex("referral_partner_services_partner_name_idx").on(t.partnerId, t.name)]);

export type ReferralPartnerService = typeof referralPartnerServices.$inferSelect;
export type InsertReferralPartnerService = typeof referralPartnerServices.$inferInsert;

export const diagnosticReferrals = pgTable("diagnostic_referrals", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").notNull(),
  appointmentId: integer("appointment_id"),
  partnerId: integer("partner_id").notNull(),
  serviceName: text("service_name").notNull(),
  catalogItemId: integer("catalog_item_id"),
  basePrice: real("base_price").notNull().default(0),
  status: text("status").notNull().default("referred"),
  referredAt: text("referred_at").notNull(),
  reportReceivedAt: text("report_received_at"),
  commissionPercent: real("commission_percent"),
  commissionAmount: real("commission_amount"),
  notes: text("notes"),
});

export type DiagnosticReferral = typeof diagnosticReferrals.$inferSelect;
export type InsertDiagnosticReferral = typeof diagnosticReferrals.$inferInsert;

export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  employeeId: text("employee_id"),
  employeeName: text("employee_name").notNull(),
  role: text("role"),
  date: date("date").notNull(),
  clockIn: text("clock_in"),
  clockOut: text("clock_out"),
  status: text("status").default("present"),
  hoursWorked: real("hours_worked"),
  notes: text("notes"),
  shiftStart: text("shift_start"),
  graceMinutes: integer("grace_minutes"),
  lateMinutes: integer("late_minutes"),
  timeOffPeriod: text("time_off_period"),
}, (table) => ({
  employeeDateUnique: uniqueIndex("attendance_employee_date_idx").on(table.employeeId, table.date),
}));

export const insertAttendanceSchema = createInsertSchema(attendance).omit({ id: true });
export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type Attendance = typeof attendance.$inferSelect;

export const staffTimeOffRequests = pgTable("staff_time_off_requests", {
  id: serial("id").primaryKey(),
  employeeId: varchar("employee_id").notNull().references(() => users.id),
  kind: text("kind").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  period: text("period").notNull(),
  reason: text("reason").notNull(),
  decision: text("decision").notNull().default("pending"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNote: text("review_note"),
}, (table) => ({
  employeeDates: index("staff_time_off_employee_idx").on(table.employeeId, table.startDate, table.endDate),
}));

export const staffAttendanceShifts = pgTable("staff_attendance_shifts", {
  employeeId: varchar("employee_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  shiftStart: text("shift_start"),
  graceMinutes: integer("grace_minutes").notNull(),
  updatedBy: varchar("updated_by").notNull().references(() => users.id),
});

export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
  createdBy: text("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
  updatedBy: text("updated_by"),
  receiptName: text("receipt_name"),
  date: date("date").notNull(),
  category: text("category").notNull(),
  description: text("description"),
  amount: numeric("amount", { precision: 12, scale: 2, mode: "number" }).notNull(),
  entryType: text("entry_type").$type<"general" | "daily_purchase" | "monthly_usage" | "monthly_expense">().notNull().default("general"),
  itemName: text("item_name"),
  unit: text("unit"),
  quantity: numeric("quantity", { precision: 12, scale: 3, mode: "number" }),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2, mode: "number" }),
  vendor: text("vendor"),
  paymentMethod: text("payment_method"),
  approvedBy: text("approved_by"),
  notes: text("notes"),
  reimbursementRequested: boolean("reimbursement_requested").notNull().default(false),
  reimbursementPaidAt: timestamp("reimbursement_paid_at", { withTimezone: true, mode: "string" }),
  reimbursementPaidBy: text("reimbursement_paid_by"),
});

export const insertExpenseSchema = createInsertSchema(expenses, {
  entryType: z.enum(["general", "daily_purchase", "monthly_usage", "monthly_expense"]).optional(),
}).omit({ id: true });
export type InsertExpense = z.infer<typeof insertExpenseSchema>;
export type Expense = typeof expenses.$inferSelect;

export const expenseReceipts = pgTable("expense_receipts", {
  expenseId: integer("expense_id").primaryKey().references(() => expenses.id, { onDelete: "cascade" }),
  mimeType: text("mime_type").notNull(),
  fileData: text("file_data").notNull(),
});

export const servicePackages = pgTable("service_packages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  packagePrice: real("package_price").notNull(),
  validityDays: integer("validity_days").default(365),
  isActive: boolean("is_active").default(true),
  createdAt: text("created_at").notNull(),
});

export const insertServicePackageSchema = createInsertSchema(servicePackages).omit({ id: true });
export type InsertServicePackage = z.infer<typeof insertServicePackageSchema>;
export type ServicePackage = typeof servicePackages.$inferSelect;

export const packageItems = pgTable("package_items", {
  id: serial("id").primaryKey(),
  packageId: integer("package_id").references(() => servicePackages.id, { onDelete: "cascade" }).notNull(),
  catalogItemId: integer("catalog_item_id").references(() => billingCatalog.id).notNull(),
  quantity: integer("quantity").default(1).notNull(),
  notes: text("notes"),
});

export const insertPackageItemSchema = createInsertSchema(packageItems).omit({ id: true });
export type InsertPackageItem = z.infer<typeof insertPackageItemSchema>;
export type PackageItem = typeof packageItems.$inferSelect;

// ── Pregnancy Hub self-tracking tables ───────────────────────────────────────

export const waterLogs = pgTable("water_logs", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  date: date("date").notNull(),
  amountMl: integer("amount_ml").notNull(),
  loggedAt: text("logged_at"),
});

export const insertWaterLogSchema = createInsertSchema(waterLogs).omit({ id: true });
export type InsertWaterLog = z.infer<typeof insertWaterLogSchema>;
export type WaterLog = typeof waterLogs.$inferSelect;

export const medicationLogs = pgTable("medication_logs", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  medicationId: integer("medication_id").references(() => medications.id).notNull(),
  takenDate: date("taken_date").notNull(),
  takenAt: text("taken_at"),
}, (t) => [uniqueIndex("medication_logs_patient_med_date_idx").on(t.patientId, t.medicationId, t.takenDate)]);

export const insertMedicationLogSchema = createInsertSchema(medicationLogs).omit({ id: true });
export type InsertMedicationLog = z.infer<typeof insertMedicationLogSchema>;
export type MedicationLog = typeof medicationLogs.$inferSelect;

export const patientDocuments = pgTable("patient_documents", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  fileName: text("file_name").notNull(),
  fileData: text("file_data"),
  s3Key: text("s3_key"),
  mimeType: text("mime_type"),
  docType: text("doc_type"),
  trimester: integer("trimester"),
  label: text("label"),
  uploadedAt: text("uploaded_at").notNull(),
});

export const insertPatientDocumentSchema = createInsertSchema(patientDocuments).omit({ id: true });
export type InsertPatientDocument = z.infer<typeof insertPatientDocumentSchema>;
export type PatientDocument = typeof patientDocuments.$inferSelect;

export const surgeryCareNetwork = pgTable("surgery_care_network", {
  id: serial("id").primaryKey(),
  role: text("role").notNull(),
  name: text("name").notNull(),
  affiliation: text("affiliation").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  updatedBy: varchar("updated_by").references(() => users.id).notNull(),
});

export const surgeryPlans = pgTable("surgery_plans", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  procedureName: text("procedure_name").notNull(),
  plannedDate: text("planned_date").notNull(),
  surgeonId: integer("surgeon_id").references(() => providers.id).notNull(),
  nursingHomeId: integer("nursing_home_id").references(() => surgeryCareNetwork.id),
  anesthetistId: integer("anesthetist_id").references(() => surgeryCareNetwork.id),
  pediatricianId: integer("pediatrician_id").references(() => surgeryCareNetwork.id),
  otAssistantId: integer("ot_assistant_id").references(() => surgeryCareNetwork.id),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("planned"),
  completedAt: text("completed_at"),
  closedAt: text("closed_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  updatedBy: varchar("updated_by").references(() => users.id).notNull(),
});
export type SurgeryPlan = typeof surgeryPlans.$inferSelect;

export const postopObservations = pgTable("postop_observations", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  surgeryPlanId: integer("surgery_plan_id").references(() => surgeryPlans.id),
  observedAt: text("observed_at").notNull(),
  painScore: integer("pain_score"),
  systolic: integer("systolic"),
  diastolic: integer("diastolic"),
  pulse: integer("pulse"),
  nausea: boolean("nausea").default(false),
  mobility: text("mobility"),
  woundCondition: text("wound_condition"),
  notes: text("notes"),
  recordedBy: text("recorded_by"),
});

export const insertPostopObservationSchema = createInsertSchema(postopObservations).omit({ id: true });
export type InsertPostopObservation = z.infer<typeof insertPostopObservationSchema>;
export type PostopObservation = typeof postopObservations.$inferSelect;

export const scheduleOptimisations = pgTable("schedule_optimisations", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  suggestions: jsonb("suggestions"),
  summary: text("summary"),
  estimatedTimeSaved: text("estimated_time_saved"),
  totalAppointments: integer("total_appointments"),
  suggestionsCount: integer("suggestions_count"),
  createdAt: text("created_at").notNull(),
});

export const insertScheduleOptimisationSchema = createInsertSchema(scheduleOptimisations).omit({ id: true });
export type InsertScheduleOptimisation = z.infer<typeof insertScheduleOptimisationSchema>;
export type ScheduleOptimisation = typeof scheduleOptimisations.$inferSelect;

export const weightLogs = pgTable("weight_logs", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  weight: real("weight").notNull(),
  unit: text("unit").notNull().default("kg"),
  date: text("date").notNull(),
  week: integer("week"),
  loggedAt: text("logged_at").notNull(),
});

export const insertWeightLogSchema = createInsertSchema(weightLogs).omit({ id: true });
export type InsertWeightLog = z.infer<typeof insertWeightLogSchema>;
export type WeightLog = typeof weightLogs.$inferSelect;

export const bpLogs = pgTable("bp_logs", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  systolic: integer("systolic").notNull(),
  diastolic: integer("diastolic").notNull(),
  pulse: integer("pulse"),
  date: text("date").notNull(),
  loggedAt: text("logged_at").notNull(),
});

export const insertBpLogSchema = createInsertSchema(bpLogs).omit({ id: true });
export type InsertBpLog = z.infer<typeof insertBpLogSchema>;
export type BpLog = typeof bpLogs.$inferSelect;

export const genomeAnalyses = pgTable("genome_analyses", {
  id: serial("id").primaryKey(),
  patientId: integer("patient_id").references(() => patients.id).notNull(),
  jobId: text("job_id").notNull().unique(),
  status: text("status").notNull().default("processing"),
  fileName: text("file_name"),
  s3Key: text("s3_key"),
  snpCount: integer("snp_count"),
  healthRisks: jsonb("health_risks"),
  predispositions: jsonb("predispositions"),
  pharmacogenomics: jsonb("pharmacogenomics"),
  traits: jsonb("traits"),
  rawMarkers: jsonb("raw_markers"),
  analysedAt: text("analysed_at"),
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const insertGenomeAnalysisSchema = createInsertSchema(genomeAnalyses).omit({ id: true });
export type InsertGenomeAnalysis = z.infer<typeof insertGenomeAnalysisSchema>;
export type GenomeAnalysis = typeof genomeAnalyses.$inferSelect;

export * from "./models/chat.ts";
