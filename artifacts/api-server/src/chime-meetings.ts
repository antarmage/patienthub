import {
  ChimeSDKMeetingsClient,
  CreateAttendeeCommand,
  CreateMeetingCommand,
  DeleteAttendeeCommand,
  DeleteMeetingCommand,
  GetMeetingCommand,
  type Attendee,
  type CreateAttendeeCommandInput,
  type CreateAttendeeCommandOutput,
  type CreateMeetingCommandInput,
  type CreateMeetingCommandOutput,
  type DeleteAttendeeCommandInput,
  type DeleteMeetingCommandInput,
  type GetMeetingCommandInput,
  type GetMeetingCommandOutput,
  type Meeting,
} from "@aws-sdk/client-chime-sdk-meetings";

export type CompleteMeeting = Meeting & Required<Pick<Meeting, "MeetingId" | "MediaPlacement" | "MediaRegion">>;
export type CompleteAttendee = Attendee & Required<Pick<Attendee, "AttendeeId" | "ExternalUserId" | "JoinToken">>;
export interface ChimeMeetings {
  createMeeting(requestId: string): Promise<CompleteMeeting>;
  getMeeting(meetingId: string): Promise<CompleteMeeting>;
  createAttendee(meetingId: string, attendeeRequestId: string): Promise<CompleteAttendee>;
  deleteAttendee(meetingId: string, attendeeId: string): Promise<void>;
  deleteMeeting(meetingId: string): Promise<void>;
}

type ChimeApi = {
  createMeeting(input: CreateMeetingCommandInput): Promise<Pick<CreateMeetingCommandOutput, "Meeting">>;
  getMeeting(input: GetMeetingCommandInput): Promise<Pick<GetMeetingCommandOutput, "Meeting">>;
  createAttendee(input: CreateAttendeeCommandInput): Promise<Pick<CreateAttendeeCommandOutput, "Attendee">>;
  deleteAttendee(input: DeleteAttendeeCommandInput): Promise<unknown>;
  deleteMeeting(input: DeleteMeetingCommandInput): Promise<unknown>;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function opaqueId(value: string): string {
  if (!uuid.test(value)) throw new Error("Chime identifiers must be opaque UUIDs.");
  return value;
}

function requireMeeting(meeting: Meeting | undefined): CompleteMeeting {
  if (!meeting?.MeetingId || !meeting.MediaPlacement || !meeting.MediaRegion) {
    throw new Error("Amazon Chime returned incomplete meeting details.");
  }
  return meeting as CompleteMeeting;
}

function requireAttendee(attendee: Attendee | undefined): CompleteAttendee {
  if (!attendee?.AttendeeId || !attendee.ExternalUserId || !attendee.JoinToken) {
    throw new Error("Amazon Chime returned incomplete attendee details.");
  }
  return attendee as CompleteAttendee;
}

export function chimeMeetings(api: ChimeApi, mediaRegion: string): ChimeMeetings {
  if (!mediaRegion.trim()) throw new Error("A Chime media region is required.");
  return {
    async createMeeting(requestId: string): Promise<CompleteMeeting> {
      const id = opaqueId(requestId);
      const result = await api.createMeeting({ ClientRequestToken: id, ExternalMeetingId: id, MediaRegion: mediaRegion });
      return requireMeeting(result.Meeting);
    },
    async getMeeting(meetingId: string): Promise<CompleteMeeting> {
      return requireMeeting((await api.getMeeting({ MeetingId: opaqueId(meetingId) })).Meeting);
    },
    async createAttendee(meetingId: string, attendeeRequestId: string): Promise<CompleteAttendee> {
      const result = await api.createAttendee({ MeetingId: opaqueId(meetingId), ExternalUserId: opaqueId(attendeeRequestId) });
      return requireAttendee(result.Attendee);
    },
    async deleteAttendee(meetingId: string, attendeeId: string): Promise<void> {
      await api.deleteAttendee({ MeetingId: opaqueId(meetingId), AttendeeId: opaqueId(attendeeId) });
    },
    async deleteMeeting(meetingId: string): Promise<void> {
      await api.deleteMeeting({ MeetingId: opaqueId(meetingId) });
    },
  };
}

export function createChimeMeetings(controlRegion: string, mediaRegion: string) {
  if (!controlRegion.trim()) throw new Error("A Chime control region is required.");
  const client = new ChimeSDKMeetingsClient({ region: controlRegion });
  return chimeMeetings({
    createMeeting: (input) => client.send(new CreateMeetingCommand(input)),
    getMeeting: (input) => client.send(new GetMeetingCommand(input)),
    createAttendee: (input) => client.send(new CreateAttendeeCommand(input)),
    deleteAttendee: (input) => client.send(new DeleteAttendeeCommand(input)),
    deleteMeeting: (input) => client.send(new DeleteMeetingCommand(input)),
  }, mediaRegion);
}

export function createChimeMeetingsFromEnvironment() {
  const controlRegion = process.env.CHIME_CONTROL_REGION;
  const mediaRegion = process.env.CHIME_MEDIA_REGION;
  if (!controlRegion?.trim() || !mediaRegion?.trim()) {
    throw new Error("CHIME_CONTROL_REGION and CHIME_MEDIA_REGION must be configured.");
  }
  return createChimeMeetings(controlRegion, mediaRegion);
}
