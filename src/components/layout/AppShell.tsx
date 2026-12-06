import { useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Bell, BookOpen, Home, MessageSquareWarning, Users, FlaskConical, WifiOff } from "lucide-react";
import { backend } from "../../services";
import { useOnline } from "../../hooks/useAsync";
import { refreshUnreadAlerts, useUnreadAlerts } from "../../hooks/useUnreadAlerts";
import { initPush } from "../../lib/push";
import { CountBadge } from "../ui/Badge";
import { cn } from "../../lib/cn";

const TABS = [
  { to: "/home", label: "Home", Icon: Home },
  { to: "/scamguard", label: "ScamGuard", Icon: MessageSquareWarning },
  { to: "/family", label: "Family", Icon: Users },
  { to: "/alerts", label: "Alerts", Icon: Bell },
  { to: "/learn", label: "Learn", Icon: BookOpen },
];

export function StatusBanners() {
  const online = useOnline();
  return (
    <>
      {backend.mode === "demo" && (
        <div className="flex items-center justify-center gap-2 bg-warning-container px-4 pb-1.5 pt-[max(env(safe-area-inset-top),6px)] text-label text-on-warning-container">
          <FlaskConical className="size-3.5" strokeWidth={2} />
          Demo mode · data stays on this device · AI analysis off
        </div>
      )}
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-inverse-surface px-4 py-1.5 text-label text-white">
          <WifiOff className="size-3.5" /> You're offline · Safety guides still work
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
  return (
    <div className="flex min-h-dvh flex-col">
      <StatusBanners />
      <div className="flex-1 pb-[calc(76px+env(safe-area-inset-bottom))]">
        <Outlet />
      </div>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-high bg-surface-bright/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <ul className="mx-auto flex max-w-xl">
          {TABS.map(({ to, label, Icon }) => (
            <li key={to} className="flex-1">
              <NavLink to={to} className="pressable flex h-[68px] flex-col items-center justify-center gap-1">
                {({ isActive }) => (
                  <>
                    <span className={cn("relative flex h-8 w-14 items-center justify-center rounded-full transition-colors", isActive && "bg-primary-soft")}>
                      <Icon className={cn("size-[22px]", isActive ? "text-primary" : "text-on-surface-variant")} strokeWidth={isActive ? 2 : 1.6} />
                      {to === "/alerts" && <CountBadge count={unread} />}
                    </span>
                    <span className={cn("text-label-sm", isActive ? "font-semibold text-primary" : "text-on-surface-variant")}>{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
