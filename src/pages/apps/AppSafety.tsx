import { useState } from "react";
import { Accessibility, AppWindow, ChevronDown, FileWarning, Info, Loader2, PackageSearch, ScanSearch, Settings2, ShieldCheck, Smartphone } from "lucide-react";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, SectionHeader } from "../../components/ui/Card";
import { InlineNotice } from "../../components/ui/States";
import { RiskBadge } from "../../components/Risk";
import { useToast } from "../../hooks/useToast";
import { AppSafety as Native, appSafetyAvailable, lastScan, saveLastScan } from "../../lib/appSafety";
import { assessApk, assessApp, phoneScore, type AppVerdict } from "../../lib/appRisk";
import { relativeTime } from "../../lib/format";
import { cn } from "../../lib/cn";

const SEV = { low: "neutral", medium: "warning", high: "error" } as const;

function Findings({ v }: { v: AppVerdict }) {
  return (
    <ul className="mt-3 flex flex-col gap-2.5">
      {v.findings.map((f) => (
        <li key={f.id} className="rounded-md bg-surface-low p-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-title">{f.label}</p>
            <Badge tone={SEV[f.severity]}>{f.severity}</Badge>
          </div>
          <p className="mt-1 text-body text-on-surface-variant">{f.detail}</p>
        </li>
      ))}
    </ul>
  );
}

