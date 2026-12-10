import { readApiResponse } from "./authenticatedFetch";
import { z } from "zod";

const consultationSchema = z.object({
  appointment: z.object({ date: z.string(), time: z.string(), duration: z.number().nullable(), status: z.string().nullable() }),
  doctor: z.object({ name: z.string(), specialty: z.string(), clinicName: z.string() }),
  expiresAt: z.string().datetime(),
  call: z.object({ meetingReady: z.boolean(), patientJoinRequested: z.boolean(), patientAdmitted: z.boolean(), clinicianStarted: z.boolean(), meetingEnded: z.boolean() }),
  legacyMeetingUrl: z.string().nullable().refine((value) => value === null || validMeetUrl(value)),
  prescriptions: z.array(z.object({ id: z.number().int().positive(), date: z.string(), medicines: z.array(z.record(z.string(), z.union([z.string(), z.number()]))), advice: z.string().nullable(), followUp: z.string().nullable() })),
  reports: z.array(z.object({ id: z.number().int().positive(), name: z.string(), date: z.string(), description: z.string().nullable(), hasFile: z.boolean() })),
});
export type PatientConsultation = z.infer<typeof consultationSchema>;

const chimeJoinSchema = z.object({
  meeting: z.object({
    MeetingId: z.string().min(1),
    MediaRegion: z.string().min(1),
    MediaPlacement: z.record(z.string(), z.string()),
  }).passthrough(),
  attendee: z.object({ AttendeeId: z.string().min(1), JoinToken: z.string().min(1) }).passthrough(),
});
export type ChimeJoinCredentials = z.infer<typeof chimeJoinSchema>;

export function validMeetUrl(value: unknown): value is string {
  return typeof value === "string" && /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(value);
}

export async function joinPatientCall(token: string): Promise<ChimeJoinCredentials> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("The consultation link is incomplete. Use the full private link shared by your clinic.");
  const body = await readApiResponse(await fetch("/api/online/patient/join", {
    method: "POST",
    headers: { "X-Consultation-Token": token },
    credentials: "omit",
    cache: "no-store",
  }));
  const parsed = chimeJoinSchema.safeParse(body);
  if (!parsed.success) throw new Error("The consultation API returned invalid Chime credentials.");
  return parsed.data;
}

export async function requestPatientJoin(token: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("The consultation link is incomplete. Use the full private link shared by your clinic.");
  await readApiResponse(await fetch("/api/online/patient/request-join", {
    method: "POST",
    headers: { "X-Consultation-Token": token },
    credentials: "omit",
    cache: "no-store",
  }));
}

export async function loadPatientConsultation(token: string, signal?: AbortSignal): Promise<PatientConsultation> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("The consultation link is incomplete. Use the full private link shared by your clinic.");
  const body = await readApiResponse(await fetch("/api/online/patient", {
    headers: { "X-Consultation-Token": token }, credentials: "omit", cache: "no-store", signal,
  }));
  const parsed = consultationSchema.safeParse(body);
  if (!parsed.success) throw new Error("The consultation API returned invalid meeting or shared-record details.");
  return parsed.data;
}
