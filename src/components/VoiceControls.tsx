import { useEffect, useRef, useState } from "react";
import { Languages, Loader2, Mic, Square, Volume2 } from "lucide-react";
import { backend } from "../services";
import { useToast } from "../hooks/useToast";
import { LANGUAGES, t, useLanguage, type LangCode } from "../i18n";
import { canRecord, speak, startRecording, stopSpeaking } from "../lib/speech";
import { cn } from "../lib/cn";

const pill = "glass pressable inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-label-lg text-primary transition-transform duration-300 ease-[var(--ease-spring)] active:scale-105 disabled:opacity-50";

/** Text-to-speech: reads the given text aloud on the phone, in the app's language. */
export function ListenButton({ text, className, label, lang: fixed }: { text: string; className?: string; label?: string; lang?: LangCode }) {
  const ui = useLanguage();
  const lang = fixed ?? ui;
  const toast = useToast();
  const [on, setOn] = useState(false);
  useEffect(() => () => { if (on) stopSpeaking(); }, [on]);
  const toggle = async () => {
    if (on) { stopSpeaking(); setOn(false); return; }
    const r = await speak(text, lang, () => setOn(false));
    if (r === "ok") setOn(true);
    else toast(r === "no_voice" ? t("common.noVoice") : "Reading aloud is not available on this device.", "info");
  };
  if (!text.trim()) return null;
  return (
    <button type="button" onClick={() => void toggle()} data-liquid="button" aria-pressed={on} className={cn(pill, className)}>
      {on ? <Square className="size-4 fill-current" /> : <Volume2 className="size-4" />}
      {on ? t("common.stop") : (label ?? t("common.listen"))}
    </button>
  );
}

/**
 * Translates text into the user's language through FamilyShield's server (OTPs and PINs masked first)
 * and shows the result in a glass card below the button. Hidden when the app is in English and the
 * text already looks like English.
 */
export function TranslatePanel({ text, className }: { text: string; className?: string }) {
  const lang = useLanguage();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ translation: string; source_language: string } | null>(null);
  useEffect(() => setOut(null), [text]);
  if (!text.trim() || !backend.aiAvailable) return null;
  const run = async () => {
    setBusy(true);
    try { setOut(await backend.language.translate(text)); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not translate", "error"); }
    finally { setBusy(false); }
  };
  return (
    <div className={className}>
      {!out && (
        <button type="button" onClick={() => void run()} disabled={busy} data-liquid="button" className={pill}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Languages className="size-4" />}
          {busy ? t("common.translating") : `${t("common.translate")} · ${LANGUAGES[lang].native}`}
        </button>
      )}
      {out && (
        <div data-liquid="panel" className="glass mt-1 rounded-[20px] p-4" lang={lang} dir={LANGUAGES[lang].rtl ? "rtl" : "ltr"}>
          <p className="flex items-center gap-1.5 text-label uppercase tracking-wide text-on-surface-variant" dir="ltr">
            <Languages className="size-3.5" /> {t("result.translation")}{out.source_language ? ` · ${out.source_language} → ${LANGUAGES[lang].english}` : ""}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-body-lg">{out.translation}</p>
          <div className="mt-3"><ListenButton text={out.translation} /></div>
        </div>
      )}
    </div>
  );
}

/**
 * Speech-to-text: tap to record, tap again to stop. The recording is sent once to be written down
 * (in the speaker's own script) and is not stored. Hidden where recording or AI is unavailable.
 */
export function MicButton({ onText, className, compact }: { onText: (text: string) => void; className?: string; compact?: boolean }) {
  const toast = useToast();
  const [state, setState] = useState<"idle" | "recording" | "working">("idle");
  const rec = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null);
  useEffect(() => () => rec.current?.cancel(), []);
  if (!canRecord() || !backend.aiAvailable) return null;
  const toggle = async () => {
    if (state === "working") return;
    if (state === "idle") {
      try { rec.current = await startRecording(); setState("recording"); }
      catch { toast("Microphone permission is needed to speak. You can still type.", "error"); }
      return;
    }
    setState("working");
    try {
      const blob = await rec.current!.stop();
      rec.current = null;
      if (blob.size < 1200) { toast("That was too short. Tap the mic and speak, then tap again.", "info"); return; }
      const { text } = await backend.language.transcribe(blob);
      if (text.trim()) onText(text.trim());
      else toast("No clear speech was heard. Please try again closer to the phone.", "info");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not write down the recording", "error");
    } finally { setState("idle"); }
  };
  const label = state === "recording" ? t("common.listening") : state === "working" ? t("common.transcribing") : t("common.speak");
  return (
    <button type="button" onClick={() => void toggle()} aria-pressed={state === "recording"} aria-label={label} title={label} data-liquid="button"
      className={cn(pill, state === "recording" && "!bg-error !text-white", compact && "w-10 justify-center px-0", className)}>
      {state === "working" ? <Loader2 className="size-4 animate-spin" />
        : state === "recording" ? <span className="relative flex"><span className="absolute inset-0 animate-ping rounded-full bg-white/60" /><Mic className="relative size-4" /></span>
        : <Mic className="size-4" />}
      {!compact && <span>{label}</span>}
    </button>
  );
}

/**
 * For fixed English content (safety guides, alerts): read it aloud in English, and in any other
 * language offer an AI translation that can itself be read aloud.
 */
export function RegionalTools({ text, className }: { text: string; className?: string }) {
  const lang = useLanguage();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {lang === "en" ? <ListenButton text={text} lang="en" /> : <TranslatePanel text={text} />}
    </div>
  );
}
