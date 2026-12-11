import { Fragment, useCallback, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Camera, ClipboardPaste, Flag, ImageUp, Info, Link2, RotateCcw, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { AnalysisResultView } from "../../components/AnalysisResultView";
import { QrScanner, decodeQrFromFile } from "../../components/QrScanner";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, Select, TextArea } from "../../components/ui/Field";
import { Sheet } from "../../components/ui/Sheet";
import { InlineNotice } from "../../components/ui/States";
import { backend } from "../../services";
import { useHighRiskFollowUp } from "../../hooks/useHighRiskFollowUp";
import { useToast } from "../../hooks/useToast";
import { SCAM_CATEGORIES } from "../../lib/phone";
import { takeSharedText } from "../../lib/shareInbox";
import { getLanguage, t as tr } from "../../i18n";
import { TranslatePanel } from "../../components/VoiceControls";
import type { LinkCheck as Check, LinkOutcome, LinkSource } from "../../types";

const ENTITY_CATEGORIES = [...SCAM_CATEGORIES.slice(0, -1), { value: "shopping", label: "Fake shop or delivery site" }, SCAM_CATEGORIES[SCAM_CATEGORIES.length - 1]];

const KIND_LABEL: Record<Check["kind"], string> = {
  url: "Website link", upi_payment: "UPI payment request", upi_id: "UPI ID", phone: "Phone number", email: "E-mail address", text: "Text",
};

const EXAMPLES = [
  { label: "Look-alike bank link", value: "https://sbi-kyc-update.top/login" },
  { label: "“Refund” UPI ID", value: "rbi.refund.desk@paytm" },
  { label: "Customer care number", value: "1800 180 1234" },
];

function ReportSheet({ check, open, onClose }: { check: Check; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [category, setCategory] = useState("digital_arrest");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const target = check.upiId ? { kind: "upi" as const, value: check.upiId, noun: "UPI ID" }
    : check.phone ? { kind: "phone" as const, value: check.phone, noun: "number" }
    : check.domain && check.kind === "url" ? { kind: "domain" as const, value: check.domain, noun: "website" } : null;
  if (!target) return null;
  return (
    <Sheet open={open} onClose={onClose} title={`Report this ${target.noun}`}>
      <form className="flex flex-col gap-4 pb-2" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          if (target.kind === "phone") await backend.calls.report(target.value, category, note.trim());
          else await backend.entities.report(target.kind, target.value, category, note.trim());
          toast(`Reported. Your family will see a warning if they check this ${target.noun}.`);
          onClose();
        } catch (err) {
          toast(err instanceof Error ? err.message : "Could not report", "error");
        } finally {
          setBusy(false);
        }
      }}>
        <Input label={target.noun[0].toUpperCase() + target.noun.slice(1)} value={target.value} readOnly />
        <Select label="What kind of scam?" value={category} onChange={(e) => setCategory(e.target.value)}>
          {(target.kind === "phone" ? SCAM_CATEGORIES : ENTITY_CATEGORIES).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
        <TextArea label="Note for yourself (optional)" rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} hint="Only you can see this note." />
        <InlineNotice tone="info" icon={<Info className="size-4" />}>
          Your family sees a warning when they check this {target.noun}. Others see how many different people reported it, never who.
        </InlineNotice>
        <Button type="submit" full size="lg" loading={busy} icon={<Flag className="size-5" />}>Send report</Button>
      </form>
    </Sheet>
  );
}

