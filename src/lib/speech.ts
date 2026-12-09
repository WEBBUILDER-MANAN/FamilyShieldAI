import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { LANGUAGES, getLanguage, type LangCode } from "../i18n";

interface SpeechPlugin {
  isLanguageAvailable(o: { lang: string }): Promise<{ available: boolean }>;
  speak(o: { text: string; lang: string; rate?: number }): Promise<void>;
  stop(): Promise<void>;
  addListener(event: "speechEnd", cb: () => void): Promise<PluginListenerHandle>;
}
const NativeSpeech = registerPlugin<SpeechPlugin>("Speech");
const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

export type SpeakResult = "ok" | "no_voice" | "unsupported";

/** Finds an installed browser voice for a BCP-47 tag (e.g. "ta-IN"), falling back to the bare language. */
function webVoice(tag: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const lc = tag.toLowerCase(), base = lc.split("-")[0];
  return voices.find((v) => v.lang.toLowerCase().replace("_", "-") === lc)
    ?? voices.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === base) ?? null;
}

const waitForVoices = () => new Promise<void>((res) => {
  if (window.speechSynthesis.getVoices().length) return res();
  const done = () => { window.speechSynthesis.removeEventListener("voiceschanged", done); res(); };
  window.speechSynthesis.addEventListener("voiceschanged", done);
  setTimeout(done, 1500);
});

/**
 * Reads text aloud on the device in the given language. Never falls back to reading Tamil text with an
 * English voice: if the phone has no voice for the language it returns "no_voice" so the UI can say so.
 */
export async function speak(text: string, lang: LangCode = getLanguage(), onEnd?: () => void): Promise<SpeakResult> {
  const tag = LANGUAGES[lang].speech;
  if (native) {
    try {
      const { available } = await NativeSpeech.isLanguageAvailable({ lang: tag });
      if (!available) return "no_voice";
      const h = await NativeSpeech.addListener("speechEnd", () => { void h.remove(); onEnd?.(); });
      await NativeSpeech.speak({ text, lang: tag });
      return "ok";
    } catch (e) {
      return e instanceof Error && e.message === "no_voice" ? "no_voice" : "unsupported";
    }
  }
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return "unsupported";
  await waitForVoices();
  const voice = webVoice(tag);
  if (!voice) return "no_voice";
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = 0.95;
  u.onend = () => onEnd?.(); u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return "ok";
}

export function stopSpeaking() {
  if (native) void NativeSpeech.stop().catch(() => undefined);
  else if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** Whether this device can record audio for speech-to-text at all. */
export const canRecord = () =>
  typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

const PREFERRED = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
export const MAX_RECORD_MS = 90_000;

/**
 * Records from the microphone only between start() and stop(). The returned blob is sent once for
 * speech-to-text and not stored. The microphone is released as soon as recording stops.
 */
export async function startRecording(): Promise<{ stop: () => Promise<Blob>; cancel: () => void }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const mimeType = PREFERRED.find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 32_000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const release = () => stream.getTracks().forEach((t) => t.stop());
  const finished = new Promise<Blob>((res) => {
    rec.onstop = () => { release(); res(new Blob(chunks, { type: (rec.mimeType || "audio/webm").split(";")[0] })); };
  });
  rec.start(1000);
  const timer = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_RECORD_MS);
  return {
    stop: () => { clearTimeout(timer); if (rec.state === "recording") rec.stop(); return finished; },
    cancel: () => { clearTimeout(timer); rec.onstop = null; if (rec.state === "recording") rec.stop(); release(); },
  };
}
