import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  BellOff, Globe, Headset, Info, Search, PhoneIncoming, PhoneOff, RefreshCw, Settings2, ShieldCheck, ShieldAlert, Trash2, Users, VolumeX,
} from "lucide-react";
import { backend } from "../../services";
import { useAsync } from "../../hooks/useAsync";
import { useToast } from "../../hooks/useToast";
import { CallShield as Native, callShieldAvailable, syncScamNumbers, type CallShieldStatus, type FlaggedCall } from "../../lib/callShield";
import { enablePush } from "../../lib/push";
import { SCAM_CATEGORIES, categoryLabel, prettyNumber, toE164 } from "../../lib/phone";
import { relativeTime } from "../../lib/format";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, SectionHeader } from "../../components/ui/Card";
import { Input, Select, TextArea } from "../../components/ui/Field";
import { ListGroup, ListRow, IconTile } from "../../components/ui/ListRow";
import { Sheet } from "../../components/ui/Sheet";
import { Toggle } from "../../components/ui/Toggle";
import { EmptyState, InlineNotice, ListSkeleton } from "../../components/ui/States";

const VERDICT: Record<FlaggedCall["verdict"], { label: string; tone: "error" | "warning" }> = {
  family_reported: { label: "Reported by family", tone: "error" },
  reported: { label: "Reported by users", tone: "error" },
  international: { label: "International", tone: "warning" },
};

function ReportSheet({ open, onClose, initial, onDone }: { open: boolean; onClose: () => void; initial: string; onDone: () => void }) {
  const toast = useToast();
  const [number, setNumber] = useState(initial);
  const [category, setCategory] = useState("digital_arrest");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const e164 = toE164(number);
  return (
    <Sheet open={open} onClose={onClose} title="Report a scam number">
      <form className="flex flex-col gap-4 pb-2" onSubmit={async (e) => {
        e.preventDefault();
        setTouched(true);
        if (!e164) return;
        setBusy(true);
        try {
          await backend.calls.report(e164, category, note.trim());
          toast("Number reported. Your family will be warned if it calls them.");
          void syncScamNumbers().catch(() => undefined);
          onDone();
          onClose();
        } catch (err) {
          toast(err instanceof Error ? err.message : "Could not report", "error");
        } finally {
          setBusy(false);
        }
      }}>
        <Input label="Phone number" type="tel" inputMode="tel" autoComplete="off" value={number} onChange={(e) => setNumber(e.target.value)}
          error={touched && !e164 ? "Enter a full mobile number, e.g. 98765 43210 or +92 300 1234567." : null}
          hint={e164 ? `Will be reported as ${prettyNumber(e164)}` : "Indian numbers can be typed without +91."} />
        <Select label="What kind of scam?" value={category} onChange={(e) => setCategory(e.target.value)}>
          {SCAM_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
        <TextArea label="Note for yourself (optional)" rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)}
          hint="Only you can see this note." />
        <InlineNotice tone="info" icon={<Info className="size-4" />}>
          Your family's phones will warn them if this number calls. Other users are warned only once 3 different people report the same number, and nobody sees who reported it.
        </InlineNotice>
        <Button type="submit" full size="lg" loading={busy} icon={<ShieldAlert className="size-5" />}>Report number</Button>
      </form>
    </Sheet>
  );
}

/** Fake customer-care numbers: hands the number to Link & QR Check (rules + community reports + AI). */
function NumberCheck() {
  const navigate = useNavigate();
  const [n, setN] = useState("");
  return (
    <Card>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (n.trim()) navigate(`/qr?q=${encodeURIComponent(n.trim())}`); }}>
        <p className="flex gap-3 text-body text-on-surface-variant"><Headset className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
          <span><strong className="text-on-surface">Found a “customer care” number online?</strong> Fake helpline numbers in search results and social media are a common trap. Check it before you call.</span></p>
        <div className="flex gap-2">
          <input value={n} onChange={(e) => setN(e.target.value)} type="tel" inputMode="tel" aria-label="Phone number to check" placeholder="e.g. 1800 123 4567"
            className="h-12 min-w-0 flex-1 rounded-md bg-surface-low px-4 font-mono text-body-lg outline-none ring-1 ring-outline-variant focus:ring-2 focus:ring-royal" />
          <Button type="submit" icon={<Search className="size-4" />} disabled={!n.trim()}>Check</Button>
        </div>
      </form>
    </Card>
  );
}

