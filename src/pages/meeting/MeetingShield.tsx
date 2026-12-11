import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  AlertTriangle, Info, Laptop, MonitorPlay, MonitorUp, PictureInPicture2, Quote, ScrollText, ShieldCheck, Square,
  Users, VolumeX,
} from "lucide-react";
import { backend } from "../../services";
import { useAuth } from "../../hooks/useAuth";
import { useAsync } from "../../hooks/useAsync";
import { useToast } from "../../hooks/useToast";
import { refreshUnreadAlerts } from "../../hooks/useUnreadAlerts";
import { MAX_SESSION_MS, MeetingCapture, meetingSupport } from "../../lib/meetingCapture";
import type { AnalysisResult, Indicator, FamilyMember } from "../../types";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { RiskMeter, RISK_META } from "../../components/Risk";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, SectionHeader } from "../../components/ui/Card";
import { Input } from "../../components/ui/Field";
import { Sheet } from "../../components/ui/Sheet";
import { InlineNotice } from "../../components/ui/States";

type Phase = "idle" | "running" | "saving" | "done";
interface Finding extends Indicator { at: number; kind: "tactic" | "manipulation" }
interface LogLine { at: number; text: string; tone: "info" | "warning" }

declare global {
  interface Window { documentPictureInPicture?: { requestWindow(o?: { width?: number; height?: number }): Promise<Window> } }
}

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

function ConsentSheet({ open, onClose, onAccept }: { open: boolean; onClose: () => void; onAccept: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Before you start">
      <div className="flex flex-col gap-4 pb-2">
        <ul className="flex flex-col gap-3 text-body text-on-surface-variant">
          <li className="flex gap-3"><MonitorUp className="mt-0.5 size-5 shrink-0 text-primary" />Your browser will ask what to share. Pick the meeting tab and keep <strong className="text-on-surface">“Also share tab audio”</strong> switched on.</li>
          <li className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-teal" />Every 20 seconds a short clip is sent to Google Gemini through FamilyShield's server, checked, and deleted. Nothing is recorded or kept. Only the final summary is saved to your history.</li>
          <li className="flex gap-3"><Users className="mt-0.5 size-5 shrink-0 text-warning" />Use this only for calls you are part of. Other people's voices and video will be analysed, so let them know where that is expected.</li>
          <li className="flex gap-3"><Info className="mt-0.5 size-5 shrink-0 text-on-surface-variant" />AI can be wrong and cannot prove who someone is. Treat warnings as a reason to pause and check.</li>
        </ul>
        <Button full size="lg" icon={<MonitorPlay className="size-5" />} onClick={onAccept}>I understand, choose what to share</Button>
      </div>
    </Sheet>
  );
}

/** Compact status shown in the always-on-top floating window and at the top of the page. */
function MiniStatus({ result, elapsed, analysing, onAlert, alerted }: {
  result: AnalysisResult | null; elapsed: number; analysing: boolean; onAlert?: () => void; alerted: boolean;
}) {
  const level = result?.risk_level ?? "uncertain";
  const meta = RISK_META[level];
  return (
    <div className="flex h-full flex-col gap-2 p-3 font-sans" style={{ background: `linear-gradient(180deg, ${meta.soft}, #fff 75%)` }}>
      <div className="flex items-center gap-2">
        <span className="relative flex size-2.5"><span className="absolute inset-0 animate-ping rounded-full bg-error/60" /><span className="relative size-2.5 rounded-full bg-error" /></span>
        <span className="text-label text-on-surface-variant">Meeting Shield · {fmt(elapsed)}{analysing ? " · checking…" : ""}</span>
      </div>
      <div className="flex items-center gap-2">
        <meta.Icon className="size-6 shrink-0" style={{ color: meta.color }} />
        <p className="text-title-lg" style={{ color: meta.color }}>{result ? `${meta.label} · ${result.risk_score}` : "Listening…"}</p>
      </div>
      <p className="line-clamp-3 text-body text-on-surface">{result?.summary ?? "The first check arrives about 15 seconds after you start sharing."}</p>
      {result?.risk_level === "high" && result.recommended_actions[0] && (
        <p className="rounded-md bg-error-container px-2 py-1.5 text-label text-on-error-container">{result.recommended_actions[0]}</p>
      )}
      {result?.risk_level === "high" && onAlert && (
        <button onClick={onAlert} disabled={alerted} className="mt-auto rounded-full bg-error px-3 py-2 text-label-lg text-white disabled:opacity-60">
          {alerted ? "Family alerted" : "Alert my family"}
        </button>
      )}
    </div>
  );
}

