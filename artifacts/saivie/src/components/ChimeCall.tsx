import { useEffect, useRef, useState } from "react";
import {
  ConsoleLogger,
  DefaultDeviceController,
  DefaultMeetingSession,
  LogLevel,
  MeetingSessionConfiguration,
  MeetingSessionStatusCode,
  type MeetingSessionStatus,
  type VideoTileState,
} from "amazon-chime-sdk-js";
import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChimeJoinCredentials } from "@/lib/onlineConsultation";

export function ChimeCall({ credentials, onLeave }: { credentials: ChimeJoinCredentials; onLeave?: () => void }) {
  const sessionRef = useRef<DefaultMeetingSession | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const videoElements = useRef(new Map<number, HTMLVideoElement>());
  const [tiles, setTiles] = useState<VideoTileState[]>([]);
  const [joined, setJoined] = useState(false);
  const [starting, setStarting] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const logger = new ConsoleLogger("saivie-chime", LogLevel.ERROR);
    const deviceController = new DefaultDeviceController(logger);
    const session = new DefaultMeetingSession(
      new MeetingSessionConfiguration(credentials.meeting, credentials.attendee),
      logger,
      deviceController,
    );
    const audioVideo = session.audioVideo;
    const observer = {
      videoTileDidUpdate(tile: VideoTileState) {
        const tileId = tile.tileId;
        if (tileId === null) return;
        setTiles((current) => [...current.filter((item) => item.tileId !== tileId), tile]);
      },
      videoTileWasRemoved(tileId: number) {
        setTiles((current) => current.filter((tile) => tile.tileId !== tileId));
      },
      audioVideoDidStart() {
        setJoined(true);
        setStarting(false);
      },
      audioVideoDidStop(status: MeetingSessionStatus) {
        setJoined(false);
        setStarting(false);
        if (status.statusCode() !== MeetingSessionStatusCode.Left) {
          setMessage("The call disconnected. Check your connection and rejoin.");
        }
      },
    };
    audioVideo.addObserver(observer);
    sessionRef.current = session;
    if (audioRef.current) void audioVideo.bindAudioElement(audioRef.current);
    return () => {
      audioVideo.removeObserver(observer);
      audioVideo.stop();
      sessionRef.current = null;
      void session.destroy().catch((error: unknown) => console.error("[online-consultation] Chime cleanup failed:", error));
    };
  }, [credentials]);

  useEffect(() => {
    const audioVideo = sessionRef.current?.audioVideo;
    if (!audioVideo) return;
    for (const tile of tiles) {
      if (tile.tileId === null) continue;
      const element = videoElements.current.get(tile.tileId);
      if (element) audioVideo.bindVideoElement(tile.tileId, element);
    }
  }, [tiles]);

  async function join() {
    const session = sessionRef.current;
    if (!session) return;
    setStarting(true);
    setMessage("");
    try {
      const audioInputs = await session.audioVideo.listAudioInputDevices();
      const videoInputs = await session.audioVideo.listVideoInputDevices();
      if (audioInputs[0]) await session.audioVideo.startAudioInput(audioInputs[0].deviceId);
      let cameraReady = false;
      if (videoInputs[0]) {
        try {
          await session.audioVideo.startVideoInput(videoInputs[0].deviceId);
          cameraReady = true;
        } catch {
          setMessage("Camera unavailable; joining with audio only.");
        }
      } else {
        setMessage("No camera found; joining with audio only.");
      }
      if (audioRef.current) await session.audioVideo.bindAudioElement(audioRef.current);
      session.audioVideo.start();
      if (cameraReady) session.audioVideo.startLocalVideoTile();
      setCameraOn(cameraReady);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not access your microphone or camera.");
      setStarting(false);
    }
  }

  function leave() {
    sessionRef.current?.audioVideo.stop();
    setJoined(false);
    onLeave?.();
  }

  function toggleAudio() {
    const audioVideo = sessionRef.current?.audioVideo;
    if (!audioVideo) return;
    if (muted) audioVideo.realtimeUnmuteLocalAudio();
    else audioVideo.realtimeMuteLocalAudio();
    setMuted(!muted);
  }

  function toggleCamera() {
    const audioVideo = sessionRef.current?.audioVideo;
    if (!audioVideo) return;
    if (cameraOn) audioVideo.stopLocalVideoTile();
    else audioVideo.startLocalVideoTile();
    setCameraOn(!cameraOn);
  }

  return <section className="space-y-3 rounded-xl border bg-slate-950 p-3 text-white" aria-label="Video call">
    <audio ref={audioRef} autoPlay />
    <div className="grid gap-2 sm:grid-cols-2">
      {tiles.map((tile) => {
        const tileId = tile.tileId;
        if (tileId === null) return null;
        return <div key={tileId} className="relative overflow-hidden rounded-lg bg-slate-800">
          <video
            ref={(element) => {
              if (element) videoElements.current.set(tileId, element);
              else videoElements.current.delete(tileId);
            }}
            autoPlay
            playsInline
            muted={tile.localTile}
            className="aspect-video w-full object-cover"
            aria-label={tile.localTile ? "Your camera" : "Other participant"}
          />
          <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs">{tile.localTile ? "You" : "Doctor / patient"}</span>
        </div>;
      })}
      {!tiles.length && <p className="rounded-lg bg-slate-800 p-8 text-center text-sm text-slate-300">Waiting for video...</p>}
    </div>
    {message && <p role="status" className="text-sm text-amber-200">{message}</p>}
    <div className="flex flex-wrap items-center justify-center gap-2">
      {!joined
        ? <Button disabled={starting} onClick={() => void join()}>{starting ? "Connecting..." : "Join call"}</Button>
        : <>
          <Button variant="secondary" onClick={toggleAudio} aria-label={muted ? "Unmute microphone" : "Mute microphone"}>
            {muted ? <MicOff className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}{muted ? "Unmute" : "Mute"}
          </Button>
          <Button variant="secondary" onClick={toggleCamera} aria-label={cameraOn ? "Turn camera off" : "Turn camera on"}>
            {cameraOn ? <VideoOff className="mr-2 h-4 w-4" /> : <Video className="mr-2 h-4 w-4" />}{cameraOn ? "Camera off" : "Camera on"}
          </Button>
          <Button variant="destructive" onClick={leave}><PhoneOff className="mr-2 h-4 w-4" />Leave call</Button>
        </>}
    </div>
  </section>;
}
