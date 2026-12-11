import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Bot, EyeOff, Loader2, Phone, Trash2 } from "lucide-react";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { GlassIconButton } from "../../components/layout/PageHeader";
import { InlineNotice } from "../../components/ui/States";
import { backend } from "../../services";
import { cn } from "../../lib/cn";
import type { AssistantTool, ChatMessage } from "../../types";
import { ListenButton, MicButton } from "../../components/VoiceControls";
import { getLanguage, t as tr } from "../../i18n";
import { speak, stopSpeaking } from "../../lib/speech";

const TOOL: Record<AssistantTool, { label: string; to: string }> = {
  scamguard: { label: "Check a message", to: "/scamguard" },
  photo: { label: "Check a photo or document", to: "/photo" },
  qr: { label: "Check a QR, link or UPI ID", to: "/qr" },
  deepfake: { label: "Check a video", to: "/deepfake" },
  callshield: { label: "Call Shield", to: "/calls" },
  meetingshield: { label: "Meeting Shield", to: "/meeting" },
  apps: { label: "App Safety", to: "/apps" },
  sos: { label: "Alert my family", to: "/family?sos=1" },
  learn: { label: "Safety lessons", to: "/learn" },
  report: { label: "How to report fraud", to: "/learn" },
  family: { label: "My family", to: "/family" },
};

const starters = () => [
  tr("as.q1"), tr("as.q2"), tr("as.q3"), tr("as.q4"),
  ...(getLanguage() === "en" ? ["मुझे एक कॉल आया कि मेरे नाम से पार्सल में ड्रग्स मिले हैं। क्या यह सच है?"] : []),
];

const KEY = "fs.assistant.chat";
const MASK_NOTE: Record<string, string> = {
  otp_pin: "an OTP or PIN", card: "a card number", aadhaar: "an Aadhaar number",
};

export default function Assistant() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try { return JSON.parse(sessionStorage.getItem(KEY) ?? "[]"); } catch { return []; }
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [masked, setMasked] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  // Voice-based assistance: a question asked by speaking gets its answer read aloud.
  const spoken = useRef(false);
  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    // Kept only for this app session (so you can open a tool and come back), never on the server.
    sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-24)));
    if (messages.length || busy) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const next: ChatMessage[] = [...messages, { role: "user", text: q }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const r = await backend.assistant.ask(next.slice(-12));
      setMasked(r.masked);
      setMessages([...next, { role: "assistant", text: r.reply, tools: r.suggested_tools }]);
      if (spoken.current) void speak(r.reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The assistant could not answer. Please try again.");
    } finally {
      setBusy(false);
      spoken.current = false;
    }
  };

  const clear = () => { setMessages([]); setMasked([]); setError(null); sessionStorage.removeItem(KEY); };

  return (
    <Page>
      <PageHeader title={tr("as.title")} subtitle={tr("as.subtitle")} back
        actions={messages.length ? <GlassIconButton label="Clear conversation" onClick={clear}><Trash2 className="size-5" /></GlassIconButton> : undefined} />

      {!backend.aiAvailable && (
        <InlineNotice tone="warning" icon={<Bot className="size-4" />}>
          <strong>The assistant is unavailable.</strong> It needs a connection to the FamilyShield service. We never show made-up answers.
        </InlineNotice>
      )}

      <div className="flex flex-col gap-3 pb-32">
        {messages.length === 0 && (
          <>
            <div className="glass mt-2 flex flex-col items-center rounded-lg px-5 py-6 text-center" data-liquid="panel">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary"><Bot className="size-7" strokeWidth={1.75} /></span>
              <p className="mt-3 text-title-lg">{tr("as.hello")}</p>
              <p className="mt-1 text-body text-on-surface-variant">{tr("as.intro")}</p>
            </div>
            <p className="mt-2 text-label-lg text-on-surface-variant">{tr("as.try")}</p>
            {starters().map((s) => (
              <button key={s} onClick={() => send(s)} disabled={!backend.aiAvailable || busy}
                className="pressable rounded-lg bg-surface-low px-4 py-3 text-start text-body disabled:opacity-60">{s}</button>
            ))}
          </>
        )}

        {messages.map((m, i) => (
          <div key={i} className={cn("flex flex-col gap-2", m.role === "user" ? "items-end" : "items-start")}>
            <div className={cn("max-w-[86%] whitespace-pre-wrap rounded-[20px] px-4 py-3 text-body-lg",
              m.role === "user" ? "rounded-br-md bg-primary-container text-white" : "glass rounded-bl-md")}>
              {m.text}
            </div>
            {m.role === "assistant" && <ListenButton text={m.text} className="h-9 px-3" />}
            {m.tools && m.tools.length > 0 && (
              <div className="flex max-w-[92%] flex-wrap gap-2">
                {m.tools.map((t) => (
                  <Link key={t} to={TOOL[t].to} className="pressable rounded-full border border-primary/25 bg-primary-soft px-3 py-1.5 text-label-lg text-primary">
                    {TOOL[t].label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="glass flex w-fit items-center gap-2 rounded-[20px] px-4 py-3 text-body text-on-surface-variant"><Loader2 className="size-4 animate-spin" /> {tr("common.thinking")}</div>}
        {masked.length > 0 && (
          <InlineNotice tone="warning" icon={<EyeOff className="size-4" />}>
            You typed {masked.map((m) => MASK_NOTE[m] ?? m).join(" and ")}. It was hidden before reaching the AI. Never share these with anyone — not even someone claiming to be from a bank or the police.
          </InlineNotice>
        )}
        {error && <InlineNotice tone="error">{error}</InlineNotice>}
        <a href="tel:1930" className="pressable mt-1 flex items-center justify-center gap-2 text-label-lg text-error"><Phone className="size-4" /> {tr("as.lost")}</a>
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(input); }}
        className="glass-strong fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 mx-auto flex max-w-[640px] items-end gap-2 rounded-[26px] p-2" data-liquid="bar">
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={2000} aria-label="Your question"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
          placeholder={backend.aiAvailable ? tr("as.placeholder") : "Needs the online service"} disabled={!backend.aiAvailable}
          className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-body-lg outline-none placeholder:text-outline" />
        <MicButton compact className="size-11 shrink-0" onText={(q) => { spoken.current = true; void send(q); }} />
        <button type="submit" aria-label={tr("common.send")} disabled={!input.trim() || busy || !backend.aiAvailable}
          className="pressable flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-container text-white disabled:opacity-40">
          <ArrowUp className="size-5" />
        </button>
      </form>
    </Page>
  );
}