function AppRow({ v }: { v: AppVerdict }) {
  const [open, setOpen] = useState(v.level === "high");
  return (
    <Card className="p-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-low text-on-surface-variant"><AppWindow className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-title">{v.app.label}</span>
          <span className="block truncate font-mono text-[12px] text-outline">{v.app.packageName}</span>
        </span>
        <RiskBadge level={v.level} />
        <ChevronDown className={cn("size-5 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="px-4 pb-4">
          <Findings v={v} />
          <Button variant="secondary" full className="mt-3" icon={<Settings2 className="size-4" />}
            onClick={() => void Native.openAppSettings({ packageName: v.app.packageName })}>
            Open in Android settings (remove or limit)
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function AppSafetyPage() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<{ flagged: AppVerdict[]; total: number; score: number } | null>(null);
  const [apk, setApk] = useState<AppVerdict & { sha256?: string } | null>(null);
  const [apkBusy, setApkBusy] = useState(false);
  const previous = lastScan();

  const scan = async () => {
    setBusy(true);
    try {
      const { apps } = await Native.scanApps();
      const verdicts = apps.map((a) => assessApp(a));
      const flagged = verdicts.filter((v) => v.level !== "low").sort((a, b) => b.score - a.score);
      const score = phoneScore(verdicts);
      setResults({ flagged, total: apps.length, score });
      saveLastScan({ at: Date.now(), score, high: flagged.filter((v) => v.level === "high").length, medium: flagged.filter((v) => v.level === "medium").length, total: apps.length });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not check apps", "error");
    } finally {
      setBusy(false);
    }
  };

  const checkApk = async () => {
    setApkBusy(true);
    try {
      const facts = await Native.pickApk();
      setApk({ ...assessApk(facts), sha256: facts.sha256 });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg !== "cancelled") toast(msg || "Could not read that file", "error");
    } finally {
      setApkBusy(false);
    }
  };

  if (!appSafetyAvailable) {
    return (
      <Page>
        <PageHeader title="App Safety" subtitle="Find risky apps and check APK files before installing." back />
        <InlineNotice tone="info" icon={<Smartphone className="size-4" />}>
          App Safety works in the FamilyShield Android app, where it can look at the apps on the phone. Browsers can't see installed apps.
        </InlineNotice>
        <Card className="mt-4 flex flex-col gap-3">
          <p className="text-title-lg">Warning signs to look for yourself</p>
          <ul className="list-disc space-y-2 pl-5 text-body text-on-surface-variant">
            <li>Screen-sharing apps like AnyDesk, TeamViewer QuickSupport or RustDesk that someone on a call asked you to install.</li>
            <li>Apps installed from a file sent on WhatsApp or SMS (“KYC update.apk”, “e-Challan.apk”, “Rewards.apk”).</li>
            <li>Apps listed under Settings → Accessibility that you don't recognise.</li>
            <li>Apps that can read SMS but have nothing to do with messages.</li>
          </ul>
        </Card>
      </Page>
    );
  }

  const high = results?.flagged.filter((v) => v.level === "high").length ?? 0;

  return (
    <Page>
      <PageHeader title="App Safety" subtitle="Find risky apps and check APK files before installing." back />

      <Card className="flex flex-col items-center text-center" style={results ? { background: high ? "linear-gradient(180deg,#FFDAD666,#fff 60%)" : "linear-gradient(180deg,#CCFBF166,#fff 60%)" } : undefined}>
        <span className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">
          {busy ? <Loader2 className="size-8 animate-spin" /> : results && !high ? <ShieldCheck className="size-8 text-success" /> : <ScanSearch className="size-8" strokeWidth={1.75} />}
        </span>
        {results ? (
          <>
            <p className="mt-3 text-display tabular">{results.score}<span className="text-title-lg text-on-surface-variant">/100</span></p>
            <p className="text-title-lg">{high ? `${high} app${high === 1 ? " needs" : "s need"} your attention` : results.flagged.length ? "A few things to review" : "No risky apps found"}</p>
            <p className="mt-1 text-body text-on-surface-variant">{results.total} apps checked on this phone. The check ran on the phone; nothing was uploaded.</p>
          </>
        ) : (
          <>
            <p className="mt-3 text-title-lg">Check the apps on this phone</p>
            <p className="mt-1 text-body text-on-surface-variant">Looks for remote-control apps, apps installed from files, and apps with Accessibility, SMS or device-admin access.</p>
            {previous && <p className="mt-2 text-label text-outline">Last check {relativeTime(new Date(previous.at).toISOString())} · score {previous.score}/100</p>}
          </>
        )}
        <Button size="lg" full className="mt-4" loading={busy} icon={<ScanSearch className="size-5" />} onClick={scan}>
          {results ? "Check again" : "Check my apps"}
        </Button>
      </Card>

      {results && results.flagged.length > 0 && (
        <>
          <SectionHeader title="Apps to review" />
          <div className="flex flex-col gap-3">
            {results.flagged.map((v) => <AppRow key={v.app.packageName} v={v} />)}
          </div>
        </>
      )}

      <SectionHeader title="Check an APK file" />
      <Card className="flex flex-col gap-3">
        <p className="flex gap-3 text-body text-on-surface-variant"><FileWarning className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={1.75} />
          <span><strong className="text-on-surface">Got an app as a file on WhatsApp or SMS?</strong> Check what it would ask for <em>before</em> installing. The file is read on the phone and never installed or uploaded.</span></p>
        <Button variant="tonal" full loading={apkBusy} icon={<PackageSearch className="size-5" />} onClick={checkApk}>Choose APK file</Button>
        {apk && (
          <div className="rounded-md border border-outline-variant/60 p-4">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-title">{apk.app.label}</p>
                <p className="truncate font-mono text-[12px] text-outline">{apk.app.packageName}{apk.app.versionName ? ` · v${apk.app.versionName}` : ""}</p>
              </div>
              <RiskBadge level={apk.level} />
            </div>
            <Findings v={apk} />
            {apk.sha256 && <p className="mt-3 break-all font-mono text-[11px] text-outline">SHA-256 {apk.sha256}</p>}
            <p className="mt-2 text-body text-on-surface-variant">Safest choice: don't install it. Find the official app on the Play Store instead.</p>
          </div>
        )}
      </Card>

      <SectionHeader title="Accessibility access" />
      <Card className="flex flex-col gap-3">
        <p className="flex gap-3 text-body text-on-surface-variant"><Accessibility className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
          <span>Apps with Accessibility access can read your screen and tap for you. Open the list and turn off anything you don't recognise.</span></p>
        <Button variant="secondary" full icon={<Settings2 className="size-4" />} onClick={() => void Native.openAccessibilitySettings()}>Open Accessibility settings</Button>
      </Card>

      <p className="mt-5 flex gap-2 px-1 text-label text-on-surface-variant"><Info className="mt-0.5 size-3.5 shrink-0" />
        FamilyShield is not antivirus. It sees apps with a home-screen icon, accessibility services and device admins, and checks them for warning signs. A clean result does not prove the phone is safe; Google Play Protect also scans apps.</p>
    </Page>
  );
}
