import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import {
  MonitorPlay, PhoneIncoming, ImageIcon, QrCode, Bot, AppWindow, Sparkles, Gauge,
  AudioLines, Bell, BookOpen, Check, ChevronRight, Circle, Clapperboard, History as HistoryIcon, MessageSquareWarning,
  Phone, ShieldCheck, ShieldAlert, Users, HandCoins,
} from "lucide-react";
import { backend } from "../../services";
import { useAuth } from "../../hooks/useAuth";
import { useAsync } from "../../hooks/useAsync";
import { useUnreadAlerts } from "../../hooks/useUnreadAlerts";
import { firstName, formatINR, greeting, relativeTime } from "../../lib/format";
import { Avatar } from "../../components/ui/Avatar";
import { CountBadge } from "../../components/ui/Badge";
import { Card, SectionHeader } from "../../components/ui/Card";
import { ListGroup, ListRow, IconTile } from "../../components/ui/ListRow";
import { Skeleton, ErrorState } from "../../components/ui/States";
import { RiskBadge } from "../../components/Risk";
import { AlertIcon } from "../alerts/alertMeta";
import { cn } from "../../lib/cn";
import { PushPrompt } from "../../components/PushPrompt";
import { SCAN_ICON } from "../../lib/scanMeta";
import { usePush } from "../../lib/push";
import { CallShield, callShieldAvailable } from "../../lib/callShield";
import { appSafetyAvailable, lastScan } from "../../lib/appSafety";
import { safetyScore, type ScoreItem } from "../../lib/safetyScore";
import { t } from "../../i18n";
import { LanguageButton } from "../../components/LanguageSheet";

const checks = () => [
  { to: "/scamguard", label: t("tool.message"), sub: t("tool.messageSub"), Icon: MessageSquareWarning, tone: "bg-primary-soft text-primary" },
  { to: "/photo", label: t("tool.photo"), sub: t("tool.photoSub"), Icon: ImageIcon, tone: "bg-tertiary-container text-tertiary" },
  { to: "/qr", label: t("tool.qr"), sub: t("tool.qrSub"), Icon: QrCode, tone: "bg-secondary-soft text-secondary" },
  { to: "/voiceshield", label: t("tool.voice"), sub: t("tool.voiceSub"), Icon: AudioLines, tone: "bg-secondary-soft text-secondary" },
  { to: "/deepfake", label: t("tool.video"), sub: t("tool.videoSub"), Icon: Clapperboard, tone: "bg-tertiary-container text-tertiary" },
  { to: "/circuit", label: t("tool.payment"), sub: t("tool.paymentSub"), Icon: HandCoins, tone: "bg-warning-container text-warning" },
];
const protect = () => [
  { to: "/calls", label: t("tool.calls"), sub: t("tool.callsSub"), Icon: PhoneIncoming, tone: "bg-error-container text-error" },
  { to: "/meeting", label: t("tool.meeting"), sub: t("tool.meetingSub"), Icon: MonitorPlay, tone: "bg-primary-soft text-primary" },
  { to: "/apps", label: t("tool.apps"), sub: t("tool.appsSub"), Icon: AppWindow, tone: "bg-warning-container text-warning" },
];