export default function CallShieldPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<CallShieldStatus | null>(null);
  const [flagged, setFlagged] = useState<FlaggedCall[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [report, setReport] = useState<string | null>(params.get("report"));
  const reports = useAsync(() => backend.calls.myReports(), []);

  const refresh = async () => {
    if (!callShieldAvailable) return;
    setStatus(await Native.getStatus());
    setFlagged((await Native.getFlaggedCalls()).calls);
  };

  useEffect(() => {
    if (!callShieldAvailable) return;
    void (async () => {
      await refresh().catch(() => undefined);
      setSyncing(true);
      try { setStatus(await syncScamNumbers()); } catch { /* the "updated" time shows staleness */ } finally { setSyncing(false); }
    })();
    // Re-check when the user comes back from Android settings
    const onVis = () => { if (document.visibilityState === "visible") void refresh().catch(() => undefined); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const turnOn = async () => {
    try {
      const s = await Native.requestEnable();
      setStatus(s);
      if (s.enabled && !s.notificationsEnabled) await enablePush();
      if (s.enabled) {
        toast("Call Shield is on");
        setStatus(await syncScamNumbers());
      } else toast("Call Shield was not turned on. You can try again any time.", "info");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not turn on Call Shield", "error");
    }
  };

  const setOpt = async (o: { warnInternational?: boolean; silenceFamilyReported?: boolean }) => setStatus(await Native.setOptions(o));

  return (
    <Page>
      <PageHeader title="Call Shield" subtitle="Warns you while a reported scam number is calling." back />

      {!callShieldAvailable ? (
        <Card className="flex gap-3">
          <PhoneIncoming className="mt-0.5 size-5 shrink-0 text-primary" />
          <p className="text-body text-on-surface-variant">
            {backend.mode === "demo" ? "Call Shield needs the FamilyShield cloud, so it is off in demo mode." :
              "Call warnings work in the FamilyShield Android app (Android 10 or newer). Here you can still report scam numbers so your family's phones warn them."}
          </p>
        </Card>
      ) : !status ? <ListSkeleton rows={2} /> : !status.supported ? (
        <InlineNotice tone="warning" icon={<Info className="size-4" />}>Call Shield needs Android 10 or newer. You can still report numbers to protect your family.</InlineNotice>
      ) : (
        <Card className="flex flex-col gap-4" style={status.enabled ? { background: "linear-gradient(180deg,#CCFBF166,#fff 60%)" } : undefined}>
          <div className="flex items-start gap-3">
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-[16px] ${status.enabled ? "bg-success-container text-success" : "bg-surface-container text-on-surface-variant"}`}>
              {status.enabled ? <ShieldCheck className="size-6" /> : <PhoneOff className="size-6" />}
            </span>
            <div className="flex-1">
              <p className="text-title-lg">{status.enabled ? "Call Shield is on" : "Call Shield is off"}</p>
              <p className="text-body text-on-surface-variant">
                {status.enabled
                  ? `Checking unknown callers against ${status.listSize.toLocaleString("en-IN")} reported numbers${status.listUpdatedAt ? `, updated ${relativeTime(new Date(status.listUpdatedAt).toISOString())}` : ""}.`
                  : "Android will ask to make FamilyShield your “Caller ID & spam” app. You can switch back any time."}
              </p>
            </div>
          </div>
          {status.enabled && !status.notificationsEnabled && (
            <InlineNotice tone="warning" icon={<BellOff className="size-4" />}>
              Notifications are off, so warnings can't appear.{" "}
              <button className="font-semibold underline" onClick={() => void enablePush().then(refresh)}>Turn them on</button>
            </InlineNotice>
          )}
          {status.enabled ? (
            <div className="flex gap-2">
              <Button variant="tonal" size="sm" loading={syncing} icon={<RefreshCw className="size-4" />} onClick={async () => {
                setSyncing(true);
                try {
                  setStatus(await syncScamNumbers());
                  toast("Scam number list updated");
                } catch (e) {
                  toast(e instanceof Error ? e.message : "Update failed", "error");
                } finally {
                  setSyncing(false);
                }
              }}>Update list</Button>
              <Button variant="ghost" size="sm" icon={<Settings2 className="size-4" />} onClick={() => void Native.openSettings()}>Android settings</Button>
            </div>
          ) : (
            <Button full size="lg" icon={<ShieldCheck className="size-5" />} onClick={() => void turnOn()}>Turn on Call Shield</Button>
          )}
        </Card>
      )}

      {callShieldAvailable && status?.enabled && (
        <Card className="mt-4 px-4 py-1">
          <Toggle icon={<Globe className="size-5" />} label="Warn about international calls"
            description="Officials and banks in India don't call from foreign numbers." checked={status.warnInternational}
            onChange={(v) => void setOpt({ warnInternational: v })} />
          <Toggle icon={<VolumeX className="size-5" />} label="Silence numbers my family reported"
            description="The call still comes in, just without ringing. Off by default." checked={status.silenceFamilyReported}
            onChange={(v) => void setOpt({ silenceFamilyReported: v })} />
        </Card>
      )}

      {callShieldAvailable && status?.enabled && (
        <>
          <SectionHeader title="Flagged on this phone" action={flagged.length > 0 ? (
            <button className="text-label-lg text-primary" onClick={async () => { await Native.clearFlaggedCalls(); setFlagged([]); }}>Clear</button>
          ) : undefined} />
          {flagged.length === 0 ? (
            <Card className="flex items-center gap-3 text-on-surface-variant"><ShieldCheck className="size-5 text-success" /> No warnings yet. This list stays on this phone.</Card>
          ) : (
            <ListGroup>
              {flagged.map((c) => (
                <ListRow key={`${c.number}-${c.at}`} onClick={() => setReport(c.number)}
                  leading={<IconTile tone={VERDICT[c.verdict].tone}><PhoneIncoming className="size-5" /></IconTile>}
                  title={<span className="font-mono">{prettyNumber(c.number)}</span>}
                  subtitle={`${VERDICT[c.verdict].label}${c.category ? ` · ${categoryLabel(c.category)}` : ""} · ${relativeTime(new Date(c.at).toISOString())}`}
                  trailing={<Badge tone="primary">Report</Badge>} />
              ))}
            </ListGroup>
          )}
        </>
      )}

      <SectionHeader title="Check a number" />
      <NumberCheck />

      <SectionHeader title="Numbers you reported" action={<button className="text-label-lg text-primary" onClick={() => setReport("")}>Report a number</button>} />
      {reports.loading && !reports.data ? <ListSkeleton rows={2} /> : (reports.data ?? []).length === 0 ? (
        <EmptyState icon={<ShieldAlert className="size-7" />} title="No reports yet"
          body="Got a call or SMS from a scammer? Report the number so your family is warned if it calls them."
          action={<Button onClick={() => setReport("")} icon={<ShieldAlert className="size-4" />}>Report a number</Button>} />
      ) : (
        <ListGroup>
          {reports.data!.map((r) => (
            <ListRow key={r.id} chevron={false}
              leading={<IconTile tone="error"><ShieldAlert className="size-5" /></IconTile>}
              title={<span className="font-mono">{prettyNumber(r.number_e164)}</span>}
              subtitle={`${categoryLabel(r.category)} · ${relativeTime(r.created_at)}${r.note ? ` · ${r.note}` : ""}`}
              trailing={<button aria-label="Withdraw report" className="pressable flex size-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
                onClick={async () => {
                  if (!confirm("Withdraw this report?")) return;
                  try {
                    await backend.calls.removeReport(r.id);
                    void reports.reload();
                    void syncScamNumbers().catch(() => undefined);
                  } catch (e) {
                    toast(e instanceof Error ? e.message : "Failed", "error");
                  }
                }}><Trash2 className="size-4" /></button>} />
          ))}
        </ListGroup>
      )}

      <Card className="mt-6 flex flex-col gap-3">
        <div className="flex gap-3"><Users className="mt-0.5 size-5 shrink-0 text-teal" /><p className="text-body text-on-surface-variant"><strong className="text-on-surface">How it works.</strong> Numbers your family reports, or that at least 3 FamilyShield users report, are saved to your phone in a scrambled (hashed) form. When an unknown number calls, your phone checks it against that list itself.</p></div>
        <div className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" /><p className="text-body text-on-surface-variant"><strong className="text-on-surface">Private by design.</strong> FamilyShield never sees who calls you, can't hear your calls, and doesn't read your contacts or call log. Saved contacts are never checked.</p></div>
        <div className="flex gap-3"><Info className="mt-0.5 size-5 shrink-0 text-warning" /><p className="text-body text-on-surface-variant">No warning doesn't mean a call is safe: new scam numbers appear every day. Real police never “arrest” anyone over a video call.</p></div>
      </Card>

      <ReportSheet key={report ?? "closed"} open={report !== null} initial={report ?? ""}
        onClose={() => { setReport(null); if (params.has("report")) setParams({}, { replace: true }); }}
        onDone={() => void reports.reload()} />
    </Page>
  );
}
