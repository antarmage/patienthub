import { eq, sql } from "drizzle-orm";
import { appointments, providers, users } from "@workspace/db";
import { db, pool } from "./db";
import { storage } from "./storage";
import type { OnlineSession, OnlineStore } from "./online-consultations";
import { OnlineConsultationError } from "./online-consultation-secrets";
import { consultationExpiry } from "./online-consultations";
import { readS3ObjectAsBuffer } from "./lib/s3-storage";

type SessionRow = {
  appointment_id: number; token_hash: string; encrypted_token: string; revoked: boolean;
  shared_visit_ids: number[]; shared_document_ids: number[];
  meeting_id: string | null; patient_join_requested: boolean; patient_admitted: boolean;
  clinician_started: boolean; meeting_ended: boolean; patient_attendee_id: string | null;
  encrypted_patient_join_token: string | null; clinician_attendee_id: string | null;
  encrypted_clinician_join_token: string | null;
};
function session(row?: SessionRow): OnlineSession | undefined {
  return row ? {
    appointmentId: row.appointment_id, tokenHash: row.token_hash, encryptedToken: row.encrypted_token,
    revoked: row.revoked, sharedVisitIds: row.shared_visit_ids, sharedDocumentIds: row.shared_document_ids,
    meetingId: row.meeting_id, patientJoinRequested: row.patient_join_requested,
    patientAdmitted: row.patient_admitted, clinicianStarted: row.clinician_started,
    meetingEnded: row.meeting_ended, patientAttendeeId: row.patient_attendee_id,
    encryptedPatientJoinToken: row.encrypted_patient_join_token,
    clinicianAttendeeId: row.clinician_attendee_id,
    encryptedClinicianJoinToken: row.encrypted_clinician_join_token,
  } : undefined;
}