export default function LinkCheck() {
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [text, setText] = useState(() => takeSharedText() ?? params.get("q") ?? "");
  const [source, setSource] = useState<LinkSource>("paste");
  const [scanning, setScanning] = useState(params.get("scan") === "1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<LinkOutcome | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const followUp = useHighRiskFollowUp("link");

  const run = async (value: string, src: LinkSource) => {
    const v = value.trim();
    if (v.length < 3) { setError("Paste a link, UPI ID, phone number or e-mail address."); return; }
    setBusy(true);
    setError(null);
    setOutcome(null);
    try {
      const out = await backend.scans.checkLink(v, src);
      setOutcome(out);
      await followUp.onResult(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const onQr = useCallback((data: string) => {
    setScanning(false);
    setText(data);
    setSource("qr");
    void run(data, "qr");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onImage = async (f: File | undefined) => {
    if (!f) return;
    const data = await decodeQrFromFile(f);
    if (fileRef.current) fileRef.current.value = "";
    if (!data) { toast("No QR code could be read in that picture. Try a sharper, closer photo.", "error"); return; }
    onQr(data);
  };

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) { setText(t); setSource("paste"); }
      else toast("The clipboard is empty.", "info");
    } catch {
      toast("Paste with a long press in the box instead.", "info");
    }
  };

  const reset = () => { setOutcome(null); setText(""); setError(null); setSource("paste"); };
  const c = outcome?.check;
  const payFacts = c?.kind === "upi_payment" ? Object.fromEntries(c.facts.map((f) => [f.label, f.value])) : null;
  const canReport = c && (c.upiId || c.phone || (c.kind === "url" && c.domain));

  return (
    <Page>
      <PageHeader title={tr("link.title")} subtitle={tr("link.subtitle")} back />

      {!outcome && (
        <div className="flex flex-col gap-4">
          {scanning ? <QrScanner onResult={onQr} onClose={() => setScanning(false)} /> : (
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setScanning(true)} className="glass pressable flex flex-col items-center gap-2 rounded-lg px-3 py-5 text-center" data-liquid="panel">
                <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary"><Camera className="size-6" strokeWidth={1.75} /></span>
                <span className="text-title">{tr("link.scan")}</span>
                <span className="text-label text-on-surface-variant">{tr("link.camera")}</span>
              </button>
              <button onClick={() => fileRef.current?.click()} className="glass pressable flex flex-col items-center gap-2 rounded-lg px-3 py-5 text-center" data-liquid="panel">
                <span className="flex size-12 items-center justify-center rounded-full bg-secondary-soft text-secondary"><ImageUp className="size-6" strokeWidth={1.75} /></span>
                <span className="text-title">{tr("link.fromPhoto")}</span>
                <span className="text-label text-on-surface-variant">{tr("link.screenshot")}</span>
              </button>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onImage(e.target.files?.[0])} />

          <Card>
            <form onSubmit={(e) => { e.preventDefault(); void run(text, source); }} className="flex flex-col gap-3">
              <TextArea label={tr("link.paste")} rows={3} maxLength={2000} value={text}
                onChange={(e) => { setText(e.target.value); setSource("paste"); }}
                placeholder="https://…  ·  name@upi  ·  98765 43210  ·  someone@mail.com" />
              <div className="flex gap-3">
                <Button variant="secondary" icon={<ClipboardPaste className="size-4" />} onClick={paste}>Paste</Button>
                <Button type="submit" full loading={busy} icon={<ShieldCheck className="size-5" />}>{tr("link.check")}</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((x) => (
                  <button key={x.label} type="button" onClick={() => { setText(x.value); setSource("paste"); }}
                    className="pressable rounded-full bg-surface-low px-3 py-1.5 text-label text-on-surface-variant">Try: {x.label}</button>
                ))}
              </div>
            </form>
          </Card>
          {error && <InlineNotice tone="error">{error}</InlineNotice>}
          <Card className="flex flex-col gap-3">
            <p className="flex gap-3 text-body text-on-surface-variant"><Link2 className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
              <span><strong className="text-on-surface">{tr("link.receiveTip")}</strong> A QR that “sends you a refund” is always a trick.</span></p>
            <p className="flex gap-3 text-body text-on-surface-variant"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-secondary" strokeWidth={1.75} />
              <span>QR codes are read on your phone. We check look-alike brand names, risky domains, how new a website is, and reports from other FamilyShield families. Nothing here can make a payment.</span></p>
          </Card>
        </div>
      )}

      {outcome && c && (
        <div className="flex flex-col gap-4">
          <Card>
            <p className="text-label text-on-surface-variant">{KIND_LABEL[c.kind]}{source === "qr" ? " · from a QR code" : ""}</p>
            <p className="mt-1 break-all font-mono text-[14px]">{c.value}</p>
            {c.facts.length > 0 && (
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-body">
                {c.facts.map((f) => (
                  <Fragment key={f.label}><dt className="text-on-surface-variant">{f.label}</dt><dd className="break-all">{f.value}</dd></Fragment>
                ))}
              </dl>
            )}
          </Card>
          {outcome.aiNote && <InlineNotice tone="info" icon={<Sparkles className="size-4" />}>{outcome.aiNote}</InlineNotice>}
          <AnalysisResultView result={outcome.result} kind="link" onAlertFamily={followUp.alertFamily} alertingFamily={followUp.alerting} />
          {/* Rule-only results (offline, demo or AI timeout) are written in English: offer the warning in the user's language. */}
          {!outcome.aiUsed && getLanguage() !== "en" && (
            <TranslatePanel text={[outcome.result.summary, ...outcome.result.recommended_actions].join("\n")} />
          )}
          {payFacts && (
            <Card className="flex flex-col gap-3">
              <p className="flex gap-3 text-body"><Users className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
                <span><strong>Not sure about paying?</strong> Ask a family member to approve it first with Family Payment Verification. FamilyShield never makes the payment.</span></p>
              <Button variant="tonal" full icon={<Users className="size-4" />} onClick={() => navigate("/payments", { state: {
                amount: (payFacts["Amount"] ?? "").replace(/[^0-9.]/g, ""),
                payee: payFacts["Name shown"] ?? c.upiId ?? "",
                recipient: c.upiId ?? "",
                knownCompany: false,
                reason: `Scanned payment QR to ${c.upiId ?? "unknown UPI ID"}`,
              } })}>{tr("link.askFamily")}</Button>
            </Card>
          )}
          <div className="flex gap-3">
            <Button variant="secondary" full icon={<RotateCcw className="size-4" />} onClick={reset}>Check another</Button>
            {canReport && <Button variant="danger" full icon={<Flag className="size-4" />} onClick={() => setReportOpen(true)}>{tr("link.report")}</Button>}
          </div>
          {outcome.scan && <Link to={`/history/${outcome.scan.id}`} className="text-center text-label-lg text-primary">Open saved report</Link>}
          <ReportSheet key={c.value} check={c} open={reportOpen} onClose={() => setReportOpen(false)} />
        </div>
      )}
    </Page>
  );
}