function ParticipantsSheet({ open, onClose, members, selected, onSelected, responses, onResponse }: {
  open: boolean;
  onClose: () => void;
  members: FamilyMember[];
  selected: string[];
  onSelected: (ids: string[]) => void;
  responses: Record<string, "pending" | "accepted" | "declined">;
  onResponse: (id: string, response: "pending" | "accepted" | "declined") => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Meeting participants">
      <div className="flex flex-col gap-3 pb-2">
        {members.length === 0 ? (
          <Card className="text-body text-on-surface-variant">Invite or add family members to choose them as participants.</Card>
        ) : members.map((member) => {
          const included = selected.includes(member.user_id);
          const response = responses[member.user_id] ?? "pending";
          return (
            <Card key={member.user_id} className="flex flex-col gap-3">
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={included} onChange={() => onSelected(included ? selected.filter((id) => id !== member.user_id) : [...selected, member.user_id])} className="size-5 accent-[#2547BD]" />
                <span className="flex-1"><span className="block text-title">{member.full_name}</span><span className="block text-body text-on-surface-variant">{member.relationship || "Family member"}</span></span>
              </label>
              {included && (
                <div className="grid grid-cols-3 gap-2">
                  {(["pending", "accepted", "declined"] as const).map((value) => (
                    <button key={value} type="button" onClick={() => onResponse(member.user_id, value)} className={`rounded-full px-2 py-2 text-label ${response === value ? (value === "declined" ? "bg-error-container text-on-error-container" : value === "accepted" ? "bg-success-container text-success" : "bg-primary-soft text-primary") : "bg-surface-container text-on-surface-variant"}`}>
                      {value === "pending" ? "Pending" : value === "accepted" ? "Accept" : "Decline"}
                    </button>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
        <Button full size="lg" onClick={onClose}>Save participants</Button>
      </div>
    </Sheet>
  );
}

export default function MeetingShield() {
  const { prefs, user } = useAuth();
  const toast = useToast();
  const support = meetingSupport();
  const fam = useAsync(() => backend.family.get(), []);
  const [phase, setPhase] = useState<Phase>("idle");
  const [consent, setConsent] = useState(false);
  const [title, setTitle] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [peak, setPeak] = useState<AnalysisResult | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [log, setLog] = useState<LogLine[]>([]);
  const [hasAudio, setHasAudio] = useState(true);
  const [analysing, setAnalysing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [checked, setChecked] = useState(0);
  const [pip, setPip] = useState<Window | null>(null);
  const [alerted, setAlerted] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const [participantSheet, setParticipantSheet] = useState(false);
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [participantResponses, setParticipantResponses] = useState<Record<string, "pending" | "accepted" | "declined">>({});

  const capture = useRef<MeetingCapture | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const startedAt = useRef(0);
  const ctx = useRef({ notes: "", score: 0, priorEvidence: false, transcript: [] as string[] });
  const queue = useRef<{ inFlight: boolean; pending: { blob: Blob; seq: number } | null; running: boolean }>({ inFlight: false, pending: null, running: false });
  const warnedHigh = useRef(false);

  const addLog = (text: string, tone: LogLine["tone"] = "info") =>
    setLog((l) => [{ at: Date.now() - startedAt.current, text, tone }, ...l].slice(0, 30));

  const process = async (blob: Blob, seq: number) => {
    const q = queue.current;
    q.inFlight = true;
    setAnalysing(true);
    try {
      const { result: r } = await backend.live.analyzeSegment(blob, { seq, notes: ctx.current.notes, score: ctx.current.score, priorEvidence: ctx.current.priorEvidence });
      if (!q.running) return;
      const at = Date.now() - startedAt.current;
      ctx.current.notes = r.running_summary ?? ctx.current.notes;
      ctx.current.score = r.risk_score;
      if (r.transcript) ctx.current.transcript.push(r.transcript);
      const fresh: Finding[] = [
        ...r.indicators.map((i) => ({ ...i, at, kind: "tactic" as const })),
        ...r.manipulation_indicators.map((i) => ({ ...i, at, kind: "manipulation" as const })),
      ];
      if (fresh.some((f) => f.evidence)) ctx.current.priorEvidence = true;
      setFindings((f) => [...fresh, ...f]);
      setResult(r);
      setPeak((p) => (!p || r.risk_score >= p.risk_score ? r : p));
      setChecked((c) => c + 1);
      if (r.risk_level === "high" && !warnedHigh.current) {
        warnedHigh.current = true;
        navigator.vibrate?.(300);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("FamilyShield: this call looks like a scam", { body: r.summary, tag: "fs-meeting", requireInteraction: true });
        }
      }
    } catch (e) {
      if (!q.running) return;
      const msg = e instanceof Error ? e.message : "This part could not be checked.";
      addLog(`Part ${seq} not checked: ${msg}`, "warning");
    } finally {
      q.inFlight = false;
      setAnalysing(false);
      const next = q.pending;
      q.pending = null;
      if (next && q.running) void process(next.blob, next.seq);
    }
  };

  const onSegment = (blob: Blob, seq: number) => {
    const q = queue.current;
    if (!q.running) return;
    if (q.inFlight) {
      // Always analyse the newest part; if the AI is slower than the meeting, older parts are skipped.
      if (q.pending) addLog(`Part ${q.pending.seq} skipped to keep up with the meeting.`);
      q.pending = { blob, seq };
    } else void process(blob, seq);
  };

  const start = async () => {
    setConsent(false);
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
    const c = new MeetingCapture({ onSegment: (b, n) => onSegmentRef.current(b, n), onEnded: () => void finishRef.current() });
    try {
      await c.start();
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      toast(name === "NotAllowedError" ? "Sharing was cancelled." : "Could not start sharing in this browser.", name === "NotAllowedError" ? "info" : "error");
      return;
    }
    capture.current = c;
    ctx.current = { notes: "", score: 0, priorEvidence: false, transcript: [] };
    queue.current = { inFlight: false, pending: null, running: true };
    warnedHigh.current = false;
    startedAt.current = Date.now();
    setResult(null); setPeak(null); setFindings([]); setLog([]); setChecked(0); setAlerted(false); setSavedId(null); setElapsed(0);
    setHasAudio(c.hasAudio);
    setPhase("running");
    if (videoRef.current) videoRef.current.srcObject = c.stream;
    if (!c.hasAudio) addLog("No audio is being shared, so only the picture is checked. Share a browser tab with “Also share tab audio” on.", "warning");
  };

  // Wire the preview after the running view renders
  useEffect(() => {
    if (phase === "running" && videoRef.current && capture.current?.stream) videoRef.current.srcObject = capture.current.stream;
  }, [phase]);

  useEffect(() => {
    if (phase !== "running") return;
    const t = window.setInterval(() => {
      const ms = Date.now() - startedAt.current;
      setElapsed(ms);
      if (ms > MAX_SESSION_MS) capture.current?.stop();
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  useEffect(() => () => { queue.current.running = false; capture.current?.stop(); }, []);

  const finishing = useRef(false);
  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    queue.current.running = false;
    pip?.close();
    setPip(null);
    setPhase("saving");
    const all = findings;
    try {
      if (peak) {
        const best = peak;
        const dedupe = (list: Finding[]) => [...new Map(list.map((i) => [i.label.toLowerCase(), i])).values()]
          .map(({ label, category, evidence, severity }) => ({ label, category, evidence, severity }));
        const summaryResult: AnalysisResult = {
          ...best,
          indicators: dedupe(all.filter((f) => f.kind === "tactic")),
          manipulation_indicators: dedupe(all.filter((f) => f.kind === "manipulation")),
          transcript: prefs?.store_scan_excerpts === false ? null : ctx.current.transcript.join("\n").slice(0, 8000) || null,
        };
        const name = title.trim() || `Meeting on ${new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`;
        const row = await backend.live.saveMeeting({ title: name, result: summaryResult });
        setSavedId(row?.id ?? null);
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not save the meeting summary", "error");
    } finally {
      setPhase("done");
      finishing.current = false;
    }
  };

  // The capture object outlives renders: always route its callbacks to the latest handlers.
  const finishRef = useRef(finish);
  const onSegmentRef = useRef(onSegment);
  useLayoutEffect(() => {
    finishRef.current = finish;
    onSegmentRef.current = onSegment;
  });

  const openPip = async () => {
    if (!window.documentPictureInPicture) return;
    const w = await window.documentPictureInPicture.requestWindow({ width: 340, height: 250 });
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => w.document.head.appendChild(n.cloneNode(true)));
    w.document.body.style.margin = "0";
    w.addEventListener("pagehide", () => setPip(null));
    setPip(w);
  };

  const alertFamily = async () => {
    const r = peak ?? result;
    if (!r) return;
    if (prefs?.share_high_risk_with_family === false) {
      toast("Sharing with family is turned off in Settings → Privacy.", "info");
      return;
    }
    try {
      const n = await backend.family.notify({ kind: "scam_warning", severity: "high", title: "I may be on a scam video call right now", body: `FamilyShield flagged my meeting: ${r.summary}` });
      setAlerted(true);
      toast(n > 0 ? `Alert sent to ${n} family member${n > 1 ? "s" : ""}` : "You have no family members to alert yet.", n > 0 ? "success" : "info");
      void refreshUnreadAlerts();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not alert family", "error");
    }
  };

  const shown = result ?? peak;

  // Restore participant choices from local storage
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("fs.meeting.participants") ?? "null") as { ids?: string[]; responses?: Record<string, "pending" | "accepted" | "declined"> } | null;
      if (saved?.ids) setParticipantIds(saved.ids);
      if (saved?.responses) setParticipantResponses(saved.responses);
    } catch { /* Ignore invalid local preferences. */ }
  }, []);

  // Persist participant choices to local storage
  useEffect(() => {
    localStorage.setItem("fs.meeting.participants", JSON.stringify({ ids: participantIds, responses: participantResponses }));
  }, [participantIds, participantResponses]);

  if (!support.ok) {
    return (
      <Page>
        <PageHeader title="Meeting Shield" subtitle="Live scam check for Google Meet, Zoom and Webex." back />
        <Card className="flex flex-col gap-3">
          <div className="flex gap-3"><Laptop className="mt-0.5 size-5 shrink-0 text-primary" />
            <p className="text-body text-on-surface-variant">
              {support.reason === "browser" ?
                "This browser can't share a meeting for analysis. Please use Chrome or Microsoft Edge on a computer." :
                <>Meeting Shield works on a <strong className="text-on-surface">computer</strong>, in Chrome or Edge. Open <strong className="text-on-surface">familyshieldai.netlify.app</strong> on your PC, sign in, and choose Meeting Shield.</>}
            </p></div>
          <div className="flex gap-3"><Info className="mt-0.5 size-5 shrink-0 text-warning" />
            <p className="text-body text-on-surface-variant">Phones don't let apps listen to calls or other apps. On a video call on your phone, use the checklist in <Link to="/learn" className="font-semibold text-primary">Safety guides</Link>, and check any recording afterwards with the <Link to="/deepfake" className="font-semibold text-primary">Deepfake Detector</Link>.</p></div>
        </Card>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title="Meeting Shield" subtitle="Live scam check for Google Meet, Zoom and Webex." back />

      {phase === "idle" && (
        <>
          <Card className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-primary-soft text-primary"><MonitorPlay className="size-6" /></span>
              <div>
                <p className="text-title-lg">Check a meeting while it happens</p>
                <p className="text-body text-on-surface-variant">Someone on a video call says they're police, CBI, a bank or a relative in trouble? Share the meeting with FamilyShield and get a live risk check with the evidence behind it.</p>
              </div>
            </div>
            <Input label="Meeting name (optional)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Call from “Mumbai Police”" />
            <div className="flex items-center gap-3 rounded-md bg-surface-low p-3">
              <Users className="size-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-title">Participants</p>
                <p className="truncate text-body text-on-surface-variant">{participantIds.length ? `${participantIds.length} selected · ${participantIds.filter((id) => participantResponses[id] === "accepted").length} accepted` : "No family participants selected"}</p>
              </div>
              <Button size="sm" variant="tonal" onClick={() => setParticipantSheet(true)}>Edit</Button>
            </div>
            <Button full size="lg" icon={<MonitorUp className="size-5" />} onClick={() => setConsent(true)}>Start Meeting Shield</Button>
          </Card>
          <SectionHeader title="How to share" />
          <Card className="flex flex-col gap-3 text-body text-on-surface-variant">
            <p><strong className="text-on-surface">Google Meet, Zoom or Webex in the browser:</strong> choose the <em>Chrome tab</em> with the meeting and keep “Also share tab audio” on.</p>
            <p><strong className="text-on-surface">Zoom or Webex desktop app (Windows):</strong> choose <em>Entire screen</em> and switch on “Also share system audio”.</p>
            <p><strong className="text-on-surface">Mac desktop apps:</strong> sharing a window works, but macOS doesn't let the browser capture app audio, so only the picture is checked.</p>
          </Card>
        </>
      )}

      {phase === "running" && (
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col items-center p-5 text-center" style={{ background: `linear-gradient(180deg, ${RISK_META[shown?.risk_level ?? "uncertain"].soft}66, #fff 60%)` }}>
            <div className="mb-3 flex w-full items-center justify-between">
              <Badge tone="error" icon={<span className="size-2 rounded-full bg-error" />}>Live · {fmt(elapsed)}</Badge>
              <span className="text-label text-on-surface-variant">{checked} part{checked === 1 ? "" : "s"} checked{analysing ? " · checking…" : ""}</span>
            </div>
            {shown ? <RiskMeter level={shown.risk_level} score={shown.risk_score} size={120} /> : <div className="flex size-[120px] items-center justify-center rounded-full bg-surface-container text-label text-on-surface-variant">Listening…</div>}
            <p className="mt-3 text-title-lg" style={{ color: RISK_META[shown?.risk_level ?? "uncertain"].color }}>{shown ? RISK_META[shown.risk_level].label : "First check in a few seconds"}</p>
            <p className="mt-1 text-body-lg">{shown?.summary ?? "Keep talking as normal. FamilyShield checks the meeting every 20 seconds."}</p>
            {shown && shown.recommended_actions.length > 0 && (
              <ul className="mt-3 w-full space-y-1.5 text-left">
                {shown.recommended_actions.slice(0, 3).map((a) => <li key={a} className="rounded-md bg-surface-bright px-3 py-2 text-body shadow-card">{a}</li>)}
              </ul>
            )}
            {shown?.risk_level === "high" && (
              <Button variant="danger" className="mt-4" icon={<Users className="size-4" />} disabled={alerted} onClick={() => void alertFamily()}>{alerted ? "Family alerted" : "Alert my family"}</Button>
            )}
          </Card>

          {!hasAudio && <InlineNotice tone="warning" icon={<VolumeX className="size-4" />}>No audio is being shared, so only the picture is checked. Stop and share the meeting tab with “Also share tab audio” on.</InlineNotice>}

          <div className="grid grid-cols-2 gap-3">
            {window.documentPictureInPicture ? (
              <Button variant="tonal" icon={<PictureInPicture2 className="size-4" />} onClick={() => void openPip()} disabled={Boolean(pip)}>{pip ? "Monitor open" : "Floating monitor"}</Button>
            ) : <span />}
            <Button variant="secondary" icon={<Square className="size-4" />} onClick={() => capture.current?.stop()}>Stop & save</Button>
          </div>
          <p className="-mt-1 text-label text-on-surface-variant">The floating monitor stays on top of your meeting so you see warnings without switching tabs.</p>

          <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-inverse-surface object-contain" aria-label="Preview of the shared meeting" />

          <SectionHeader title="What FamilyShield noticed" />
          {findings.length === 0 ? (
            <Card className="flex items-center gap-3 text-on-surface-variant"><ShieldCheck className="size-5 text-success" /> Nothing suspicious so far.</Card>
          ) : (
            <ul className="flex flex-col gap-2">
              {findings.map((f, i) => (
                <li key={`${f.label}-${i}`} className="rounded-lg bg-surface-bright p-4 shadow-card">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-title">{f.label}</p>
                    <span className="shrink-0 font-mono text-label text-on-surface-variant">{fmt(f.at)}</span>
                  </div>
                  {f.kind === "manipulation" && <Badge tone="warning" className="mt-1">Possible fake video or voice</Badge>}
                  {f.evidence && <p className="mt-2 flex gap-2 text-body italic text-on-surface-variant"><Quote className="mt-0.5 size-3.5 shrink-0" />{f.evidence}</p>}
                </li>
              ))}
            </ul>
          )}
          {log.length > 0 && (
            <details className="rounded-lg bg-surface-low px-4 py-3 text-body text-on-surface-variant">
              <summary className="cursor-pointer text-label-lg">Status messages ({log.length})</summary>
              <ul className="mt-2 space-y-1">{log.map((l, i) => <li key={i} className={l.tone === "warning" ? "text-warning" : ""}>{fmt(l.at)} · {l.text}</li>)}</ul>
            </details>
          )}
        </div>
      )}

      {phase === "saving" && <Card className="text-center text-body text-on-surface-variant">Saving the meeting summary…</Card>}

      {phase === "done" && (
        <Card className="flex flex-col items-center gap-3 text-center">
          {peak ? (
            <>
              <RiskMeter level={peak.risk_level} score={peak.risk_score} size={110} />
              <p className="text-title-lg">Meeting ended · {RISK_META[peak.risk_level].label}</p>
              <p className="text-body text-on-surface-variant">{peak.summary}</p>
              {savedId && <Link to={`/history/${savedId}`} className="text-label-lg text-primary"><ScrollText className="mr-1 inline size-4" />Open the full summary</Link>}
            </>
          ) : (
            <p className="text-body text-on-surface-variant"><AlertTriangle className="mr-1 inline size-4 text-warning" />The meeting ended before any part could be checked, so nothing was saved.</p>
          )}
          <Button variant="tonal" onClick={() => setPhase("idle")}>Check another meeting</Button>
        </Card>
      )}

      {pip && createPortal(
        <MiniStatus result={shown} elapsed={elapsed} analysing={analysing} alerted={alerted} onAlert={() => void alertFamily()} />,
        pip.document.body,
      ) as ReactNode}

      <ConsentSheet open={consent} onClose={() => setConsent(false)} onAccept={() => void start()} />
      <ParticipantsSheet
        open={participantSheet}
        onClose={() => setParticipantSheet(false)}
        members={(fam.data?.members ?? []).filter((member) => member.user_id !== user?.id)}
        selected={participantIds}
        onSelected={setParticipantIds}
        responses={participantResponses}
        onResponse={(id, response) => setParticipantResponses((current) => ({ ...current, [id]: response }))}
      />
    </Page>
  );
}