function ToolGrid({ items }: { items: ReturnType<typeof checks> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map(({ to, label, sub, Icon, tone }) => (
        <Link key={to} to={to} className="pressable flex flex-col gap-3 rounded-lg bg-surface-bright p-4 shadow-card transition-shadow hover:shadow-raised">
          <span className={cn("flex size-12 items-center justify-center rounded-[16px]", tone)}><Icon className="size-6" strokeWidth={1.6} /></span>
          <span>
            <span className="block text-title">{label}</span>
            <span className="block text-label text-on-surface-variant">{sub}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

function ScoreCard({ score, items }: { score: number; items: ScoreItem[] }) {
  const [open, setOpen] = useState(false);
  const color = score >= 80 ? "#0F766E" : score >= 50 ? "#B45309" : "#BA1A1A";
  const todo = items.filter((i) => !i.done);
  return (
    <Card className="mt-4">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 text-start">
        <span className="relative flex size-16 shrink-0 items-center justify-center">
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="3" className="text-surface-container" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round"
              strokeDasharray={`${(score / 100) * 97.4} 97.4`} className="transition-[stroke-dasharray] duration-700" />
          </svg>
          <span className="text-title-lg tabular" style={{ color }}>{score}</span>
        </span>
        <span className="flex-1">
          <span className="flex items-center gap-1.5 text-label uppercase tracking-wider text-on-surface-variant"><Gauge className="size-3.5" /> {t("score.title")}</span>
          <span className="block text-title">{todo.length ? t("score.toImprove", { n: todo.length }) : t("score.allSet")}</span>
          <span className="block text-body text-on-surface-variant">{t("score.note")}</span>
        </span>
        <ChevronRight className={cn("size-5 text-outline transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <ul className="mt-4 flex flex-col gap-1 border-t border-surface-high pt-3">
          {items.map((i) => (
            <li key={i.id} className="flex min-h-11 items-center gap-3">
              {i.done ? <span className="flex size-6 items-center justify-center rounded-full bg-success-container text-success"><Check className="size-4" strokeWidth={3} /></span>
                : <Circle className="size-6 text-outline" strokeWidth={1.5} />}
              <span className="flex-1 text-body">{i.label}</span>
              <span className="font-mono text-[12px] text-outline tabular">{i.points}/{i.max}</span>
              {!i.done && i.fix && <Link to={i.fix.to} className="text-label-lg text-primary">{i.fix.label}</Link>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function loadDashboard(userId: string) {
  const [family, contacts, alerts, scans, requests] = await Promise.allSettled([
    backend.family.get(), backend.contacts.list(), backend.alerts.list(), backend.scans.list(30), backend.circuit.list(),
  ]);
  const val = <T,>(r: PromiseSettledResult<T>, d: T) => (r.status === "fulfilled" ? r.value : d);
  if ([family, alerts, scans].every((r) => r.status === "rejected")) {
    throw (family as PromiseRejectedResult).reason;
  }
  return {
    family: val(family, null),
    contacts: val(contacts, []),
    alerts: val(alerts, []).slice(0, 3),
    unreadHigh: val(alerts, []).filter((a) => a.severity === "high" && !a.read_at).length,
    highRecent: val(scans, []).filter((s) => s.risk_level === "high" && Date.now() - new Date(s.created_at).getTime() < 7 * 86_400_000).length,
    scans: val(scans, []).slice(0, 3),
    pendingForMe: val(requests, []).filter((r) => r.status === "pending" && (r.approver_id === userId || backend.mode === "demo")),
  };
}

function HeroCard({ steps }: { steps: { done: boolean; label: string; to: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = steps.filter((s) => s.done).length;
  const complete = done === steps.length;
  const onMove = (e: PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${-y * 5}deg) rotateY(${x * 7}deg)`;
  };
  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={() => ref.current && (ref.current.style.transform = "")}
      className="relative overflow-hidden rounded-xl bg-[linear-gradient(135deg,#2547BD_0%,#1E40AF_45%,#00288E_100%)] p-5 text-white shadow-raised transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)]">
      <div className="pointer-events-none absolute -right-10 -top-12 size-48 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-16 right-10 size-40 rounded-full bg-[#0D9488]/30 blur-2xl" />
      <div className="relative flex items-start gap-4">
        <span className="relative flex size-14 shrink-0 items-center justify-center rounded-[18px] bg-white/15 backdrop-blur">
          {complete && <span className="absolute inset-0 animate-pulse-ring rounded-[18px] bg-white/25" />}
          <ShieldCheck className="size-8" strokeWidth={1.5} />
        </span>
        <div className="flex-1">
          <p className="text-label uppercase tracking-wider text-white/70">{t("hero.eyebrow")}</p>
          <p className="mt-0.5 text-headline-md">{complete ? t("hero.complete") : t("hero.progress", { done, total: steps.length })}</p>
          <p className="mt-1 text-body text-white/80">{complete ? t("hero.subDone") : t("hero.sub")}</p>
        </div>
      </div>
      <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-white/20">
        <div className="h-full rounded-full bg-[#5EEAD4] transition-all duration-700" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ul className="relative mt-4 flex flex-col gap-1">
        {steps.map((s) => (
          <li key={s.label}>
            <Link to={s.to} className="pressable flex min-h-10 items-center gap-3 rounded-md px-1 text-body-lg">
              {s.done ? <span className="flex size-6 items-center justify-center rounded-full bg-[#5EEAD4] text-primary"><Check className="size-4" strokeWidth={3} /></span>
                : <Circle className="size-6 text-white/50" strokeWidth={1.5} />}
              <span className={cn("flex-1", s.done && "text-white/70 line-through decoration-white/40")}>{s.label}</span>
              {!s.done && <ChevronRight className="size-5 text-white/70" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { user, profile } = useAuth();
  const unread = useUnreadAlerts(true);
  const { data, error, loading, reload } = useAsync(() => loadDashboard(user!.id), [user?.id]);

  useEffect(() => {
    const a = backend.alerts.subscribe(() => void reload());
    const b = backend.circuit.subscribe(() => void reload());
    return () => { a(); b(); };
  }, [reload]);

  const push = usePush();
  const [callShieldOn, setCallShieldOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!callShieldAvailable) return;
    void CallShield.getStatus().then((s) => setCallShieldOn(s.supported ? s.enabled : null)).catch(() => undefined);
  }, []);

  const name = firstName(profile?.full_name) || "there";
  const members = data?.family?.members ?? [];
  const steps = [
    { done: Boolean(data?.family), label: t("hero.step1"), to: "/family" },
    { done: members.length > 1, label: t("hero.step2"), to: "/family" },
    { done: (data?.contacts.length ?? 0) > 0, label: t("hero.step3"), to: "/family?tab=contacts" },
  ];

  return (
    <main className="animate-enter mx-auto w-full max-w-xl px-5 pb-8">
      <header className="flex items-center gap-3 pb-5 pt-[max(env(safe-area-inset-top),16px)]">
        <Link to="/settings" aria-label="Profile and settings" className="pressable rounded-full">
          <Avatar name={profile?.full_name || "?"} size={48} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-body text-on-surface-variant">{greeting()},</p>
          <h1 className="truncate text-headline">{name}</h1>
        </div>
        <LanguageButton />
        <Link to="/alerts" aria-label={`Alerts, ${unread} unread`} data-liquid="button" className="glass relative flex size-11 items-center justify-center rounded-full transition-transform duration-300 ease-[var(--ease-spring)] active:scale-110">
          <Bell className="size-[22px] text-on-surface" strokeWidth={1.75} />
          <CountBadge count={unread} />
        </Link>
      </header>

      {error && !data && <ErrorState error={error} onRetry={reload} />}

      {loading && !data ? <Skeleton className="h-64 rounded-xl" /> : data && <HeroCard steps={steps} />}

      {data && data.pendingForMe.length > 0 && (
        <Link to={`/circuit/${data.pendingForMe[0].id}`} className="pressable mt-4 flex items-center gap-3 rounded-lg bg-warning-container p-4 text-on-warning-container shadow-card">
          <span className="relative flex size-11 items-center justify-center rounded-[14px] bg-white/60">
            <HandCoins className="size-5" />
            <span className="absolute -right-1 -top-1 size-3 animate-ping rounded-full bg-warning" />
          </span>
          <div className="flex-1">
            <p className="text-title">Approval needed · {formatINR(data.pendingForMe[0].amount)}</p>
            <p className="text-body">{data.pendingForMe[0].requester_name} → {data.pendingForMe[0].payee_label}</p>
          </div>
          <ChevronRight className="size-5" />
        </Link>
      )}

      {data && (() => {
        const s = safetyScore({
          hasFamily: Boolean(data.family), members: members.length,
          emergencyContacts: data.contacts.filter((c) => c.is_emergency_contact).length,
          pushEnabled: push.unavailable ? null : push.enabled,
          callShieldOn: callShieldAvailable ? callShieldOn : null,
          appCheck: appSafetyAvailable ? lastScan() : undefined,
          highRiskScansLast7d: data.highRecent, unreadHighAlerts: data.unreadHigh,
        });
        return <ScoreCard score={s.score} items={s.items} />;
      })()}

      <PushPrompt />

      <Link to="/assistant" className="glass pressable mt-4 flex items-center gap-3 rounded-lg p-4" data-liquid="panel">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-primary-soft text-primary"><Bot className="size-5" /></span>
        <span className="flex-1">
          <span className="flex items-center gap-1.5 text-title">{t("home.assistantTitle")} <Sparkles className="size-3.5 text-primary" /></span>
          <span className="block text-body text-on-surface-variant">{t("home.assistantSub")}</span>
        </span>
        <ChevronRight className="size-5 text-outline" />
      </Link>

      <SectionHeader title={t("home.checkSomething")} />
      <ToolGrid items={checks()} />

      <SectionHeader title={t("home.protection")} />
      <ToolGrid items={protect()} />

      <SectionHeader title={t("home.yourFamily")} action={<Link to="/family" className="text-label-lg text-primary">{t("home.manage")}</Link>} />
      {loading && !data ? <Skeleton className="h-20 rounded-lg" /> : (
        <Link to="/family" className="pressable flex items-center gap-4 rounded-lg bg-surface-bright p-4 shadow-card">
          {members.length ? (
            <div className="flex -space-x-3">
              {members.slice(0, 4).map((m) => <Avatar key={m.id} name={m.full_name} size={42} ring />)}
            </div>
          ) : <IconTile tone="teal"><Users className="size-5" /></IconTile>}
          <div className="flex-1">
            <p className="text-title">{data?.family ? data.family.group.name : "No family circle yet"}</p>
            <p className="text-body text-on-surface-variant">
              {data?.family ? `${members.length} member${members.length === 1 ? "" : "s"} · ${members.filter((m) => m.can_approve_requests).length} can approve` : "Create one and invite people you trust"}
            </p>
          </div>
          <ChevronRight className="size-5 text-outline" />
        </Link>
      )}

      <SectionHeader title={t("home.recentAlerts")} action={<Link to="/alerts" className="text-label-lg text-primary">{t("home.seeAll")}</Link>} />
      {loading && !data ? <Skeleton className="h-36 rounded-lg" /> : data?.alerts.length ? (
        <ListGroup>
          {data.alerts.map((a) => (
            <ListRow key={a.id} to={`/alerts/${a.id}`} unread={!a.read_at} leading={<AlertIcon alert={a} />} title={a.title}
              subtitle={relativeTime(a.created_at)} chevron={false}
              trailing={!a.read_at ? <span className="size-2.5 rounded-full bg-royal" aria-label="Unread" /> : undefined} />
          ))}
        </ListGroup>
      ) : (
        <Card className="flex items-center gap-3 text-on-surface-variant"><ShieldCheck className="size-5 text-success" /> {t("home.noAlerts")}</Card>
      )}

      <SectionHeader title={t("home.recentScans")} action={<Link to="/history" className="text-label-lg text-primary">{t("home.history")}</Link>} />
      {loading && !data ? <Skeleton className="h-36 rounded-lg" /> : data?.scans.length ? (
        <ListGroup>
          {data.scans.map((s) => (
            <ListRow key={s.id} to={`/history/${s.id}`} chevron={false}
              leading={<IconTile tone={s.risk_level === "high" ? "error" : s.risk_level === "medium" ? "warning" : s.risk_level === "low" ? "success" : "neutral"}>
                {(() => { const I = SCAN_ICON[s.scan_type]; return <I className="size-5" />; })()}
              </IconTile>}
              title={s.result.summary} subtitle={relativeTime(s.created_at)} trailing={<RiskBadge level={s.risk_level} />} />
          ))}
        </ListGroup>
      ) : (
        <Card className="flex items-center gap-3">
          <IconTile><HistoryIcon className="size-5" /></IconTile>
          <p className="flex-1 text-body text-on-surface-variant">{t("home.noScans")}</p>
        </Card>
      )}

      <div className="mt-7 grid grid-cols-2 gap-3">
        <a href="tel:1930" className="pressable flex items-center gap-3 rounded-lg bg-error-container p-4 text-on-error-container">
          <Phone className="size-5" />
          <span><span className="block text-title">{t("home.call1930")}</span><span className="block text-label">{t("home.helpline")}</span></span>
        </a>
        <Link to="/learn" className="pressable flex items-center gap-3 rounded-lg bg-secondary-soft p-4 text-secondary">
          <BookOpen className="size-5" />
          <span><span className="block text-title">{t("home.guides")}</span><span className="block text-label">{t("home.offline")}</span></span>
        </Link>
      </div>
      {data && data.pendingForMe.length === 0 && (data.alerts.some((a) => a.severity === "high" && !a.read_at)) && (
        <p className="mt-4 flex items-center gap-2 text-body text-error"><ShieldAlert className="size-4" /> You have unread high-priority alerts.</p>
      )}
    </main>
  );
}
