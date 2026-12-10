import assert from "node:assert/strict";
import test from "node:test";
import { joinPatientCall, loadPatientConsultation, requestPatientJoin, validMeetUrl } from "./onlineConsultation";

const credentials = {
  meeting: { MeetingId: "meeting-id", MediaRegion: "ap-south-1", MediaPlacement: { AudioHostUrl: "https://audio.example.invalid" } },
  attendee: { AttendeeId: "attendee-id", JoinToken: "private-token" },
};

test("patient link token is sent only in a header, without login cookies; malformed and expired links fail explicitly", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(url, "/api/online/patient");
      assert.equal(new Headers(init?.headers).get("X-Consultation-Token"), "a".repeat(43));
      assert.equal(init?.credentials, "omit");
      assert.equal(init?.cache, "no-store");
      return Response.json({ error: "Link expired" }, { status: 410 });
    };
    await assert.rejects(loadPatientConsultation("a".repeat(43)), /Link expired/);
    await assert.rejects(loadPatientConsultation("short"), /incomplete/);
    globalThis.fetch = async () => Response.json({ appointment: {}, doctor: {}, prescriptions: [], reports: [], expiresAt: "2099-01-01" });
    await assert.rejects(loadPatientConsultation("a".repeat(43)), /invalid meeting/);
  } finally { globalThis.fetch = original; }
});

test("legacy Google Meet links are restricted to the real Meet host", () => {
  assert.equal(validMeetUrl("https://meet.google.com/abc-defg-hij"), true);
  assert.equal(validMeetUrl("https://meet.google.com.evil.invalid/abc-defg-hij"), false);
  assert.equal(validMeetUrl("javascript:alert(1)"), false);
  assert.equal(validMeetUrl("https://meet.jit.si/demo"), false);
});

test("patient Chime actions send only the private token header and validate join credentials", async () => {
  const original = globalThis.fetch;
  const requests: RequestInit[] = [];
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(url, "/api/online/patient/join");
      requests.push(init ?? {});
      return Response.json(credentials);
    };
    assert.deepEqual(await joinPatientCall("a".repeat(43)), credentials);
    assert.equal(new Headers(requests[0].headers).get("X-Consultation-Token"), "a".repeat(43));
    assert.equal(requests[0].credentials, "omit");
    assert.equal(requests[0].cache, "no-store");

    globalThis.fetch = async (url, init) => {
      assert.equal(url, "/api/online/patient/request-join");
      requests.push(init ?? {});
      return Response.json({ requested: true });
    };
    await requestPatientJoin("a".repeat(43));
    assert.equal(new Headers(requests[1].headers).get("X-Consultation-Token"), "a".repeat(43));
    assert.equal(requests[1].credentials, "omit");
    await assert.rejects(joinPatientCall("short"), /incomplete/);
  } finally { globalThis.fetch = original; }
});
