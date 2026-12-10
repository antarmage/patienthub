import assert from "node:assert/strict";
import test from "node:test";
import { chimeMeetings } from "./chime-meetings";

const meetingId = "45b5d17e-51e4-43dc-8f32-36b743c86699";
const attendeeId = "92c43c1f-6f7a-4abc-9014-e18f6b08c731";
const meeting = { MeetingId: meetingId, MediaRegion: "ap-south-1", MediaPlacement: {} };

test("creates idempotent Chime resources without patient data and can terminate them", async () => {
  const calls: unknown[] = [];
  const api = {
    async createMeeting(input: unknown) { calls.push(input); return { Meeting: meeting }; },
    async getMeeting(input: unknown) { calls.push(input); return { Meeting: meeting }; },
    async createAttendee(input: unknown) { calls.push(input); return { Attendee: { AttendeeId: attendeeId, ExternalUserId: attendeeId, JoinToken: "secret" } }; },
    async deleteAttendee(input: unknown) { calls.push(input); },
    async deleteMeeting(input: unknown) { calls.push(input); },
  };
  const service = chimeMeetings(api, "ap-south-1");
  assert.equal((await service.createMeeting(meetingId)).MeetingId, meetingId);
  assert.equal((await service.getMeeting(meetingId)).MeetingId, meetingId);
  assert.equal((await service.createAttendee(meetingId, attendeeId)).JoinToken, "secret");
  await service.deleteAttendee(meetingId, attendeeId);
  await service.deleteMeeting(meetingId);
  assert.deepEqual(calls, [
    { ClientRequestToken: meetingId, ExternalMeetingId: meetingId, MediaRegion: "ap-south-1" },
    { MeetingId: meetingId },
    { MeetingId: meetingId, ExternalUserId: attendeeId },
    { MeetingId: meetingId, AttendeeId: attendeeId },
    { MeetingId: meetingId },
  ]);
});

test("rejects identifying input, incomplete responses, and AWS errors", async () => {
  const service = chimeMeetings({
    async createMeeting() { return {}; },
    async getMeeting() { throw new Error("AWS unavailable"); },
    async createAttendee() { return { Attendee: { AttendeeId: attendeeId } }; },
    async deleteAttendee() {},
    async deleteMeeting() {},
  }, "ap-south-1");
  await assert.rejects(service.createMeeting("patient-name"), /opaque UUIDs/);
  await assert.rejects(service.createMeeting(meetingId), /incomplete meeting/);
  await assert.rejects(service.createAttendee(meetingId, attendeeId), /incomplete attendee/);
  await assert.rejects(service.getMeeting(meetingId), /AWS unavailable/);
  assert.throws(() => chimeMeetings({} as never, ""), /media region/);
});
