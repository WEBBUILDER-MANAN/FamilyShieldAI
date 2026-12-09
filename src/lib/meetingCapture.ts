import { Capacitor } from "@capacitor/core";

/**
 * Meeting Shield capture: the user shares a meeting tab, window or screen (the browser's own picker), and we cut it
 * into short self-contained WebM segments (video + the tab's audio) for analysis. Nothing is written to disk.
 */
export const FIRST_SEGMENT_MS = 12_000;
export const SEGMENT_MS = 20_000;
export const MAX_SESSION_MS = 90 * 60_000;

export type MeetingSupport = { ok: true } | { ok: false; reason: "native" | "mobile" | "browser" };

export function meetingSupport(): MeetingSupport {
  if (Capacitor.isNativePlatform()) return { ok: false, reason: "native" };
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) return { ok: false, reason: "mobile" };
  if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === "undefined") return { ok: false, reason: "browser" };
  return { ok: true };
}

function pickMime(): string {
  for (const m of ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

export interface CaptureHandlers {
  onSegment: (blob: Blob, seq: number) => void;
  onEnded: () => void;
}

export class MeetingCapture {
  stream: MediaStream | null = null;
  hasAudio = false;
  surface = "";
  private recorder: MediaRecorder | null = null;
  private timer: number | undefined;
  private seq = 0;
  private stopped = false;
  private readonly handlers: CaptureHandlers;

  constructor(handlers: CaptureHandlers) {
    this.handlers = handlers;
  }

  /** Must be called from a click: opens the browser's "Choose what to share" dialog. */
  async start(): Promise<void> {
    const options = {
      video: { frameRate: { ideal: 5, max: 10 }, width: { max: 1920 }, height: { max: 1080 } },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      // Chrome/Edge hints: offer tabs first, include system audio for whole-screen shares, hide FamilyShield itself.
      preferCurrentTab: false,
      selfBrowserSurface: "exclude",
      systemAudio: "include",
      surfaceSwitching: "include",
    } as DisplayMediaStreamOptions;
    this.stream = await navigator.mediaDevices.getDisplayMedia(options);
    this.hasAudio = this.stream.getAudioTracks().length > 0;
    const settings = (this.stream.getVideoTracks()[0]?.getSettings() ?? {}) as { displaySurface?: string };
    this.surface = String(settings.displaySurface ?? "");
    this.stream.getVideoTracks()[0]?.addEventListener("ended", () => this.stop());
    this.next(FIRST_SEGMENT_MS);
  }

  private next(ms: number) {
    if (this.stopped || !this.stream) return;
    const mimeType = pickMime();
    const rec = new MediaRecorder(this.stream, { mimeType: mimeType || undefined, videoBitsPerSecond: 400_000, audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    const seq = ++this.seq;
    rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: (rec.mimeType || "video/webm").split(";")[0] });
      if (blob.size > 2000) this.handlers.onSegment(blob, seq);
    };
    rec.start();
    this.recorder = rec;
    // Each segment is a separate recording so that every blob is a complete, playable WebM file.
    this.timer = window.setTimeout(() => {
      rec.stop();
      this.next(SEGMENT_MS);
    }, ms);
  }

  stop() {
    if (this.stopped) return;
    this.stopped = true;
    window.clearTimeout(this.timer);
    if (this.recorder?.state === "recording") this.recorder.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.handlers.onEnded();
  }
}