export const onlineStore: OnlineStore = {
  async providerForUser(userId) {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user?.providerId) return undefined;
    return this.provider(user.providerId);
  },
  async provider(id) { return (await db.select().from(providers).where(eq(providers.id, id)))[0]; },
  async appointment(id) { return (await db.select().from(appointments).where(eq(appointments.id, id)))[0]; },
  patient: (id) => storage.getPatient(id),
  async session(id) { return session((await pool.query<SessionRow>("SELECT * FROM online_consultations WHERE appointment_id = $1", [id])).rows[0]); },
  async sessionByHash(hash) { return session((await pool.query<SessionRow>("SELECT * FROM online_consultations WHERE token_hash = $1", [hash])).rows[0]); },
  async createBooking(body, share) {
    return db.transaction(async (tx) => {
      const [appointment] = await tx.insert(appointments).values(body).returning();
      await tx.execute(sql`INSERT INTO online_consultations (appointment_id,token_hash,encrypted_token,meeting_id)
        VALUES (${appointment.id},${share.tokenHash},${share.encryptedToken},${share.meetingId})`);
      return appointment;
    });
  },
  async ensureSession(id, meetingId, share, expected) {
    return db.transaction(async (tx) => {
      const [appointment] = await tx.select().from(appointments).where(eq(appointments.id, id)).for("update");
      if (!appointment || ["cancelled", "canceled", "no-show"].includes(String(appointment.status).toLowerCase()) || consultationExpiry(appointment.date) <= Date.now()) throw new OnlineConsultationError(410, "Appointment is unavailable.");
      if (appointment.providerId !== expected.providerId || appointment.patientId !== expected.patientId) throw new OnlineConsultationError(409, "The appointment's doctor or patient changed. Retry using the updated appointment.");
      const existing = await tx.execute<SessionRow>(sql`SELECT * FROM online_consultations WHERE appointment_id = ${id}`);
      if (existing.rows[0]) {
        const saved = session(existing.rows[0])!;
        if (saved.revoked || appointment.visitMode !== "telemedicine") throw new OnlineConsultationError(410, "Consultation link is unavailable.");
        if (saved.meetingId && !saved.meetingEnded) return saved;
        await tx.execute(sql`UPDATE online_consultations SET meeting_id = ${meetingId}, meeting_ended = false,
          patient_join_requested = false, patient_admitted = false, clinician_started = false,
          patient_attendee_id = NULL, encrypted_patient_join_token = NULL,
          clinician_attendee_id = NULL, encrypted_clinician_join_token = NULL, updated_at = now()
          WHERE appointment_id = ${id}`);
        await tx.update(appointments).set({ telemedicineLink: null }).where(eq(appointments.id, id));
        return { ...saved, meetingId, meetingEnded: false, patientJoinRequested: false, patientAdmitted: false, clinicianStarted: false,
          patientAttendeeId: null, encryptedPatientJoinToken: null, clinicianAttendeeId: null, encryptedClinicianJoinToken: null };
      }
      await tx.update(appointments).set({ visitMode: "telemedicine", telemedicineLink: null }).where(eq(appointments.id, id));
      await tx.execute(sql`INSERT INTO online_consultations (appointment_id,token_hash,encrypted_token,meeting_id)
        VALUES (${id},${share.tokenHash},${share.encryptedToken},${meetingId})`);
      return { ...share, appointmentId: id, meetingId };
    });
  },
  async requestPatientJoin(id) {
    const result = await pool.query(`UPDATE online_consultations SET patient_join_requested = true, updated_at = now()
      WHERE appointment_id = $1 AND meeting_id IS NOT NULL AND revoked = false AND meeting_ended = false`, [id]);
    if (!result.rowCount) throw new OnlineConsultationError(410, "This consultation call is unavailable.");
  },
  async admitPatient(id, userId) {
    const result = await pool.query(`UPDATE online_consultations SET patient_admitted = true, updated_by = $2, updated_at = now()
      WHERE appointment_id = $1 AND meeting_id IS NOT NULL AND patient_join_requested = true
        AND clinician_started = true AND revoked = false AND meeting_ended = false`, [id, userId]);
    if (!result.rowCount) throw new OnlineConsultationError(409, "The patient must request to join after the clinician starts the call.");
  },
  async markClinicianStarted(id) {
    const result = await pool.query<SessionRow>(`UPDATE online_consultations SET clinician_started = true, updated_at = now()
      WHERE appointment_id = $1 AND meeting_id IS NOT NULL AND revoked = false AND meeting_ended = false RETURNING *`, [id]);
    const saved = session(result.rows[0]);
    if (!saved) throw new OnlineConsultationError(410, "This consultation call is unavailable.");
    return saved;
  },
  async saveAttendee(id, role, attendeeId, encryptedJoinToken) {
    const column = role === "patient" ? "patient_attendee_id" : "clinician_attendee_id";
    const tokenColumn = role === "patient" ? "encrypted_patient_join_token" : "encrypted_clinician_join_token";
    const result = await pool.query<{ attendee_id: string; encrypted_join_token: string }>(
      `UPDATE online_consultations SET ${column} = COALESCE(${column}, $2),
        ${tokenColumn} = COALESCE(${tokenColumn}, $3), updated_at = now()
        WHERE appointment_id = $1 AND meeting_id IS NOT NULL AND revoked = false AND meeting_ended = false
          AND ${role === "patient" ? sql`patient_admitted = true` : sql`clinician_started = true`}
        RETURNING ${column} AS attendee_id, ${tokenColumn} AS encrypted_join_token`,
      [id, attendeeId, encryptedJoinToken],
    );
    if (!result.rows[0]) throw new OnlineConsultationError(409, "The consultation call is no longer available for joining.");
    return { attendeeId: result.rows[0].attendee_id, encryptedJoinToken: result.rows[0].encrypted_join_token };
  },
  async endMeeting(id) {
    const result = await pool.query(`UPDATE online_consultations SET meeting_ended = true, clinician_started = false,
      patient_admitted = false, patient_attendee_id = NULL, encrypted_patient_join_token = NULL,
      clinician_attendee_id = NULL, encrypted_clinician_join_token = NULL, updated_at = now()
      WHERE appointment_id = $1 AND meeting_id IS NOT NULL`, [id]);
    if (!result.rowCount) throw new OnlineConsultationError(404, "Active consultation not found.");
  },
  async share(id, visitIds, documentIds, userId) {
    await pool.query("UPDATE online_consultations SET shared_visit_ids = $2, shared_document_ids = $3, updated_by = $4, updated_at = now() WHERE appointment_id = $1", [id, visitIds, documentIds, userId]);
  },
  async revoke(id, userId) {
    const result = await pool.query(`UPDATE online_consultations SET revoked = true,
      clinician_started = false, patient_admitted = false, patient_attendee_id = NULL, encrypted_patient_join_token = NULL,
      clinician_attendee_id = NULL, encrypted_clinician_join_token = NULL,
      updated_by = $2, updated_at = now() WHERE appointment_id = $1`, [id, userId]);
    if (!result.rowCount) throw new OnlineConsultationError(404, "Consultation page not found.");
  },
  visits: (id) => storage.getVisitHistory(id),
  documents: (id) => storage.getDocuments(id),
  patientDocument: (id) => storage.getPatientDocument(id),
  async readFile(doc) {
    return doc.s3Key ? readS3ObjectAsBuffer(doc.s3Key) : doc.fileData ? Buffer.from(doc.fileData.replace(/^data:[^;]+;base64,/, ""), "base64") : null;
  },
};
