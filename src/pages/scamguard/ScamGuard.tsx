import { useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardPaste, Eraser, Link2, ListChecks, MessageSquareWarning, RotateCcw, Sparkles, SearchCheck, WifiOff } from "lucide-react";
import { takeSharedText } from "../../lib/shareInbox";
import type { MessageSource } from "../../services/backend";
import { cn } from "../../lib/cn";
import { backend, BackendError } from "../../services";
import { useAsync, useOnline } from "../../hooks/useAsync";
import { useHighRiskFollowUp } from "../../hooks/useHighRiskFollowUp";
import { useToast } from "../../hooks/useToast";
import { patternCheck, type PatternMatch } from "../../lib/patterns";
import { relativeTime } from "../../lib/format";
import type { AnalysisOutcome } from "../../types";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { AnalysisResultView } from "../../components/AnalysisResultView";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Segmented } from "../../components/ui/Toggle";
import { EmptyState, ErrorState, InlineNotice, ListSkeleton, Skeleton } from "../../components/ui/States";
import { ListGroup, ListRow } from "../../components/ui/ListRow";
import { RiskBadge } from "../../components/Risk";
import { MicButton, TranslatePanel } from "../../components/VoiceControls";
import { t as tr } from "../../i18n";

const MAX = 5000;
const sources = (): { value: MessageSource; label: string }[] => [
  { value: "sms", label: tr("sg.sms") }, { value: "whatsapp", label: tr("sg.whatsapp") }, { value: "email", label: tr("sg.email") },
  { value: "job", label: tr("sg.job") }, { value: "social", label: tr("sg.social") },
];
const firstLink = (t: string) => t.match(/https?:\/\/[^\s<>"')]+|\bwww\.[^\s<>"')]+/i)?.[0] ?? null;
const EXAMPLES = [
  { label: "Digital arrest", text: "This is Inspector Rajesh Kumar from Mumbai Cyber Crime, CBI. A parcel in your name with 5 passports and MDMA drugs was seized by customs. An FIR is registered and you are under digital arrest. Do not disconnect this video call or inform any family member. To verify your innocence transfer Rs 1,85,000 to the RBI secure account immediately. It will be refunded after verification." },
  { label: "KYC / link", text: "Dear customer your SBI YONO account will be BLOCKED today. Update PAN KYC immediately at http://sbi-kyc-update.xyz/login else account suspended. Share OTP with our executive for verification." },
  { label: "Genuine", text: "Hi Maa, reached office safely. Traffic was bad today. Will call you in the evening after my meeting. Don't forget to take your medicine!" },
];

function OfflineCheck({ matches }: { matches: PatternMatch[] }) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <SearchCheck className="size-5 text-primary" />
        <h2 className="flex-1 text-title-lg">Offline pattern check</h2>
      </div>
      <InlineNotice tone="info">This is a simple keyword check, <strong>not AI</strong>, and gives no risk score. Re-check with ScamGuard AI when you're online.</InlineNotice>
      {matches.length === 0 ? (
        <p className="mt-4 text-body-lg text-on-surface-variant">No common scam keywords were found. That doesn't mean the message is safe — if anything feels wrong, pause and ask family.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {matches.map((m) => (
            <li key={m.id} className="rounded-md bg-warning-container/60 p-4">
              <p className="text-title text-on-warning-container">{m.label}</p>
              <p className="mt-1 text-body italic text-on-surface-variant">“{m.evidence}”</p>
              <p className="mt-2 text-body">{m.advice}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function AnalysingState() {
  return (
    <Card className="flex flex-col items-center py-8 text-center" role="status" aria-live="polite">
      <span className="relative mb-5 flex size-20 items-center justify-center">
        <span className="absolute inset-0 animate-pulse-ring rounded-full bg-primary-tint" />
        <span className="absolute inset-0 animate-pulse-ring rounded-full bg-secondary-container [animation-delay:1.2s]" />
        <span className="relative flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary"><Sparkles className="size-9" strokeWidth={1.5} /></span>
      </span>
      <p className="text-title-lg">ScamGuard AI is reading the message</p>
      <p className="mt-1 text-body text-on-surface-variant">Checking for impersonation, threats, payment demands and suspicious links…</p>
      <div className="mt-6 w-full space-y-2.5"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4" /><Skeleton className="h-4 w-5/6" /></div>
    </Card>
  );
}

function ScanHistory() {
  const { data, error, loading, reload } = useAsync(() => backend.scans.list(50).then((s) => s.filter((x) => x.scan_type === "message")), []);
  if (loading && !data) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data?.length) return <EmptyState icon={<MessageSquareWarning className="size-7" />} title="No message scans yet" body="Messages you check will appear here so you can review them later." />;
  return (
    <ListGroup>
      {data.map((s) => (
        <ListRow key={s.id} to={`/history/${s.id}`} title={s.input_excerpt || s.result.summary} subtitle={relativeTime(s.created_at)} trailing={<RiskBadge level={s.risk_level} />} chevron={false} />
      ))}
    </ListGroup>
  );
}

export default function ScamGuard() {
  const online = useOnline();
  const toast = useToast();
  const [tab, setTab] = useState<"check" | "history">("check");
  const [text, setText] = useState(() => takeSharedText() ?? "");
  const [source, setSource] = useState<MessageSource | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<AnalysisOutcome | null>(null);
  const [error, setError] = useState<BackendError | Error | null>(null);
  const [offline, setOffline] = useState<PatternMatch[] | null>(null);
  const followUp = useHighRiskFollowUp("message");
  const tooShort = text.trim().length < 8;

  const reset = () => {
    setOutcome(null);
    setOffline(null);
    setError(null);
  };

  const analyse = async () => {
    reset();
    if (!backend.aiAvailable || !online) {
      setOffline(patternCheck(text));
      return;
    }
    setBusy(true);
    try {
      const out = await backend.scans.analyzeMessage(text.trim(), source ?? undefined);
      setOutcome(out);
      await followUp.onResult(out);
      if (!out.saved) toast("Result shown but could not be saved to history.", "info");
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      setError(err);
      if (err instanceof BackendError && (err.code === "offline" || err.code === "ai_unavailable")) setOffline(patternCheck(text));
    } finally {
      setBusy(false);
    }
  };

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t.slice(0, MAX));
      else toast("Clipboard is empty", "info");
    } catch {
      toast("Long-press the box and choose Paste.", "info");
    }
  };

  const showInput = !outcome && !offline && !busy;

  return (
    <Page>
      <PageHeader title={tr("sg.title")} subtitle={tr("sg.subtitle")} back />
      <Segmented label="ScamGuard sections" value={tab} onChange={setTab} options={[{ value: "check", label: "Check message" }, { value: "history", label: "Scan history" }]} />
      <div className="mt-5">
        {tab === "history" ? <ScanHistory /> : (
          <div className="flex flex-col gap-4">
            {!backend.aiAvailable && (
              <InlineNotice tone="warning" icon={<Sparkles className="size-4" />}>AI analysis is off in demo mode. You'll get an offline keyword check instead — never a made-up AI result.</InlineNotice>
            )}
            {backend.aiAvailable && !online && (
              <InlineNotice tone="warning" icon={<WifiOff className="size-4" />}>You're offline. We'll run a basic keyword check now; re-check with AI when connected.</InlineNotice>
            )}

            {showInput && (
              <>
                <Card className="p-4">
                  <label htmlFor="msg" className="sr-only">Message to check</label>
                  <textarea id="msg" value={text} onChange={(e) => setText(e.target.value.slice(0, MAX))} rows={8}
                    placeholder={tr("sg.placeholder")} className="w-full resize-none bg-transparent text-body-lg outline-none placeholder:text-outline" />
                  <div className="mt-2 flex items-center gap-2 border-t border-surface-high pt-3">
                    <Button size="sm" variant="tonal" icon={<ClipboardPaste className="size-4" />} onClick={paste}>{tr("common.paste")}</Button>
                    <MicButton onText={(spoken) => setText((cur) => (cur ? `${cur}\n${spoken}` : spoken).slice(0, MAX))} />
                    {text && <Button size="sm" variant="ghost" icon={<Eraser className="size-4" />} onClick={() => setText("")}>{tr("common.clear")}</Button>}
                    <span className="ms-auto font-mono text-[12px] text-outline tabular">{text.length}/{MAX}</span>
                  </div>
                </Card>
                {text.trim().length >= 12 && <TranslatePanel text={text} />}
                <div>
                  <p className="mb-2 text-label text-on-surface-variant">{tr("sg.from")}</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Message source">
                    {sources().map((s) => (
                      <button key={s.value} role="radio" aria-checked={source === s.value} onClick={() => setSource(source === s.value ? null : s.value)}
                        className={cn("pressable h-9 rounded-full px-4 text-label-lg ring-1", source === s.value ? "bg-primary-container text-white ring-primary-container" : "bg-surface-bright text-on-surface-variant ring-outline-variant")}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-label text-on-surface-variant">{tr("sg.examples")}</p>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLES.map((ex) => (
                      <button key={ex.label} onClick={() => setText(ex.text)} className="pressable h-9 rounded-full bg-surface-bright px-4 text-label-lg text-primary ring-1 ring-outline-variant">{ex.label}</button>
                    ))}
                  </div>
                </div>
                <Button size="lg" full disabled={tooShort} onClick={analyse} icon={backend.aiAvailable && online ? <Sparkles className="size-5" /> : <ListChecks className="size-5" />}>
                  {backend.aiAvailable && online ? tr("sg.scan") : "Run offline check"}
                </Button>
                <p className="text-center text-label text-on-surface-variant">{tr("sg.never")}</p>
              </>
            )}

            {busy && <AnalysingState />}
            {error && <InlineNotice tone={error instanceof BackendError && error.code === "ai_unavailable" ? "warning" : "error"}>{error.message}</InlineNotice>}
            {offline && <OfflineCheck matches={offline} />}
            {outcome && <AnalysisResultView result={outcome.result} kind="message" onAlertFamily={followUp.alertFamily} alertingFamily={followUp.alerting} />}

            {(outcome || offline) && firstLink(text) && (
              <Link to={`/qr?q=${encodeURIComponent(firstLink(text)!)}`}>
                <Card className="pressable flex items-center gap-3">
                  <Link2 className="size-5 shrink-0 text-primary" />
                  <span className="flex-1 text-body"><strong>This message has a link.</strong> Check the website's age, look-alike names and reports.</span>
                </Card>
              </Link>
            )}

            {(outcome || offline || (error && !busy)) && (
              <div className="flex gap-3">
                <Button variant="secondary" full icon={<RotateCcw className="size-4" />} onClick={() => { reset(); setText(""); }}>{tr("common.checkAnother")}</Button>
                {error && !offline && <Button full onClick={analyse}>{tr("common.tryAgain")}</Button>}
                {outcome?.scan && <Link to={`/history/${outcome.scan.id}`} className="flex-1"><Button variant="tonal" full>{tr("common.openReport")}</Button></Link>}
              </div>
            )}
          </div>
        )}
      </div>
    </Page>
  );
}
