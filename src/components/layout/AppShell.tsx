import { useEffect } from "react";
import { initShareReceiver } from "../../lib/appSafety";
import { Outlet, useNavigate } from "react-router-dom";
import { Bell, BookOpen, Home, MessageSquareWarning, Users, WifiOff, HandCoins } from "lucide-react";
import { useOnline } from "../../hooks/useAsync";
import { refreshUnreadAlerts, useUnreadAlerts } from "../../hooks/useUnreadAlerts";
import { initPush } from "../../lib/push";
import { syncScamNumbers } from "../../lib/callShield";
import { GlassTabBar } from "./GlassTabBar";
import { t } from "../../i18n";

const tabs = () => [
  { to: "/home", label: t("nav.home"), Icon: Home },
  { to: "/family", label: t("nav.family"), Icon: Users },
  { to: "/alerts", label: t("nav.alerts"), Icon: Bell },
  { to: "/learn", label: t("nav.learn"), Icon: BookOpen },
  { to: "/payments", label: "Payments", Icon: HandCoins },
];
const action = () => ({ to: "/scamguard", label: t("nav.check"), Icon: MessageSquareWarning });

export function StatusBanners() {
  const online = useOnline();
  return (
    <>
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-inverse-surface px-4 py-1.5 text-label text-white">
          <WifiOff className="size-3.5" /> {t("banner.offline")}
        </div>
      )}
    </>
  );
}

export function AppShell() {
  const unread = useUnreadAlerts(true);
  const navigate = useNavigate();
  useEffect(() => {
    void initPush({ navigate: (path) => navigate(path), onForeground: () => void refreshUnreadAlerts() }).catch(() => undefined);
  }, [navigate]);
  // Keep Call Shield's on-phone list of reported numbers fresh whenever the app is opened.
  useEffect(() => { void syncScamNumbers().catch(() => undefined); }, []);
  // Android "Share to FamilyShield": route shared text, screenshots and PDFs to the right check.
  useEffect(() => initShareReceiver((path) => navigate(path)), [navigate]);
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <AmbientGlow />
      <StatusBanners />
      <div className="flex-1 pb-[calc(96px+env(safe-area-inset-bottom))]">
        <Outlet />
      </div>
      <GlassTabBar tabs={tabs().map((t) => (t.to === "/alerts" ? { ...t, badge: unread } : t))} action={action()} />
    </div>
  );
}

/** Soft colour behind the app so the glass surfaces have something to refract. Purely visual. */
export function AmbientGlow() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -right-24 -top-32 size-[420px] animate-drift rounded-full bg-[radial-gradient(circle,rgb(221_225_255/0.9)_0%,transparent_65%)]" />
      <div className="absolute -bottom-40 -left-24 size-[460px] animate-drift rounded-full bg-[radial-gradient(circle,rgb(204_251_241/0.85)_0%,transparent_65%)] [animation-delay:-9s]" />
    </div>
  );
}
